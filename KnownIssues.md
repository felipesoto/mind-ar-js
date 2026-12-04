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

## Face tracking on GPUs where the MediaPipe GPU delegate does not work

On some GPUs the MediaPipe GPU delegate reports no error, but returns invalid landmarks (huge or NaN coordinates). This was seen on the Adreno 830 (Snapdragon 8 Elite) in Chrome 158 for Android, with the same model giving correct results on the CPU.

MindAR validates the landmarks, and switches to the CPU delegate when they are invalid or when MediaPipe fails. It logs `MindAR: the mediapipe GPU delegate does not work on this device, switching to CPU` in the console. Nothing has to be configured, but on those devices:

- the first face takes 1-2 seconds longer to appear, the first time face tracking starts on a page (the model is loaded a second time);
- the model runs on the CPU: about 40 ms per frame on that phone, which still allows ~25 updates per second.

## Face tracking download size

The face tracking bundles are ~0.2 MB (66 kB gzipped) since v1.3.0, which removed OpenCV (they were ~2.2 MB, 770 kB gzipped). Most of what remains is the javascript API of MediaPipe.

The largest downloads of face tracking are not part of the bundles: the MediaPipe wasm runtime (14.7 MB, 3.3 MB as compressed by the CDN) and the face landmarker model (3.8 MB) are fetched when face tracking starts, and cached by the browser.

## Creador AR: the simulated camera on WebKit

The preview of the Creador AR (`studio/`) replaces the camera with a canvas capture of the target image. The Linux build of WebKit used by the end-to-end tests never delivers the frames of that capture (the video stays without dimensions). It is not known whether Safari on macOS / iOS is affected: it could not be tested.

When no frame arrives within 6 seconds, the preview says so and suggests the real camera, or Chrome / Firefox. Compiling, editing and downloading the package are not affected, and neither is the downloaded experience, which uses the real camera.

## End-to-end tests on WebKit

The Linux build of WebKit used by the tests does not always deliver the frames of the simulated camera (a canvas capture stream), in particular for a capture that starts some time after a previous one was stopped. The test page then times out with a video that never became ready. The test runner retries a failed page once. This does not happen with a real camera.
