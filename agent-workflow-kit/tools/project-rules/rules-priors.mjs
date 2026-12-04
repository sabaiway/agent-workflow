// Contract: docs/ai/specs/kit/project-rules/rules-priors.md.

import { digestOf } from './rules-check.mjs';

export const RULES_PRIORS = Object.freeze([
  Object.freeze({ theme: 'project-layout', release: '14.37.0', sha256: 'b79f19a9e0583f1e0619ee6aca06feb2c359b9655f1d260e87d8d5647bd1de19' }),
  Object.freeze({ theme: 'project-layout', release: '19.4.0', sha256: 'ec4ef10c05ba365e73df96d175042314ea120f3fe1c946fdd94d3d1237de8be9' }),
  Object.freeze({ theme: 'communication', release: '20.0.0', sha256: 'ce0ebcab194b21fedd96c389daefb92be3cf2b5fe15f3c40b0485c32a2575e1f' }),
  Object.freeze({ theme: 'lens', release: '20.0.0', sha256: 'd0cd7c6f602710f3d292644f78d2e9ccf569b1ce9a9d00bcb2e9cfd831e18703' }),
  Object.freeze({ theme: 'story-sessions', release: '20.0.0', sha256: '696fc850b04c91ed4fe6b5d370835c420163a729cef3803d57ed86b06bde6b49' }),
  Object.freeze({ theme: 'project-layout', release: '20.0.0', sha256: 'c5c814d61842358e97fdc4961fde74a208e37a1c91fa18a86e27661e7e91524a' }),
  Object.freeze({ theme: 'code-rules', release: '24.4.0', sha256: 'adf3d697cb3d79c23edd88a835d6aed2bc9939ca7ccde34b09f7361b02ec6058' }),
  Object.freeze({ theme: 'code-rules-js-ts', release: '24.4.0', sha256: 'b7cdf9ed354e9181eaf4be3d1acf0ca9faf6d2b0786e7555792c73d3f309f3a3' }),
  Object.freeze({ theme: 'lens', release: '24.0.0', sha256: '051a5b66ec9851f59f4ab47f4667602278e356ea343e17c6e009a78b727faa1e' }),
  Object.freeze({ theme: 'code-rules-js-ts', release: '24.6.0', sha256: 'c4476695dd4c59c199e841b1cd9daf71d83c2f4c00bed4cb5851d5aa46d5824f' }),
]);

export const isKnownPrior = ({ theme, bytes, catalog = RULES_PRIORS }) => {
  const digest = digestOf(bytes);
  return catalog.some((entry) => entry.theme === theme && entry.sha256 === digest);
};
