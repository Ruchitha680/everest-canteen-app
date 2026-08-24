// Dev reverse proxy: serves the Metro web bundle and the API on one origin so
// browsers never make cross-origin or private-network requests. Open the app
// through this port (http://localhost:8080) instead of Metro's LAN URL.
//
//   /api/*  -> API server (localhost:3000)
//   *       -> Metro (localhost:8081, including HMR websocket upgrades)
import http from 'node:http';
import net from 'node:net';

const METRO = {
  host: '127.0.0.1',
  port: Number(process.env.METRO_PORT ?? 8081),
};
const API = { host: '127.0.0.1', port: Number(process.env.API_PORT ?? 3000) };
const PORT = Number(process.env.PROXY_PORT ?? 8080);

function isApiPath(url) {
  return url.startsWith('/api/');
}

function proxyRequest(req, res) {
  const target = isApiPath(req.url ?? '') ? API : METRO;
  const upstream = http.request(
    {
      host: target.host,
      port: target.port,
      path: req.url,
      method: req.method,
      headers: { ...req.headers, host: `${target.host}:${target.port}` },
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers);
      proxyRes.pipe(res);
    },
  );
  upstream.on('error', () => {
    res.writeHead(502, { 'content-type': 'text/plain' });
    res.end(`dev-proxy: ${target.host}:${target.port} unreachable`);
  });
  req.pipe(upstream);
}

function tunnelUpgrade(req, socket, head) {
  const target = isApiPath(req.url ?? '') ? API : METRO;
  const upstream = net.connect(target.port, target.host, () => {
    const headerLines = [`${req.method} ${req.url} HTTP/1.1`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      headerLines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
    }
    upstream.write(`${headerLines.join('\r\n')}\r\n\r\n`);
    if (head.length > 0) {
      upstream.write(head);
    }
    upstream.pipe(socket);
    socket.pipe(upstream);
  });
  upstream.on('error', () => socket.destroy());
  socket.on('error', () => upstream.destroy());
}

const server = http.createServer(proxyRequest);
server.on('upgrade', tunnelUpgrade);

server.listen(PORT, () => {
  console.log(
    `dev-proxy listening on http://localhost:${PORT} ` +
      `(metro :${METRO.port}, api :${API.port})`,
  );
});
