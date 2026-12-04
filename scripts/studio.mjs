// Serves the Creador AR (studio/) on localhost, where the browser allows the camera without https.
//
//   npm run studio            ->  http://localhost:8090/studio/
//   node scripts/studio.mjs 3000
//
// It is a plain static server for the repository root: the studio is static files, and loads the
// production build of MindAR from dist/ (npm run build).
import http from 'node:http';
import fs from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.argv[2] || process.env.PORT || 8090);

const mimeTypes = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.gltf': 'model/gltf+json', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.mind': 'application/octet-stream',
};

if (!existsSync(path.join(root, 'dist', 'mindar-image.prod.js'))) {
  console.error('No se encontró dist/mindar-image.prod.js. Ejecuta primero:  npm run build');
  process.exit(1);
}

const server = http.createServer(async (req, res) => {
  try {
    let urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (urlPath === '/') {
      res.writeHead(302, {Location: '/studio/'});
      res.end();
      return;
    }
    let filePath = path.join(root, urlPath);
    if (filePath !== root && !filePath.startsWith(root + path.sep)) throw new Error('forbidden');
    if (urlPath.endsWith('/')) filePath = path.join(filePath, 'index.html');
    const content = await fs.readFile(filePath);
    res.writeHead(200, {
      'Content-Type': mimeTypes[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(content);
  } catch (e) {
    res.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'});
    res.end('no encontrado');
  }
});

// localhost only: this is a development server, not meant to be reachable from the network
server.listen(port, '127.0.0.1', () => {
  console.log(`Creador AR: http://localhost:${port}/studio/`);
});
