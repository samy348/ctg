import http from 'node:http';
import { readFile } from 'node:fs/promises';

const port = Number(process.env.PORT || 8080);
const routes = new Map([
  ['/', { path: './index.html', type: 'text/html; charset=utf-8' }],
  ['/index.html', { path: './index.html', type: 'text/html; charset=utf-8' }],
  ['/styles.css', { path: './styles.css', type: 'text/css; charset=utf-8' }],
  ['/src/app.js', { path: './src/app.js', type: 'text/javascript; charset=utf-8' }],
  ['/src/ctg.js', { path: './src/ctg.js', type: 'text/javascript; charset=utf-8' }],
]);

const server = http.createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405);
    response.end('Method not allowed');
    return;
  }

  const url = new URL(request.url, 'http://127.0.0.1');
  const route = routes.get(url.pathname);

  if (!route) {
    response.writeHead(404);
    response.end('Not found');
    return;
  }

  try {
    const content = await readFile(new URL(route.path, import.meta.url));
    response.writeHead(200, { 'Content-Type': route.type });
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch {
    response.writeHead(500);
    response.end('Unable to read application file');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`CTG disponible sur http://127.0.0.1:${port}`);
});
