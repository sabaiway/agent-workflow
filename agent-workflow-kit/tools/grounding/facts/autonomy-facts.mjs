import { AUTONOMY_REL, loadAutonomy, resolveAutonomy, isSparseSeedConfig } from '../../autonomy-config.mjs';

const DEFAULTS_LABEL = 'the computed defaults ARE the effective policy';
const sourceHeading = `## Autonomy policy — ${AUTONOMY_REL}`;
const SETTING_SEPARATOR = ' ';

const describeSource = (config) => {
  if (config === null) return `${sourceHeading} absent; ${DEFAULTS_LABEL}`;
  if (isSparseSeedConfig(config)) return `${sourceHeading} present but defaults-equivalent (the sparse seed); ${DEFAULTS_LABEL}`;
  return sourceHeading;
};

export const readAutonomyFacts = (root) => {
  const { config } = loadAutonomy(root);
  const resolved = resolveAutonomy(config);
  const heading = describeSource(config);
  const redlineText = Object.entries(resolved.redlines).map(([key, setting]) => `${key}:${setting}`).join(SETTING_SEPARATOR);
  const activityText = Object.entries(resolved.activities).map(([activity, setting]) => `${activity}:${setting.autonomy}`).join(SETTING_SEPARATOR);
  return `${heading}\n\nred-lines — ${redlineText}\nactivities — ${activityText}\n`;
};
