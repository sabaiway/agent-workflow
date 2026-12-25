import { REVIEW_CMD_ALIASES, receiptIdOfCmd } from './carriers.mjs';
import { KNOWN_BACKENDS } from './detect-backends.mjs';
import { refuseDirectRun } from './direct-run.mjs';

export { LENS_VERDICTS } from './carriers.mjs';

export const BUNDLED_LENS_TEMPLATES = Object.freeze(['review-lens']);
const MEMBER_TOKEN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const SUFFIX_TOKEN = /^[a-z0-9]+$/u;
const STRING_TYPE = 'string';
const PART_SEPARATOR = ':';
const STEM_SEPARATOR = '-';
const BARE_PART_COUNT = 1;
const DERIVED_PART_COUNT = 3;

const BRIDGE = 'bridge';
const LENS = 'lens';
const SOLO = 'solo';
const REVIEWED = 'reviewed';
const COUNCIL = 'council';
const LAST_MEMBER = 'last-member';

const listReviewCommands = () => KNOWN_BACKENDS
  .map((backend) => backend.roleCmds?.review)
  .filter(Boolean);

const createRosterError = (message, code) => Object.assign(new Error(`review roster: ${message}`), { code });

const parseBridgeMember = (member) => {
  const alias = REVIEW_CMD_ALIASES[member];
  if (!alias) throw createRosterError(`bridge member "${member}" has no receipt alias`);
  return {
    member,
    instrument: member,
    kind: BRIDGE,
    stem: alias.receiptId,
    model: null,
    effort: null,
    template: null,
    derived: false,
  };
};

const assertLensParts = (member, parts) => {
  const [instrument, model, effort] = parts;
  if (listReviewCommands().includes(instrument)) throw createRosterError(`bridge member "${instrument}" takes no suffix`);
  if (parts.length !== BARE_PART_COUNT && parts.length !== DERIVED_PART_COUNT) {
    throw createRosterError(`member "${member}" must be a bare stem or carry both model and effort`);
  }
  if (!MEMBER_TOKEN.test(instrument)) throw createRosterError(`member instrument "${instrument}" is not a slug`);
  if (parts.length === BARE_PART_COUNT) return;
  if (!MEMBER_TOKEN.test(model) || !SUFFIX_TOKEN.test(effort)) {
    throw createRosterError(`member "${member}" has an invalid model or effort token: the token becomes a file name, so a model is lower-case letters, digits and single hyphens, and an effort is lower-case letters and digits`);
  }
  if (!BUNDLED_LENS_TEMPLATES.includes(instrument)) {
    throw createRosterError(`derived member "${member}" has no bundled lens template`);
  }
};

const parseLensMember = (member) => {
  const parts = member.split(PART_SEPARATOR);
  assertLensParts(member, parts);
  const [instrument, model = null, effort = null] = parts;
  return {
    member,
    instrument,
    kind: LENS,
    stem: parts.join(STEM_SEPARATOR),
    model,
    effort,
    template: BUNDLED_LENS_TEMPLATES.includes(instrument) ? instrument : null,
    derived: parts.length === DERIVED_PART_COUNT,
  };
};

export const parseSlotToken = (member) => {
  if (typeof member !== STRING_TYPE || member.length === 0) {
    throw createRosterError('every member must be a non-empty string');
  }
  return listReviewCommands().includes(member) ? parseBridgeMember(member) : parseLensMember(member);
};

const resolveStem = (member) => parseSlotToken(member).stem;

export const validateRoster = (roster) => {
  if (!Array.isArray(roster)) throw createRosterError('value must be an array');
  if (roster.length === 0) throw createRosterError('array must not be empty');
  const stems = Array.from({ length: roster.length }, (hole, position) => resolveStem(Object.getOwnPropertyDescriptor(roster, position)?.value));
  const repeatedStem = stems.find((stem, position) => stems.indexOf(stem) !== position);
  if (repeatedStem !== undefined) throw createRosterError(`duplicate resolved stem "${repeatedStem}"`);
  return roster;
};

export const expandShorthand = (shorthand) => {
  if (shorthand === SOLO) return { lossless: true, members: [] };
  if (shorthand === COUNCIL) return { lossless: true, members: listReviewCommands() };
  return { lossless: false, members: null };
};

const selectMembers = (members, kind) => members.filter((member) => parseSlotToken(member).kind === kind);

export const bridgeMembersOf = (roster) => selectMembers(validateRoster(roster), BRIDGE);

const collectReviewMembers = (config) => Object.values(config ?? {})
  .flatMap((activity) => (Array.isArray(activity?.review) ? activity.review : []));

export const lensMembersOf = (rosterOrConfig) => selectMembers(
  Array.isArray(rosterOrConfig) ? rosterOrConfig : collectReviewMembers(rosterOrConfig),
  LENS,
);

export const obligationsOf = (roster) => {
  const backends = bridgeMembersOf(roster).map(receiptIdOfCmd);
  if (backends.length === 0) return { recipe: SOLO, backends, minShip: 0, perBackend: false };
  return {
    recipe: backends.length === 1 ? REVIEWED : COUNCIL,
    backends,
    minShip: 1,
    perBackend: true,
  };
};

const listExplicitMembers = (slotValue) => {
  if (Array.isArray(slotValue)) return [...slotValue];
  const { lossless, members } = expandShorthand(slotValue);
  if (!lossless) throw createRosterError('reviewed has no lossless roster expansion');
  return members;
};

export const addReviewer = (slotValue, member) => {
  const members = listExplicitMembers(slotValue);
  const addedStem = resolveStem(member);
  if (members.some((existing) => resolveStem(existing) === addedStem)) return members;
  return validateRoster([...members, member]);
};

export const removeReviewer = (slotValue, member) => {
  const members = listExplicitMembers(slotValue);
  const removedStem = resolveStem(member);
  const remaining = members.filter((existing) => resolveStem(existing) !== removedStem);
  if (members.length === 0) return remaining;
  if (remaining.length === 0) throw createRosterError('removing the last member requires the solo shorthand', LAST_MEMBER);
  return validateRoster(remaining);
};

refuseDirectRun(import.meta.url);
