import {build} from 'vite'
import * as fs from 'fs/promises';
// three.js is a peer dependency of the ES module builds: the application provides it
const isThree = (id) => (id === 'three' || id.startsWith('three/'));

const moduleEntries = {
  'mindar-image': './src/image-target/index.js',
  'mindar-image-three': './src/image-target/three.js',
  'mindar-face': './src/face-target/index.js',
  'mindar-face-three': './src/face-target/three.js',
};

const aframeEntries = {
  'mindar-image-aframe': './src/image-target/aframe.js',
  'mindar-face-aframe': './src/face-target/aframe.js',
};

// The mediapipe wasm runtime is loaded from CDN at runtime, by version. Fail the build if the
// version hardcoded in the source drifted from the installed package.
const checkMediapipeVersion = async () => {
  const installed = JSON.parse(await fs.readFile('./node_modules/@mediapipe/tasks-vision/package.json', 'utf-8')).version;
  const source = await fs.readFile('./src/face-target/face-mesh-helper.js', 'utf-8');
  const match = source.match(/MEDIAPIPE_VERSION\s*=\s*"([^"]+)"/);
  if (!match || match[1] !== installed) {
    throw new Error(`MEDIAPIPE_VERSION in src/face-target/face-mesh-helper.js (${match && match[1]}) does not match the installed @mediapipe/tasks-vision (${installed})`);
  }
}

// ES modules, for bundlers and <script type="module"> + importmap
export const createModuleConfig = ({mode, outDir, suffix = '', sourcemap = false, minify = true, plugins = []}) => ({
  mode,
  publicDir: false,
  base: './',
  plugins,
  build: {
    outDir,
    emptyOutDir: false,
    copyPublicDir: false,
    sourcemap,
    minify,
    target: 'es2022',
    lib: {
      entry: moduleEntries,
      formats: ['es'],
      fileName: (format, entryName) => `${entryName}${suffix}.js`,
    },
    rolldownOptions: {
      external: isThree,
    },
  },
});

// Classic scripts for A-Frame (<script src>): everything bundled in a single file, AFRAME is a global
const createAframeConfig = ({mode, outDir, suffix, sourcemap, minify, entryName}) => ({
  mode,
  publicDir: false,
  configFile: false,
  build: {
    outDir,
    emptyOutDir: false,
    copyPublicDir: false,
    sourcemap,
    minify,
    target: 'es2022',
    lib: {
      name: 'MINDAR',
      entry: {[entryName]: aframeEntries[entryName]},
      formats: ['iife'],
      fileName: () => `${entryName}${suffix}.js`,
    },
  },
});

export const buildAll = async ({mode, outDir, suffix = '', sourcemap = false, minify = true}) => {
  await checkMediapipeVersion();
  await fs.rm(outDir, {recursive: true, force: true});
  for (const entryName of Object.keys(aframeEntries)) {
    await build(createAframeConfig({mode, outDir, suffix, sourcemap, minify, entryName}));
  }
}
