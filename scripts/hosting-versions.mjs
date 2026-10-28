#!/usr/bin/env node
// Lists and resolves Firebase Hosting versions. Firebase Hosting is the source
// of record for version IDs; nothing is stored in the repository.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const PROJECT = process.env.FIREBASE_PROJECT ?? 'everest-canteen-71e5a';
const SITE = process.env.FIREBASE_SITE ?? PROJECT;
const API = 'https://firebasehosting.googleapis.com/v1beta1';
const CONFIGSTORE = join(homedir(), '.config', 'configstore', 'firebase-tools.json');

function readAccessToken() {
  try {
    return JSON.parse(readFileSync(CONFIGSTORE, 'utf8')).tokens?.access_token ?? '';
  } catch {
    return '';
  }
}

function refreshToken() {
  try {
    execFileSync('firebase', ['hosting:channel:list', '--json', '--project', PROJECT], {
      stdio: ['ignore', 'ignore', 'ignore'],
    });
  } catch {
    // The auth check below reports the failure with guidance.
  }
}

async function fetchVersionsPage(token, pageToken) {
  const query = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
  const url = `${API}/projects/${PROJECT}/sites/${SITE}/versions?pageSize=100${query}`;
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (response.status === 401 || response.status === 403) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`Hosting API request failed (${response.status}).`);
  }
  return response.json();
}

async function listVersions() {
  let token = readAccessToken();
  let page = await fetchVersionsPage(token, '');

  if (!page) {
    refreshToken();
    token = readAccessToken();
    page = await fetchVersionsPage(token, '');
  }

  if (!page) {
    throw new Error('Not authenticated with Firebase. Run "firebase login" and try again.');
  }

  const versions = [...(page.versions ?? [])];
  let nextPageToken = page.nextPageToken ?? '';

  while (nextPageToken) {
    const next = await fetchVersionsPage(token, nextPageToken);
    if (!next) {
      break;
    }
    versions.push(...(next.versions ?? []));
    nextPageToken = next.nextPageToken ?? '';
  }

  return versions;
}

function toVersionId(version) {
  return (version.name ?? '').split('/versions/')[1] ?? '';
}

async function resolveTarget(target) {
  let value = target.startsWith('@') ? target.slice(1) : target;
  if (value.includes('/versions/')) {
    value = value.split('/versions/').pop();
  }

  const versions = await listVersions();
  const exact = versions.find((version) => toVersionId(version) === value);
  if (exact) {
    return toVersionId(exact);
  }

  if (!/^[0-9a-f]+$/i.test(value)) {
    throw new Error(
      `"${target}" is not a Hosting version. Pass the console Hash or a full VERSION_ID.`,
    );
  }

  const matches = versions.filter((version) =>
    toVersionId(version).toLowerCase().endsWith(value.toLowerCase()),
  );

  if (matches.length === 0) {
    throw new Error(`No Hosting version ends with "${target}".`);
  }
  if (matches.length > 1) {
    throw new Error(`"${target}" matches ${matches.length} versions; use more characters.`);
  }

  return toVersionId(matches[0]);
}

function formatTable(versions) {
  const rows = versions.map((version) => ({
    hash: toVersionId(version).slice(-6),
    id: toVersionId(version),
    created: (version.createTime ?? '').replace('T', ' ').replace('Z', ' UTC'),
    files: String(version.fileCount ?? ''),
    status: version.status ?? '',
  }));

  const width = (key, label) => Math.max(label.length, ...rows.map((row) => row[key].length));
  const widths = {
    hash: width('hash', 'HASH'),
    id: width('id', 'VERSION_ID'),
    created: width('created', 'CREATED'),
    files: width('files', 'FILES'),
    status: width('status', 'STATUS'),
  };

  const line = (row) =>
    [
      row.hash.padEnd(widths.hash),
      row.id.padEnd(widths.id),
      row.created.padEnd(widths.created),
      row.files.padStart(widths.files),
      row.status.padEnd(widths.status),
    ].join('  ');

  const header = {
    hash: 'HASH',
    id: 'VERSION_ID',
    created: 'CREATED',
    files: 'FILES',
    status: 'STATUS',
  };

  return [line(header), ...rows.map(line)].join('\n');
}

async function main() {
  const [command = 'list', argument] = process.argv.slice(2);

  try {
    if (command === 'resolve') {
      if (!argument) {
        throw new Error('Usage: node scripts/hosting-versions.mjs resolve <hash|versionId>');
      }
      process.stdout.write(`${await resolveTarget(argument)}\n`);
      return;
    }

    if (command === 'list') {
      const versions = await listVersions();
      process.stdout.write(`${formatTable(versions)}\n`);
      return;
    }

    throw new Error(`Unknown command "${command}". Use "list" or "resolve <target>".`);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exit(1);
  }
}

main();
