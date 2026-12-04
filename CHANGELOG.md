# Changelog

## Unreleased

### New

- **Creador AR** (`studio/`, `npm run studio`): a static web app to build an image tracking experience without code. It compiles the target images in the browser, rates their quality from the compiled data (detection points, their spread over the image, tracking points), places content on them (image, video, `.glb` model, text, link button), previews the result with a simulated or the real camera, and downloads a zip ready for any https hosting. `npm run build:studio` creates a self-contained copy in `dist-studio/`.
- Documentation in Spanish (`docs/`): quick start, Creador AR, target images, integration (A-Frame, three.js, bundlers, React, options / events / methods), publishing and troubleshooting, and a roadmap.
- End-to-end test of the Creador AR (`studio` page of `npm run test:e2e`), including a check of the downloaded package.

### Fixes

- The image target compiler paused while its tab was in the background: it waited for `requestAnimationFrame` between scales, which does not fire there. It yields with a timer now.
- An error while compiling (e.g. no WebGL) left the promise of `compileImageTargets()` pending forever. It rejects now. The progress callback is optional.
- Every compilation in the browser left a web worker behind.

## 1.3.0

Modernization of the project (previous version: 1.2.5, January 2024). The tracking algorithms are unchanged, and `.mind` files compiled with previous versions keep working.

### Breaking changes

- **three.js r160 or newer** is required for the three.js builds (the color space API of older versions was removed from three.js). `MindARThree` now sets `renderer.outputColorSpace` instead of `renderer.outputEncoding`.
- **Node.js 20.19+ / 22.12+** is required to build the project (Vite 8). Browsers need ES2022 support.
- `canvas` is no longer installed automatically. It is only needed by the node.js `OfflineCompiler`, and is now an optional peer dependency: `npm install canvas`.
- `window.MINDAR.IMAGE.tf` only exposes a few debugging functions of TensorFlow.js (`memory`, `env`, `engine`, `backend`, `getBackend`, `ready`) instead of the complete library. Exposing everything kept ~280 kB of unused code in the bundle.
- The renderer of `MindARThree` uses a pixel ratio of at most 2. Call `renderer.setPixelRatio(window.devicePixelRatio)` to restore the previous behaviour.
- `stop()` now hides the anchors and reports the targets as lost (`onTargetLost` / `targetLost`), so that found events fire again after the next `start()`. Previously the anchors stayed frozen on screen.
- `Controller.dispose()` (image tracking) terminates the worker and releases the gpu resources: the controller cannot be reused afterwards. `MindARThree.stop()` and the A-Frame `stop()` call it, and `start()` creates a new controller.

### Dependencies and build

- Vite 5 → 8 (Rolldown), with a single shared build configuration (`vite.config.shared.js`).
- TensorFlow.js 4.16 → 4.22, importing only `@tensorflow/tfjs-core` and the webgl / cpu backends instead of the complete `@tensorflow/tfjs` package.
- MediaPipe Tasks Vision 0.10.9 → 1.2.3. The version of the wasm runtime loaded at runtime is now tied to the installed package, and checked at build time.
- msgpack 2 → 3, mathjs 11 → 15, tinyqueue 2 → 3, ml-matrix 6.15. `npm audit` reports no vulnerabilities (previously 13).
- Examples updated to A-Frame 1.8.0 and its current renderer attributes. A-Frame 1.8 creates the systems of a scene after `DOMContentLoaded`, so the examples with their own buttons now read `sceneEl.systems["mindar-image-system"]` / `["mindar-face-system"]` when a button is used instead of when the page loads. Pages written for older A-Frame versions need the same change.
- `package.json` has an `exports` map: `mind-ar/image`, `mind-ar/image-three`, `mind-ar/face`, `mind-ar/face-three`, `mind-ar/offline-compiler`. The `mind-ar/dist/*` and `mind-ar/src/*` paths keep working. The broken CommonJS `index.js` of the ES module package was fixed.
- Face tracking no longer includes OpenCV (2 MB of javascript with an embedded wasm binary, compiled on every page load). It was only used for a few matrix operations of the face geometry estimator (4x4 inverse, 3x3 SVD, `solvePnP`, `Rodrigues`), which are plain javascript now. The results are the same: the differences measured against the OpenCV implementation are below 1e-12 (`npm run test:unit`). `src/libs/opencv.js`, `opencv-wasm.js` and `opencv-helper.js` were removed.
- Bundle sizes (minified): `mindar-image-aframe.prod.js` 1759 kB → 623 kB (gzip 302 kB → 160 kB); image tracking ES module chunk 2199 kB → 724 kB (gzip 373 kB → 172 kB); `mindar-face-aframe.prod.js` 2175 kB → 210 kB (gzip ~770 kB → 66 kB); face tracking ES module chunk 2253 kB → 255 kB (gzip ~770 kB → 68 kB).

### Performance

- The processing loops wait for a new camera frame (`requestVideoFrameCallback`, with a fallback) instead of running on every display refresh. On a 60-120 Hz screen with a 30 fps camera, the same frame was processed 2-4 times.
- Face tracking runs MediaPipe in `VIDEO` mode, which tracks the face between frames instead of running the face detector on every frame. The MediaPipe graph is reused across `stop()` / `start()`.
- Face tracking falls back to the MediaPipe CPU delegate when the GPU delegate cannot be created, or does not work (see Fixes).
- The face pose is computed directly from the fitted face geometry, instead of an iterative `solvePnP` on every frame that converged to the same pose.

### Fixes

- Face tracking showed the camera but never a face on devices where the MediaPipe GPU delegate returns invalid landmarks (huge or NaN coordinates) without reporting an error: every frame failed. Seen on the Adreno 830 (Snapdragon 8 Elite) in Chrome 158 for Android. The results are validated now: face tracking switches to the CPU delegate for the rest of the page, and replaces a MediaPipe graph that stopped with an error. See [KnownIssues.md](KnownIssues.md).
- Face tracking leaked ~20 OpenCV matrices (wasm memory) on every frame (OpenCV is no longer used).
- The face geometry estimator can no longer return a mirrored face pose (a reflection instead of a rotation) for degenerate landmarks, as in the MediaPipe implementation it is based on.
- Image tracking leaked 4 gpu tensors per detector instance (every `start()`, and every image scale during compilation), and the tensors and web worker of the controller were never released by `MindARThree.stop()`.
- Camera start on iOS: the video is muted / inline through properties (not only attributes) and `play()` is called explicitly.
- Orientation changes: the layout is updated on the `resize` event of the video, which fires after the window `resize` event when a phone is rotated.
- `stop()` followed by `start()` (and `switchCamera()`) could leave a stale processing loop running, did not fire `onTargetFound` again, and added a new window `resize` listener every time in A-Frame.
- `stop()` can be called more than once, and while `start()` is still loading: the camera is released, and the pending `start()` of `MindARThree` rejects.
- Errors while starting (camera denied, `.mind` file not found) are reported: `start()` rejects with the error in three.js, and A-Frame emits `arError` (`{error: 'VIDEO_FAIL'}` for the camera, `{error: 'START_FAIL'}` otherwise). A missing `.mind` file was silently ignored before.
- `blendshapes` were missing in the first face estimate.
- The compiler and the detector no longer depend on TensorFlow.js tensor methods (`a.sub(b)`), which bundlers can tree-shake away.

### New

- Face tracking: `wasmPath` and `modelPath` options (three.js, A-Frame and `Controller`) to self-host the MediaPipe runtime and model.
- `Controller.dispose()` for face tracking, `dispose()` on the image tracking `Tracker`, `Detector`, `CropDetector` and `InputLoader`.
- End-to-end tests with a simulated camera (`npm run test:e2e`), on Chromium, Firefox and WebKit.
- Unit tests of the face geometry estimator (`npm run test:unit`), against reference results of the previous OpenCV implementation.
