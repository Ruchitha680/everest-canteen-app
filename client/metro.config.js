const http = require('http');
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '..');

const config = getDefaultConfig(projectRoot);

config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];
config.server.unstable_serverRoot = workspaceRoot;

config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  if (req.url && req.url.startsWith('/api/')) {
    const apiReq = http.request(
      {
        hostname: '127.0.0.1',
        port: 3000,
        path: req.url,
        method: req.method,
        headers: { ...req.headers, host: 'localhost:3000' },
      },
      (apiRes) => {
        res.writeHead(apiRes.statusCode, apiRes.headers);
        apiRes.pipe(res);
      },
    );
    apiReq.on('error', (err) => {
      console.error('API proxy error:', err.message);
      if (!res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
      }
      res.end(JSON.stringify({ error: 'proxy_error' }));
    });
    req.pipe(apiReq);
    return;
  }
  return middleware(req, res, next);
};

module.exports = config;
