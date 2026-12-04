// Builds a self-contained copy of the Creador AR in dist-studio/, ready for any static hosting
// (GitHub Pages, Netlify, Cloudflare Pages, ...):
//
//   dist-studio/index.html      redirects to studio/
//   dist-studio/studio/         the app
//   dist-studio/dist/           the MindAR bundles the app needs (image tracking only)
//
// Run `npm run build` first (or `npm run build:studio`, which does both).
import fs from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const out = path.join(root, 'dist-studio');

const entries = ['mindar-image.prod.js', 'mindar-image-aframe.prod.js'];
if (!entries.every((name) => existsSync(path.join(dist, name)))) {
  console.error('No se encontró el build de MindAR en dist/. Ejecuta primero:  npm run build');
  process.exit(1);
}

// the ES module entry imports hashed chunks: follow its imports to copy only what it needs
const collect = async (name, seen = new Set()) => {
  if (seen.has(name)) return seen;
  seen.add(name);
  const source = await fs.readFile(path.join(dist, name), 'utf-8');
  const pattern = /(?:from|import)\s*["']\.\/([\w.-]+\.js)["']/g;
  for (const match of source.matchAll(pattern)) {
    await collect(match[1], seen);
  }
  return seen;
};

const bundles = new Set(['mindar-image-aframe.prod.js', ...await collect('mindar-image.prod.js')]);

await fs.rm(out, {recursive: true, force: true});
await fs.mkdir(path.join(out, 'dist'), {recursive: true});
await fs.cp(path.join(root, 'studio'), path.join(out, 'studio'), {recursive: true});
for (const name of bundles) {
  await fs.copyFile(path.join(dist, name), path.join(out, 'dist', name));
}
await fs.writeFile(path.join(out, 'index.html'), `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta http-equiv="refresh" content="0; url=studio/">
  <title>Creador AR</title>
</head>
<body><a href="studio/">Creador AR</a></body>
</html>
`);

console.log(`dist-studio/ listo (${bundles.size} bundles de MindAR). Sube esa carpeta a tu hosting.`);
