import { readFileSync } from 'node:fs';
import { runVectors } from '../src/interactable.js';
const data = JSON.parse(readFileSync(new URL('../../../interop/test_vectors/interactable.json', import.meta.url)));
const fails = runVectors(data);
console.log(fails.length ? fails.join('\n') : `threedog(js): all ${data.cases.length} vector cases pass`);
process.exit(fails.length ? 1 : 0);
