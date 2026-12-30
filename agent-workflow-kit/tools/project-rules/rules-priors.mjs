// Contract: docs/ai/specs/kit/project-rules/rules-priors.md.

import { digestOf } from './rules-check.mjs';
import { COMMUNICATION_THEME_NAME, CORE_RULES_THEME_NAME, JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME, LENS_THEME_NAME, PROJECT_LAYOUT_THEME_NAME, STORY_SESSIONS_THEME_NAME } from './themes.mjs';

const RELEASE_14_37_0 = '14.37.0';
const RELEASE_19_4_0 = '19.4.0';
const RELEASE_20_0_0 = '20.0.0';
const RELEASE_24_0_0 = '24.0.0';
const RELEASE_24_4_0 = '24.4.0';
const RELEASE_24_6_0 = '24.6.0';
const RELEASE_25_0_0 = '25.0.0';
const RELEASE_28_0_0 = '28.0.0';
const RELEASE_28_3_0 = '28.3.0';
const RELEASE_28_6_0 = '28.6.0';
const RELEASE_28_7_0 = '28.7.0';
const RELEASE_28_8_0 = '28.8.0';
const RELEASE_28_14_0 = '28.14.0';
const RELEASE_28_16_0 = '28.16.0';

export const RULES_PRIORS = Object.freeze([
  Object.freeze({ theme: PROJECT_LAYOUT_THEME_NAME, release: RELEASE_14_37_0, sha256: 'b79f19a9e0583f1e0619ee6aca06feb2c359b9655f1d260e87d8d5647bd1de19' }),
  Object.freeze({ theme: PROJECT_LAYOUT_THEME_NAME, release: RELEASE_19_4_0, sha256: 'ec4ef10c05ba365e73df96d175042314ea120f3fe1c946fdd94d3d1237de8be9' }),
  Object.freeze({ theme: COMMUNICATION_THEME_NAME, release: RELEASE_20_0_0, sha256: 'ce0ebcab194b21fedd96c389daefb92be3cf2b5fe15f3c40b0485c32a2575e1f' }),
  Object.freeze({ theme: LENS_THEME_NAME, release: RELEASE_20_0_0, sha256: 'd0cd7c6f602710f3d292644f78d2e9ccf569b1ce9a9d00bcb2e9cfd831e18703' }),
  Object.freeze({ theme: STORY_SESSIONS_THEME_NAME, release: RELEASE_20_0_0, sha256: '696fc850b04c91ed4fe6b5d370835c420163a729cef3803d57ed86b06bde6b49' }),
  Object.freeze({ theme: PROJECT_LAYOUT_THEME_NAME, release: RELEASE_20_0_0, sha256: 'c5c814d61842358e97fdc4961fde74a208e37a1c91fa18a86e27661e7e91524a' }),
  Object.freeze({ theme: CORE_RULES_THEME_NAME, release: RELEASE_24_4_0, sha256: 'adf3d697cb3d79c23edd88a835d6aed2bc9939ca7ccde34b09f7361b02ec6058' }),
  Object.freeze({ theme: JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME, release: RELEASE_24_4_0, sha256: 'b7cdf9ed354e9181eaf4be3d1acf0ca9faf6d2b0786e7555792c73d3f309f3a3' }),
  Object.freeze({ theme: LENS_THEME_NAME, release: RELEASE_24_0_0, sha256: '051a5b66ec9851f59f4ab47f4667602278e356ea343e17c6e009a78b727faa1e' }),
  Object.freeze({ theme: JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME, release: RELEASE_24_6_0, sha256: 'c4476695dd4c59c199e841b1cd9daf71d83c2f4c00bed4cb5851d5aa46d5824f' }),
  Object.freeze({ theme: PROJECT_LAYOUT_THEME_NAME, release: RELEASE_24_4_0, sha256: '03c80dbc201a2825378d1c25834c45c94f78a43febaaea1020e45e7c7d91c780' }),
  Object.freeze({ theme: STORY_SESSIONS_THEME_NAME, release: RELEASE_24_0_0, sha256: '032823894725d9bea6e0e01c501deec0e52ec3c7460092b76d14edaefae4d446' }),
  Object.freeze({ theme: LENS_THEME_NAME, release: RELEASE_25_0_0, sha256: '138764426de52949d3916a6bc4ad07e685b38f62fe1ea65fa5ae5e68ab9cf1ac' }),
  Object.freeze({ theme: CORE_RULES_THEME_NAME, release: RELEASE_24_6_0, sha256: '96af9148376586f15a98397aa3952debeb65e4e00926588a7434b3a22eefe991' }),
  Object.freeze({ theme: STORY_SESSIONS_THEME_NAME, release: RELEASE_28_0_0, sha256: '8b67e20f8adbcaf67e6e803ee307bc43ac23dd330e17d83c4eb568396728f27b' }),
  Object.freeze({ theme: LENS_THEME_NAME, release: RELEASE_28_0_0, sha256: '26cad90b17f126beec26820036a37f55216ab7ebd789a0eb7a44f7630b9548a2' }),
  Object.freeze({ theme: CORE_RULES_THEME_NAME, release: RELEASE_28_3_0, sha256: '2ab299eea050c30082237ffd0183749d5bc156ac02ffe191e8b1554ecfe52d9a' }),
  Object.freeze({ theme: STORY_SESSIONS_THEME_NAME, release: RELEASE_28_3_0, sha256: 'b6fad540771f6bf34e65dc59f4c7e4170b4a2364986d89bcaa8be7a50a761f87' }),
  Object.freeze({ theme: LENS_THEME_NAME, release: RELEASE_28_3_0, sha256: 'c9895deef344d6b9bf801c19d72cb8e0a94dcdde35f57fb3da7da96dd2e08c92' }),
  Object.freeze({ theme: STORY_SESSIONS_THEME_NAME, release: RELEASE_28_6_0, sha256: 'f56f4fd82a6af99fa164ee369c5126815bd7bed042a4b502d9f702ea291694d9' }),
  Object.freeze({ theme: LENS_THEME_NAME, release: RELEASE_28_6_0, sha256: 'ec45b6f0116daddce208bff9aa08091703fdcdc9fb969ab8706bca9ce8864537' }),
  Object.freeze({ theme: STORY_SESSIONS_THEME_NAME, release: RELEASE_28_7_0, sha256: '9ce7bea451e9ea3c7383acf5ba56d9edfe7a0cc927ac868da72e95eb8a9fddfc' }),
  Object.freeze({ theme: STORY_SESSIONS_THEME_NAME, release: RELEASE_28_8_0, sha256: '136eb9572f75ade53a8bea6e47ec39933e499c4bcbdec77a8ef6d467145874a2' }),
  Object.freeze({ theme: CORE_RULES_THEME_NAME, release: RELEASE_28_6_0, sha256: 'cc8c0f14482e59bc36a4ae82b2e2c80acbd8fafee3eac7f0710ec39cb07e6618' }),
  Object.freeze({ theme: STORY_SESSIONS_THEME_NAME, release: RELEASE_28_14_0, sha256: '0cdc4c4ba1c975b554477435f9a40f04d9ec93c4c88d3051990bd6e778c87594' }),
  Object.freeze({ theme: CORE_RULES_THEME_NAME, release: RELEASE_28_16_0, sha256: 'adfbc93851b3822e7d6b434056c0124ec7c4c1b4008cec2f3dd248d31a795fd0' }),
]);

export const isKnownPrior = ({ theme, bytes, catalog = RULES_PRIORS }) => {
  const digest = digestOf(bytes);
  return catalog.some((entry) => entry.theme === theme && entry.sha256 === digest);
};
