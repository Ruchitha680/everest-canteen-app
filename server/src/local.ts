import { createServer } from 'node:http';
import { createApp } from './app';
import { loadEnv } from './config/env';

const env = loadEnv();
const server = createServer(createApp());

server.listen(env.port, () => {
  console.log(`e-canteen api listening on http://localhost:${env.port}`);
});
