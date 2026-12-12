import { extname } from 'node:path';
import { compareVersionToBounds, LAYER_NAMES, PACKAGE_NAMES, readPins, TYPESCRIPT_EXTENSIONS, VERSION_ANSWERS } from '../../../references/scripts/kit-lint/index.mjs';
import { EMPTY_TEXT } from '../command-line.mjs';
import { DEPENDENCY_SECTIONS, PROJECT_STATES, readCheckedManifest, readInstalledVersion } from './manifest.mjs';

export const VERSION_STATES = Object.freeze({ missing: 'missing', fits: 'fits', movable: 'movable', unsupported: 'unsupported' });
const NO_MOVE_OFFERED = 'no move is offered';
const NO_EXACT_RELEASE = ' (no exact release)';
const NOTICE_SEPARATOR = '; ';

export const hasTypeScript = (runFiles) => runFiles.files.some((file) => TYPESCRIPT_EXTENSIONS.includes(extname(file)));

const selectSection = (manifest, name) => Object.values(DEPENDENCY_SECTIONS)
  .find((section) => Object.hasOwn(manifest?.[section] ?? {}, name));

const classifyVersion = (installed, pin) => {
  if (installed === undefined) return VERSION_STATES.missing;
  const comparison = compareVersionToBounds(installed, pin);
  if (comparison === VERSION_ANSWERS.inside) return VERSION_STATES.fits;
  if (comparison === VERSION_ANSWERS.below && pin.name !== PACKAGE_NAMES.TYPESCRIPT) return VERSION_STATES.movable;
  return VERSION_STATES.unsupported;
};

const readPin = (pin, { root, manifest, hasTypeScriptFiles, seams }) => {
  const installed = readInstalledVersion({ root, name: pin.name, seams });
  const section = selectSection(manifest, pin.name);
  const declared = section === undefined ? undefined : manifest[section][pin.name];
  return {
    ...pin,
    needed: pin.scope === LAYER_NAMES.ALL || hasTypeScriptFiles,
    declared,
    section,
    installed,
    state: classifyVersion(installed, pin),
  };
};

export const readVersions = ({ root, manifest, runFiles, seams = {} }) => {
  try {
    const checked = readCheckedManifest({ root, manifest });
    const hasTypeScriptFiles = hasTypeScript(runFiles);
    const pins = readPins().map((pin) => readPin(pin, { root, manifest: checked, hasTypeScriptFiles, seams }));
    return { state: PROJECT_STATES.read, pins };
  } catch (error) {
    return { state: PROJECT_STATES.stopped, stop: error.message };
  }
};

export const selectNeeded = (pins, state) => pins.filter((pin) => pin.needed && pin.state === state);

const describePin = ({ name, installed, lowest, firstUnsupported, reason }, note = EMPTY_TEXT) =>
  `${name} ${installed}${note} is installed, but the kit's lint runs only on exact releases of ${name} from ${lowest} up to, not including, ${firstUnsupported}, because ${reason}`;

export const describeMovable = (pins) => selectNeeded(pins, VERSION_STATES.movable).map((pin) => describePin(pin)).join(NOTICE_SEPARATOR);

const describeUnsupportedPin = (pin) => {
  const comparison = compareVersionToBounds(pin.installed, pin);
  const note = comparison === VERSION_ANSWERS.inexact ? NO_EXACT_RELEASE : EMPTY_TEXT;
  return `${describePin(pin, note)} (${NO_MOVE_OFFERED})`;
};

export const describeUnsupported = (pins) => selectNeeded(pins, VERSION_STATES.unsupported).map(describeUnsupportedPin).join(NOTICE_SEPARATOR);

export const hasEveryNeededFit = (pins) => pins.every(({ needed, state }) => !needed || state === VERSION_STATES.fits);
