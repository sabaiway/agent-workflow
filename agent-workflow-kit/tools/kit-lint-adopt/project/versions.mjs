import { extname } from 'node:path';
import { compareToCaretRange, LAYER_NAMES, readPins, TYPESCRIPT_EXTENSIONS } from '../../../references/scripts/kit-lint/index.mjs';
import { DEPENDENCY_SECTIONS, PROJECT_STATES, readCheckedManifest, readInstalledVersion } from './manifest.mjs';

export const VERSION_STATES = Object.freeze({ missing: 'missing', fits: 'fits', outside: 'outside' });
const INSIDE_RANGE = 'inside';
const OUTSIDE_SEPARATOR = '; ';

export const hasTypeScript = (runFiles) => runFiles.files.some((file) => TYPESCRIPT_EXTENSIONS.includes(extname(file)));

const selectSection = (manifest, name) => Object.values(DEPENDENCY_SECTIONS)
  .find((section) => Object.hasOwn(manifest?.[section] ?? {}, name));

const classifyVersion = (installed, range) => {
  if (installed === undefined) return VERSION_STATES.missing;
  return compareToCaretRange(installed, range) === INSIDE_RANGE ? VERSION_STATES.fits : VERSION_STATES.outside;
};

const readPin = (pin, { root, manifest, hasTypeScriptFiles, seams }) => {
  const installed = readInstalledVersion({ root, name: pin.name, seams });
  const section = selectSection(manifest, pin.name);
  const declared = section === undefined ? undefined : manifest[section][pin.name];
  return { ...pin, needed: pin.scope === LAYER_NAMES.ALL || hasTypeScriptFiles, declared, section, installed, state: classifyVersion(installed, pin.range) };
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

export const describeOutside = (pins) => selectNeeded(pins, VERSION_STATES.outside)
  .map(({ name, installed, range }) => `${name} ${installed} is installed where the kit needs ${range}`).join(OUTSIDE_SEPARATOR);

export const hasEveryNeededFit = (pins) => pins.every(({ needed, state }) => !needed || state === VERSION_STATES.fits);
