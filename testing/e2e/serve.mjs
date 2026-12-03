// Minimal static file server for the repository root, used by the e2e tests.
//
// Can also be started on its own to open the test pages by hand (e.g. from a phone in the same network:
// the simulated camera does not need https):
//
//   node testing/e2e/serve.mjs [port]     ->  http://<ip>:<port>/testing/e2e/pages/image-three.html
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

const mimeTypes = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.wasm': 'application/wasm',
  '.gltf': 'model/gltf+json', '.glb': 'model/gltf-binary',
};

export const startServer = async ({root = process.env.REPO_ROOT || path.join(here, '..', '..'), port = 0, host = '127.0.0.1'} = {}) => {
  root = path.resolve(root);
  const server = http.createServer(async (req, res) => {
    try {
      const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const filePath = path.join(root, urlPath);
      if (!filePath.startsWith(root)) throw new Error('forbidden');
      const content = await fs.readFile(filePath);
      res.writeHead(200, {'Content-Type': mimeTypes[path.extname(filePath)] || 'application/octet-stream', 'Cache-Control': 'no-store'});
      res.end(content);
    } catch (e) {
      res.writeHead(404);
      res.end('not found');
    }
  });
  await new Promise((resolve) => server.listen(port, host, resolve));
  return {server, port: server.address().port};
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const {port} = await startServer({port: Number(process.argv[2] || 8080), host: '0.0.0.0'});
  console.log(`serving the repository on http://localhost:${port}/testing/e2e/pages/`);
}
