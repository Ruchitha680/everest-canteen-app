#!/usr/bin/env node
// Keeps every package.json version in lockstep with the root package.json,
// which is the single source of truth for the app version. Run via
// `npm run version:sync`; pass `--check` (used by CI/tooling) to verify
// without writing, exiting non-zero when a package has drifted.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const VERSION_PATTERN = /^(\d+)\.(\d+)\.(\d+)$/;

const DEPENDENT_PACKAGES = ['client/package.json', 'server/package.json'];

const checkOnly = process.argv.includes('--check');

function readJson(relativePath) {
  return JSON.parse(readFileSync(resolve(ROOT, relativePath), 'utf8'));
}

function syncTarget(relativePath, version) {
  const absolutePath = resolve(ROOT, relativePath);
  const contents = readFileSync(absolutePath, 'utf8');
  const current = JSON.parse(contents).version;

  if (current === version) {
    return { relativePath, changed: false, previous: current };
  }

  if (!checkOnly) {
    const updated = contents.replace(
      /("version"\s*:\s*")[^"]*(")/,
      `$1${version}$2`,
    );
    writeFileSync(absolutePath, updated);
  }

  return { relativePath, changed: true, previous: current };
}

const rootVersion = readJson('package.json').version;

if (!VERSION_PATTERN.test(rootVersion)) {
  console.error(
    `Invalid version "${rootVersion}" in package.json. Expected Major.Minor.Patch.`,
  );
  process.exit(1);
}

const results = DEPENDENT_PACKAGES.map((relativePath) =>
  syncTarget(relativePath, rootVersion),
);

const drifted = results.filter((result) => result.changed);

if (drifted.length === 0) {
  console.log(`Version ${rootVersion} is in sync across all packages.`);
  process.exit(0);
}

for (const result of drifted) {
  const action = checkOnly ? 'out of sync' : 'updated';
  console.error(
    `${result.relativePath}: ${action} (${result.previous} -> ${rootVersion})`,
  );
}

if (checkOnly) {
  console.error(
    `Version drift detected. Run "npm run version:sync" to fix.`,
  );
  process.exit(1);
}

console.log(`Synced version ${rootVersion} to ${drifted.length} package(s).`);
