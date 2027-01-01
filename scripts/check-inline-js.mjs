import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const htmlPath = path.resolve('index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const modules = [...html.matchAll(/<script\\b([^>]*)>([\\s\\S]*?)<\\/script>/gi)]
  .filter(([, attrs]) => /type\\s*=\\s*["']module["']/i.test(attrs));

if (modules.length !== 1) {
  console.error(`Expected exactly one inline module script; found ${modules.length}.`);
  process.exit(1);
}

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'apex-check-'));
const tempFile = path.join(tempDir, 'game.mjs');
try {
  fs.writeFileSync(tempFile, modules[0][2], 'utf8');
  const result = spawnSync(process.execPath, ['--check', tempFile], { stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true });
}
