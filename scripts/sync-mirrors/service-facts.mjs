import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadServiceFragments, mergeServices, renderServiceFacts, SERVICE_FACTS_FILE } from '../../agent-workflow-kit/tools/services/index.mjs';
import { composeWriteChange, summarizePlan } from './changes.mjs';
import { BRIDGE_DIRECTORIES, KIT_TOOLS } from './manifest.mjs';
import { TEXT_ENCODING } from './text.mjs';

const SERVICES_DIRECTORY = `${KIT_TOOLS}/services`;

const planBridgeFacts = (root, { bridge, services, fragments }) => {
  const content = renderServiceFacts(mergeServices(services, fragments));
  const relativePath = join(bridge, SERVICE_FACTS_FILE);
  const target = join(root, relativePath);
  if (existsSync(target) && readFileSync(target, TEXT_ENCODING) === content) return [];
  return [composeWriteChange({ relativePath, target, content })];
};

// Each canon bridge's service-facts.txt (spec kit/services), planned first so the bridge mirror carries it.
export const planServiceFacts = (root, manifests) => {
  const fragments = loadServiceFragments({ servicesDir: join(root, SERVICES_DIRECTORY) });
  const changes = BRIDGE_DIRECTORIES.flatMap((bridge) => planBridgeFacts(root, { bridge, services: manifests.get(bridge).services, fragments }));
  return summarizePlan(changes, BRIDGE_DIRECTORIES.length);
};
