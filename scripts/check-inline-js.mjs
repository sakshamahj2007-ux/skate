import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const sourcePath = path.resolve('src/game.js');
if (!fs.existsSync(sourcePath)) {
  console.error('Missing src/game.js');
  process.exit(1);
}

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'apex-check-'));
const tempFile = path.join(tempDir, 'game.mjs');
try {
  fs.copyFileSync(sourcePath, tempFile);
  const result = spawnSync(process.execPath, ['--check', tempFile], { stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true });
}
