import { loadKitConfig } from './kit-config.mjs';

export default await loadKitConfig({ root: process.cwd(), importPackage: (name) => import(name) });
