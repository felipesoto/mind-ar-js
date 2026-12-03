# Known issues

## The node.js compiler needs `canvas`

`OfflineCompiler` (compiling `.mind` files in node.js) uses the [canvas](https://www.npmjs.com/package/canvas) package, which is an optional peer dependency since v1.3.0:

`npm install canvas`

canvas 3 ships prebuilt binaries for the common platforms, downloaded by its install script. Package managers that block install scripts by default (npm 12+, pnpm 10+) need an explicit approval, otherwise loading it fails with `Cannot find module '../build/Release/canvas.node'`:

```
npm install-scripts approve canvas
npm rebuild canvas
```

Where no prebuilt binary is available, canvas is compiled from source and needs system libraries, e.g. on macOS: `brew install pkg-config cairo pango libpng jpeg giflib librsvg pixman`

Ref: https://github.com/Automattic/node-canvas/issues/2025

## Import MindAR in ESBuild

If you are using esbuild and running into require errors, you can try importing the classes directly

Example: 

`import {MindARThree} from 'mind-ar/src/image-target/three.js'`

You'll need to use the esbuild-plugin-inline-worker

Ref issue: https://github.com/hiukim/mind-ar-js/issues/360

## Face tracking loads files from public CDNs

The MediaPipe wasm runtime and the face landmarker model are downloaded from `cdn.jsdelivr.net` and `storage.googleapis.com` when face tracking starts. Use the `wasmPath` and `modelPath` options to serve them from your own domain (see the README).

## Face tracking download size

The face tracking bundles are ~0.2 MB (66 kB gzipped) since v1.3.0, which removed OpenCV (they were ~2.2 MB, 770 kB gzipped). Most of what remains is the javascript API of MediaPipe.

The largest downloads of face tracking are not part of the bundles: the MediaPipe wasm runtime (14.7 MB, 3.3 MB as compressed by the CDN) and the face landmarker model (3.8 MB) are fetched when face tracking starts, and cached by the browser.

## End-to-end tests on WebKit

The Linux build of WebKit used by the tests does not always deliver the frames of the simulated camera (a canvas capture stream), in particular for a capture that starts some time after a previous one was stopped. The test page then times out with a video that never became ready. The test runner retries a failed page once. This does not happen with a real camera.
