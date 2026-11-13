#!/usr/bin/env node
// Stamps the exported web bundle with build metadata so any deployed link
// (live or preview channel) can identify its exact version at /version.json.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function readGitSha() {
  try {
    return execSync('git rev-parse --short HEAD', {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim();
  } catch {
    return '';
  }
}

const version = JSON.parse(
  readFileSync(resolve(ROOT, 'package.json'), 'utf8'),
).version;

const metadata = {
  version,
  gitSha: readGitSha(),
  builtAt: new Date().toISOString(),
};

const outPath = resolve(ROOT, 'client/dist/version.json');
writeFileSync(outPath, `${JSON.stringify(metadata, null, 2)}\n`);

console.log(`Wrote client/dist/version.json (v${version}).`);
