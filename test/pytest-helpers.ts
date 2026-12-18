import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { expandPath, loadConfig } from '../src/config.ts';

const config = loadConfig();
const venv = resolve('.venv-test/bin/python');
export const fixture = {
  ...config, targetRepoPath: resolve('test/fixtures/pytest'), targetTestPaths: ['unit/test_order.py'],
  targetPython: existsSync(venv) ? venv : expandPath(process.cwd(), config.targetPython),
};
