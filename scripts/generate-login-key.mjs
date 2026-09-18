#!/usr/bin/env node
import { generateKeyPairSync } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const outFlagIndex = process.argv.indexOf('--out');
const outDir =
  outFlagIndex !== -1 ? resolve(process.argv[outFlagIndex + 1]) : null;

const { publicKey, privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
});

const publicPem = publicKey.export({ type: 'spki', format: 'pem' });
const privatePem = privateKey.export({ type: 'pkcs8', format: 'pem' });

process.stdout.write(`RSA-2048 keypair ready.

1) Add BOTH secrets to Infisical (dev env):

   INFISICAL_ENV=dev infisical secrets set \\
     LOGIN_PRIVATE_KEY="$(cat <<'PEM'
${privatePem}PEM
)" \\
     EXPO_PUBLIC_LOGIN_PUBLIC_KEY="$(cat <<'PEM'
${publicPem}PEM
)"

2) Restart the API:        npm run dev:server   (injects LOGIN_PRIVATE_KEY)
   Restart the web client: npm run dev:client   (inlines EXPO_PUBLIC_LOGIN_PUBLIC_KEY)

EXPO_PUBLIC_LOGIN_PUBLIC_KEY (copy for .env / client config if ever needed):
${publicPem}LOGIN_PRIVATE_KEY (server-only; never share, never commit):
${privatePem}`);

if (outDir) {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'login-public.pem'), publicPem);
  writeFileSync(join(outDir, 'login-private.pem'), privatePem);
  process.stdout.write(
    `Wrote login-public.pem and login-private.pem to ${outDir}\n`,
  );
}
