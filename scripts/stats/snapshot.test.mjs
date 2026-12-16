import assert from 'node:assert/strict';
import { readFileSync as readFile } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING } from '../testing/process-text/index.mjs';
import {
  readCount, npmDownloads as readDownloads, repoSignals as readRepositorySignals,
  trafficSignals as readTrafficSignals, renderRow, upsertRow as updateOrInsertRow, renderBadge,
  familyWeekly as sumWeeklyDownloads, badgeSet as makeBadges, unavailable as listUnavailable,
  collect as collectSignals, main as runMain, fetchJsonDefault as fetchDocument,
  blankFabricated as blankFabricatedTraffic,
} from './snapshot.mjs';

const SNAPSHOT_DATE = '2026-08-08';
const CLOCK_DATE = '2026-08-09';
const CLOCK_INSTANT_TEXT = '2026-08-09T23:34:56.000Z';
const MOCKED_CLOCK_GLOBALS = Object.freeze(['Date']);
const COLUMN_COUNT = 12;
const EXPECTED_HEADER = 'date,memory_npm_last_day,memory_npm_last_week,kit_npm_last_day,kit_npm_last_week,stars,forks,watchers,clones_14d,clones_uniques_14d,views_14d,views_uniques_14d';
const MEMORY_DAILY_DOWNLOADS = 63;
const MEMORY_WEEKLY_DOWNLOADS = 149;
const KIT_DAILY_DOWNLOADS = 306;
const KIT_WEEKLY_DOWNLOADS = 633;
const MEASURED_ZERO = 0;
const CLONE_COUNT = 12;
const UNIQUE_CLONE_COUNT = 4;
const VIEW_COUNT = 90;
const UNIQUE_VIEW_COUNT = 21;
const COMPLETE_SIGNALS = Object.freeze({
  memoryDay: MEMORY_DAILY_DOWNLOADS, memoryWeek: MEMORY_WEEKLY_DOWNLOADS,
  kitDay: KIT_DAILY_DOWNLOADS, kitWeek: KIT_WEEKLY_DOWNLOADS,
  stars: MEASURED_ZERO, forks: MEASURED_ZERO, watchers: MEASURED_ZERO,
  clonesTotal: CLONE_COUNT, clonesUniques: UNIQUE_CLONE_COUNT, viewsTotal: VIEW_COUNT, viewsUniques: UNIQUE_VIEW_COUNT,
});
const INCOMPLETE_SIGNALS = Object.freeze({
  ...COMPLETE_SIGNALS, clonesTotal: null, clonesUniques: null, viewsTotal: null, viewsUniques: null,
});
const COMPLETE_CELLS = '63,149,306,633,0,0,0,12,4,90,21';
const ABSENT_TRAFFIC_CELLS = '63,149,306,633,0,0,0,,,,';
const EARLIER_DATE = '2026-08-06';
const LATER_DATE = '2026-08-07';
const REVISED_DOWNLOAD_CELLS = '63,149,999,633,0,0,0,12,4,90,21';
const REVISED_STAR_CELLS = '63,149,306,633,5,0,0,12,4,90,21';
const LEGACY_ROWS = Object.freeze([
  '2026-06-22,52,52,249,260,0,0,0,0,0,0,0',
  '2026-08-06,7,229,27,747,0,0,0,0,0,0,0',
  '2026-08-07,27,106,9,364,0,0,0,0,0,0,0',
  '2026-08-08,63,149,306,633,0,0,0,0,0,0,0',
]);
const MIGRATED_ROWS = Object.freeze([
  '2026-06-22,52,52,249,260,0,0,0,,,,',
  '2026-08-06,7,229,27,747,0,0,0,,,,',
  '2026-08-07,27,106,9,364,0,0,0,,,,',
  '2026-08-08,63,149,306,633,0,0,0,,,,',
]);
const MALFORMED_ROW = '2026-08-08,1,2';
const HISTORY_WITHOUT_TRAFFIC = 'date,stars\n2026-08-08,1\n';
const MISSING_COLUMN_ERROR = /column\(s\) not in header/;
const FIELD_SEPARATOR = ',';
const LAST_ROW_INDEX = -1;

const HISTORY_FILENAME = 'history.csv';
const CLONES_BADGE_FILENAME = 'badge-clones.json';
const DOWNLOADS_BADGE_FILENAME = 'badge-downloads.json';
const VIEWS_BADGE_FILENAME = 'badge-views.json';
const BADGE_FILENAMES = Object.freeze([CLONES_BADGE_FILENAME, DOWNLOADS_BADGE_FILENAME, VIEWS_BADGE_FILENAME]);
const SNAPSHOT_FILENAMES = Object.freeze([...BADGE_FILENAMES, HISTORY_FILENAME]);
const MISSING_HISTORY_CODE = 'ENOENT';
const SNAPSHOT_DIRECTORY = '/data';
const VIEWS_BADGE_LABEL = 'views/14d';
const STARS_BADGE_LABEL = 'stars';
const UNIQUE_COUNT_SUFFIX = ' uniq';
const VIEWS_BADGE_MESSAGE = `${UNIQUE_VIEW_COUNT}${UNIQUE_COUNT_SUFFIX}`;
const CLONES_BADGE_MESSAGE = `${UNIQUE_CLONE_COUNT}${UNIQUE_COUNT_SUFFIX}`;
const UNAVAILABLE_BADGE_MESSAGE = 'n/a';
const ZERO_BADGE_MESSAGE = '0';
const AVAILABLE_BADGE_COLOR = 'blue';
const UNAVAILABLE_BADGE_COLOR = 'lightgrey';
const BADGE_SCHEMA_VERSION = 1;
const FAMILY_WEEKLY_DOWNLOADS = 782;
const FAMILY_DOWNLOADS_MESSAGE = `${FAMILY_WEEKLY_DOWNLOADS}`;

const OBSERVED_COUNT = 7;
const countCases = Object.freeze([
  Object.freeze([MEASURED_ZERO, MEASURED_ZERO]), Object.freeze([OBSERVED_COUNT, OBSERVED_COUNT]),
  Object.freeze([undefined, null]), Object.freeze([null, null]), Object.freeze([-1, null]), Object.freeze([1.5, null]), Object.freeze(['3', null]),
  Object.freeze([NaN, null]), Object.freeze([Infinity, null]), Object.freeze([Object.freeze({}), null]), Object.freeze([Object.freeze([]), null]),
]);
const FAILED_DOWNLOAD_PAYLOAD = Object.freeze({ error: 'not found' });
const DENIED_TRAFFIC_PAYLOAD = Object.freeze({ message: 'Must have push access to repository' });
const ZERO_TRAFFIC = Object.freeze({ total: MEASURED_ZERO, uniques: MEASURED_ZERO });
const MISSING_TRAFFIC = Object.freeze({ total: null, uniques: null });
const MISSING_REPOSITORY_SIGNALS = Object.freeze({ stars: null, forks: null, watchers: null });
const MISSING_VIEW_NAMES = Object.freeze(['traffic views (total)', 'traffic views (uniques)']);
const MISSING_SIGNAL_NAMES = Object.freeze(['npm downloads (kit, last-day)', ...MISSING_VIEW_NAMES]);
const MISSING_TRAFFIC_NAMES = Object.freeze(['traffic clones (total)', 'traffic clones (uniques)', ...MISSING_VIEW_NAMES]);

const REPOSITORY_NAME = 'o/r';
const ACCESS_TOKEN = 'secret';
const TOKEN_AUTHORIZATION = 'Bearer secret';
const AUTHORIZATION_HEADER = 'authorization';
const GITHUB_REPOSITORY_ENDPOINT = 'https://api.github.com/repos/o/r';
const GITHUB_CLONES_ENDPOINT = 'https://api.github.com/repos/o/r/traffic/clones';
const GITHUB_VIEWS_ENDPOINT = 'https://api.github.com/repos/o/r/traffic/views';
const TRAFFIC_ENDPOINTS = Object.freeze([GITHUB_CLONES_ENDPOINT, GITHUB_VIEWS_ENDPOINT]);
const ENDPOINT_PAYLOADS = Object.freeze({
  'https://api.npmjs.org/downloads/point/last-day/%40sabaiway%2Fagent-workflow-memory': Object.freeze({ downloads: MEMORY_DAILY_DOWNLOADS }),
  'https://api.npmjs.org/downloads/point/last-week/%40sabaiway%2Fagent-workflow-memory': Object.freeze({ downloads: MEMORY_WEEKLY_DOWNLOADS }),
  'https://api.npmjs.org/downloads/point/last-day/%40sabaiway%2Fagent-workflow-kit': Object.freeze({ downloads: KIT_DAILY_DOWNLOADS }),
  'https://api.npmjs.org/downloads/point/last-week/%40sabaiway%2Fagent-workflow-kit': Object.freeze({ downloads: KIT_WEEKLY_DOWNLOADS }),
  [GITHUB_REPOSITORY_ENDPOINT]: Object.freeze({ stargazers_count: MEASURED_ZERO, forks_count: MEASURED_ZERO, subscribers_count: MEASURED_ZERO }),
  [GITHUB_CLONES_ENDPOINT]: Object.freeze({ count: CLONE_COUNT, uniques: UNIQUE_CLONE_COUNT }),
  [GITHUB_VIEWS_ENDPOINT]: Object.freeze({ count: VIEW_COUNT, uniques: UNIQUE_VIEW_COUNT }),
});
const MOCK_ENDPOINT = 'https://example.test/x';
const MOCK_TRAFFIC_ENDPOINT = 'https://example.test/traffic';
const READ_DOWNLOAD_PAYLOAD = Object.freeze({ downloads: OBSERVED_COUNT });
const FETCH_HEADERS = Object.freeze({ [AUTHORIZATION_HEADER]: TOKEN_AUTHORIZATION });
const FORBIDDEN_STATUS = 403;
const REQUEST_ERROR = 'ENOTFOUND';
const INVALID_DOCUMENT_ERROR = 'not json';
const FETCH_METHOD = 'fetch';

const SNAPSHOT_VARIABLES = Object.freeze({ STATS_REPO: REPOSITORY_NAME, STATS_DIR: SNAPSHOT_DIRECTORY });
const DATED_VARIABLES = Object.freeze({ ...SNAPSHOT_VARIABLES, STATS_DATE: SNAPSHOT_DATE });
const COMPLETE_ENTRY_PAYLOAD = Object.freeze({
  downloads: 5, stargazers_count: 1, forks_count: 2, subscribers_count: 3, count: 9, uniques: 4,
});
const COMPLETE_ENTRY_CELLS = '5,5,5,5,1,2,3,9,4,9,4';
const PARTIAL_ENTRY_CELLS = '5,5,5,5,1,2,3,,,,';
const USAGE_EXIT = 2;
const REQUIRED_VARIABLES_ERROR = /STATS_REPO and STATS_DIR are required/;
const WARNING_ANNOTATION = /^::warning title=Stats signals unavailable::/;
const GAP_EXPLANATION = /recorded as EMPTY \(not 0\)/;
const TRAFFIC_TOKEN_HINT = /STATS_TOKEN/;
const missingSignalReport = `${MISSING_TRAFFIC_NAMES.length} signal(s) UNAVAILABLE`;

const WORKFLOW_LOCATION = '../../.github/workflows/stats.yml';
const WORKFLOW_CASES = Object.freeze([
  Object.freeze(['runs the tested collector without inline collection', Object.freeze([/scripts\/stats\/snapshot\.mjs/]), Object.freeze([/api\.npmjs\.org/])]),
  Object.freeze(['pushes explicitly to the stats branch', Object.freeze([/STATS_BRANCH:\s*stats/, /git push origin "\$STATS_BRANCH"/]), Object.freeze([/^\s*git push\s*$/m])]),
  Object.freeze(['bootstraps the data branch with an empty tree', Object.freeze([/hash-object -w -t tree \/dev\/null/]), Object.freeze([])]),
  Object.freeze(['warns when it starts a fresh history and never seeds it from main',
    Object.freeze([/::warning title=Stats data branch missing::/, /NOT recovered by this run/]), Object.freeze([/cp\s+stats\/history\.csv/])]),
]);

const fixedInstant = Date.parse(CLOCK_INSTANT_TEXT);
const formatRow = (date, cells) => [date, cells].join(FIELD_SEPARATOR);
const formatHistory = (...rows) => [EXPECTED_HEADER, ...rows, EMPTY_TEXT].join(LINE_FEED);
const completeRow = formatRow(SNAPSHOT_DATE, COMPLETE_CELLS);
const earlierRow = formatRow(EARLIER_DATE, COMPLETE_CELLS);
const laterRow = formatRow(LATER_DATE, COMPLETE_CELLS);
const revisedDownloadRow = formatRow(SNAPSHOT_DATE, REVISED_DOWNLOAD_CELLS);
const revisedStarRow = formatRow(EARLIER_DATE, REVISED_STAR_CELLS);
const legacyHistory = formatHistory(...LEGACY_ROWS);
const migratedHistory = formatHistory(...MIGRATED_ROWS);
const malformedHistory = formatHistory(MALFORMED_ROW);
const historyCases = Object.freeze([
  Object.freeze(['writes the header and one row on the first run', EMPTY_TEXT, SNAPSHOT_DATE, completeRow, formatHistory(completeRow)]),
  Object.freeze(['appends a new day to the existing history', formatHistory(earlierRow), LATER_DATE, laterRow, formatHistory(earlierRow, laterRow)]),
  Object.freeze(['replaces the same day without adding a row', formatHistory(completeRow), SNAPSHOT_DATE, revisedDownloadRow, formatHistory(revisedDownloadRow)]),
  Object.freeze(['replaces an earlier day in place', formatHistory(earlierRow, laterRow), EARLIER_DATE, revisedStarRow, formatHistory(revisedStarRow, laterRow)]),
  Object.freeze(['accepts the inherited history unchanged', legacyHistory, SNAPSHOT_DATE, LEGACY_ROWS.at(LAST_ROW_INDEX), legacyHistory]),
]);
const migrationCases = Object.freeze([
  Object.freeze(['blanks only the four fabricated traffic columns', legacyHistory, migratedHistory]),
  Object.freeze(['keeps the migrated history unchanged on a second pass', migratedHistory, migratedHistory]),
  Object.freeze(['preserves a malformed row', malformedHistory, malformedHistory]),
  Object.freeze(['preserves empty input', EMPTY_TEXT, EMPTY_TEXT]),
]);

const makeSnapshotStorage = () => {
  const files = new Map();
  return {
    files,
    storage: {
      mkdirSync: () => undefined,
      readFileSync: (path) => { throw Object.assign(new Error(`${MISSING_HISTORY_CODE}: ${path}`), { code: MISSING_HISTORY_CODE }); },
      writeFileSync: (path, content) => files.set(path, content),
    },
  };
};

const makeSnapshotPath = (filename) => join(SNAPSHOT_DIRECTORY, filename);
const writtenReport = `wrote ${makeSnapshotPath(HISTORY_FILENAME)} (${COLUMN_COUNT} columns) + ${BADGE_FILENAMES.length} badge file(s)`;
const readWrittenFile = (files, filename) => files.get(makeSnapshotPath(filename));
const listWrittenPaths = (files) => [...files.keys()].sort();
const expectedPaths = Object.freeze(SNAPSHOT_FILENAMES.map(makeSnapshotPath));
const runSnapshot = async (variables, fetchPayload) => {
  const { files, storage } = makeSnapshotStorage();
  const outputChunks = [];
  const errorChunks = [];
  const exitStatus = await runMain({
    env: { ...variables }, fetchJson: fetchPayload, io: storage,
    out: (message) => outputChunks.push(message), err: (message) => errorChunks.push(message),
  });
  return { files, exitStatus, standardOutput: outputChunks.join(EMPTY_TEXT), standardError: errorChunks.join(EMPTY_TEXT) };
};
const fetchCompleteSnapshot = async () => ({ ...COMPLETE_ENTRY_PAYLOAD });
const fetchEndpointPayload = async (endpoint) => ({ ...ENDPOINT_PAYLOADS[endpoint] });

describe('snapshot signals', () => {
  it('accepts only nonnegative integer counts and preserves zero', () => {
    for (const [input, expectedCount] of countCases) assert.equal(readCount(input), expectedCount, String(input));
  });

  it('decodes npm and GitHub payloads without inventing measurements', () => {
    const payloadCases = [
      [readDownloads, null, null],
      [readDownloads, FAILED_DOWNLOAD_PAYLOAD, null],
      [readDownloads, { downloads: MEASURED_ZERO }, MEASURED_ZERO],
      [readRepositorySignals, null, MISSING_REPOSITORY_SIGNALS],
      [readTrafficSignals, DENIED_TRAFFIC_PAYLOAD, MISSING_TRAFFIC],
      [readTrafficSignals, { count: MEASURED_ZERO, uniques: MEASURED_ZERO }, ZERO_TRAFFIC],
    ];
    for (const [decodePayload, payload, expectedSignal] of payloadCases) assert.deepEqual(decodePayload(payload), expectedSignal);
  });

  it('renders missing traffic as empty history cells', () => {
    assert.equal(renderRow(SNAPSHOT_DATE, { ...INCOMPLETE_SIGNALS }), formatRow(SNAPSHOT_DATE, ABSENT_TRAFFIC_CELLS));
  });

  it('lists exactly the unavailable signals', () => {
    const availabilityCases = [
      [{ ...COMPLETE_SIGNALS }, []],
      [{ ...COMPLETE_SIGNALS, kitDay: null, viewsTotal: null, viewsUniques: null }, MISSING_SIGNAL_NAMES],
      [{ ...INCOMPLETE_SIGNALS }, MISSING_TRAFFIC_NAMES],
    ];
    for (const [signals, expectedNames] of availabilityCases) assert.deepEqual(listUnavailable(signals), expectedNames);
  });
});

describe('snapshot history', () => {
  for (const [title, previousHistory, date, replacementRow, expectedHistory] of historyCases) {
    it(title, () => assert.equal(updateOrInsertRow(previousHistory, date, replacementRow), expectedHistory));
  }
});

describe('snapshot badges', () => {
  const badgeCases = [
    ['renders a measured count with its suffix', VIEWS_BADGE_LABEL, COMPLETE_SIGNALS.viewsUniques, UNIQUE_COUNT_SUFFIX, VIEWS_BADGE_MESSAGE, AVAILABLE_BADGE_COLOR],
    ['renders an unavailable count in grey', VIEWS_BADGE_LABEL, null, undefined, UNAVAILABLE_BADGE_MESSAGE, UNAVAILABLE_BADGE_COLOR],
    ['renders zero as a measured count', STARS_BADGE_LABEL, MEASURED_ZERO, undefined, ZERO_BADGE_MESSAGE, AVAILABLE_BADGE_COLOR],
  ];
  for (const [title, label, count, suffix, message, color] of badgeCases) {
    it(title, () => assert.deepEqual(renderBadge({ label, value: count, suffix }), { schemaVersion: BADGE_SCHEMA_VERSION, label, message, color }));
  }

  it('totals weekly downloads only when both packages report counts', () => {
    const weeklyCases = [
      [MEMORY_WEEKLY_DOWNLOADS, KIT_WEEKLY_DOWNLOADS, FAMILY_WEEKLY_DOWNLOADS, FAMILY_DOWNLOADS_MESSAGE],
      [null, KIT_WEEKLY_DOWNLOADS, null, UNAVAILABLE_BADGE_MESSAGE],
      [MEMORY_WEEKLY_DOWNLOADS, null, null, UNAVAILABLE_BADGE_MESSAGE],
    ];
    for (const [memoryWeek, kitWeek, weeklyTotal, message] of weeklyCases) {
      assert.equal(sumWeeklyDownloads(memoryWeek, kitWeek), weeklyTotal);
      assert.equal(makeBadges({ ...COMPLETE_SIGNALS, memoryWeek, kitWeek })[DOWNLOADS_BADGE_FILENAME]?.message, message);
    }
  });

  it('provides exactly the three badge filenames', () => {
    assert.deepEqual(Object.keys(makeBadges({ ...COMPLETE_SIGNALS })).sort(), BADGE_FILENAMES);
  });
});

describe('snapshot collection', () => {
  const collectionCases = [
    ['preserves readable signals when traffic is denied', null, TRAFFIC_ENDPOINTS, INCOMPLETE_SIGNALS],
  ];
  for (const [title, token, deniedEndpoints, expectedSignals] of collectionCases) {
    it(title, async () => {
      const fetchPayload = async (endpoint) => {
        const payload = ENDPOINT_PAYLOADS[endpoint];
        return !payload || deniedEndpoints.includes(endpoint) ? null : { ...payload };
      };
      assert.deepEqual(await collectSignals({ repo: REPOSITORY_NAME, token, fetchJson: fetchPayload }), expectedSignals);
    });
  }

  const authorizationCases = [
    ['sends authorization with the repository token', ACCESS_TOKEN, [[AUTHORIZATION_HEADER, TOKEN_AUTHORIZATION]]],
    ['omits authorization without a repository token', null, []],
  ];
  for (const [title, token, expectedHeaders] of authorizationCases) {
    it(title, async (context) => {
      const fetchPayload = context.mock.fn(async () => null);
      await collectSignals({ repo: REPOSITORY_NAME, token, fetchJson: fetchPayload });
      const repositoryCall = fetchPayload.mock.calls.find(({ arguments: [endpoint] }) => endpoint === GITHUB_REPOSITORY_ENDPOINT);
      assert.ok(repositoryCall);
      const [, headers] = repositoryCall.arguments;
      assert.deepEqual(Object.entries(headers).filter(([name]) => name === AUTHORIZATION_HEADER), expectedHeaders);
    });
  }
});

describe('snapshot traffic migration', () => {
  for (const [title, previousHistory, expectedHistory] of migrationCases) {
    it(title, () => assert.equal(blankFabricatedTraffic(previousHistory), expectedHistory));
  }
  it('refuses a history with missing traffic columns', () => {
    assert.throws(() => blankFabricatedTraffic(HISTORY_WITHOUT_TRAFFIC), MISSING_COLUMN_ERROR);
  });
});

describe('snapshot transport', () => {
  it('passes request headers through and returns the parsed response', async (context) => {
    const fetchRequest = context.mock.method(globalThis, FETCH_METHOD, async () => ({
      ok: true, json: async () => ({ ...READ_DOWNLOAD_PAYLOAD }),
    }));
    assert.deepEqual(await fetchDocument(MOCK_ENDPOINT, FETCH_HEADERS), READ_DOWNLOAD_PAYLOAD);
    const [request] = fetchRequest.mock.calls;
    assert.deepEqual(request.arguments, [MOCK_ENDPOINT, { headers: FETCH_HEADERS }]);
  });

  const failedRequests = [
    ['marks a forbidden traffic response as unavailable', MOCK_TRAFFIC_ENDPOINT, async () => ({
      ok: false, status: FORBIDDEN_STATUS, json: async () => ({ ...DENIED_TRAFFIC_PAYLOAD }),
    })],
    ['marks a thrown request as unavailable', MOCK_ENDPOINT, async () => { throw new Error(REQUEST_ERROR); }],
    ['marks an invalid response document as unavailable', MOCK_ENDPOINT, async () => ({
      ok: true, json: async () => { throw new Error(INVALID_DOCUMENT_ERROR); },
    })],
  ];
  for (const [title, endpoint, fetchRequest] of failedRequests) {
    it(title, async (context) => {
      context.mock.method(globalThis, FETCH_METHOD, fetchRequest);
      assert.equal(await fetchDocument(endpoint), null);
    });
  }
});

describe('snapshot entry point', () => {
  it('refuses to write without both required variables', async () => {
    const incompleteVariables = [{}, { STATS_REPO: REPOSITORY_NAME }, { STATS_DIR: SNAPSHOT_DIRECTORY }];
    for (const variables of incompleteVariables) {
      const { files, exitStatus, standardError } = await runSnapshot(variables, async () => null);
      assert.equal(exitStatus, USAGE_EXIT);
      assert.deepEqual(listWrittenPaths(files), []);
      assert.match(standardError, REQUIRED_VARIABLES_ERROR);
    }
  });

  it('writes a complete snapshot at the requested date without a warning', async () => {
    const variables = { ...DATED_VARIABLES, GH_TOKEN: ACCESS_TOKEN };
    const { files, exitStatus, standardOutput, standardError } = await runSnapshot(variables, fetchEndpointPayload);
    assert.equal(exitStatus, SUCCESS_EXIT);
    assert.deepEqual(listWrittenPaths(files), expectedPaths);
    assert.equal(readWrittenFile(files, HISTORY_FILENAME), formatHistory(completeRow));
    assert.equal(JSON.parse(readWrittenFile(files, VIEWS_BADGE_FILENAME)).message, VIEWS_BADGE_MESSAGE);
    assert.equal(JSON.parse(readWrittenFile(files, CLONES_BADGE_FILENAME)).message, CLONES_BADGE_MESSAGE);
    assert.equal(standardOutput, EMPTY_TEXT);
    assert.ok(standardError.includes(writtenReport), standardError);
  });

  it('writes a snapshot with gaps and reports them on both channels', async () => {
    const fetchPayload = async (endpoint) => TRAFFIC_ENDPOINTS.includes(endpoint) ? null : { ...COMPLETE_ENTRY_PAYLOAD };
    const { files, exitStatus, standardOutput, standardError } = await runSnapshot(DATED_VARIABLES, fetchPayload);
    assert.equal(exitStatus, SUCCESS_EXIT);
    assert.equal(readWrittenFile(files, HISTORY_FILENAME), formatHistory(formatRow(SNAPSHOT_DATE, PARTIAL_ENTRY_CELLS)));
    assert.match(standardOutput, WARNING_ANNOTATION);
    assert.match(standardOutput, GAP_EXPLANATION);
    assert.match(standardOutput, TRAFFIC_TOKEN_HINT);
    assert.ok(standardError.includes(missingSignalReport), standardError);
    assert.equal(JSON.parse(readWrittenFile(files, VIEWS_BADGE_FILENAME)).message, UNAVAILABLE_BADGE_MESSAGE);
  });

  it('uses the fixed UTC date when STATS_DATE is unset', async (context) => {
    context.mock.timers.enable({ apis: [...MOCKED_CLOCK_GLOBALS], now: fixedInstant });
    const { files, exitStatus } = await runSnapshot(SNAPSHOT_VARIABLES, fetchCompleteSnapshot);
    assert.equal(exitStatus, SUCCESS_EXIT);
    assert.equal(readWrittenFile(files, HISTORY_FILENAME), formatHistory(formatRow(CLOCK_DATE, COMPLETE_ENTRY_CELLS)));
  });
});

describe('stats workflow', () => {
  const workflowText = readFile(new URL(WORKFLOW_LOCATION, import.meta.url), TEXT_ENCODING);
  for (const [title, requiredPatterns, forbiddenPatterns] of WORKFLOW_CASES) {
    it(title, () => {
      for (const pattern of requiredPatterns) assert.match(workflowText, pattern);
      for (const pattern of forbiddenPatterns) assert.doesNotMatch(workflowText, pattern);
    });
  }
});
