# MindAR

<img src="https://hiukim.github.io/mind-ar-js-doc/assets/images/multi-targets-demo-8b5fc868f6b0847a9818e8bf0ba2c1c3.gif" height="250"><img src="https://hiukim.github.io/mind-ar-js-doc/assets/images/interactive-demo-1ab348a381cbd808f4d52c8750524d11.gif" height="250"><img src="https://hiukim.github.io/mind-ar-js-doc/assets/images/face-tryon-demo-369c4ba701f1df2099ecf05c27f0c944.gif" height="250">


MindAR is a web augmented reality library. Highlighted features include:

:star: Support Image tracking and Face tracking. For Location or Fiducial-Markers Tracking, checkout [AR.js](https://github.com/AR-js-org/AR.js)

:star: Written in pure javascript, end-to-end from the underlying computer vision engine to frontend

:star: Utilize gpu (through webgl) and web worker for performance

:star: Developer friendly. Easy to setup. With AFRAME extension, you can create an app with only 10 lines of codes

# About this fork (v1.3.0)

This fork continues from MindAR v1.2.5 and brings the project up to date with current browsers, libraries and tooling:

- **Current dependencies**: Vite 8, three.js r187 (peer dependency, r160 or newer), A-Frame 1.8, MediaPipe Tasks Vision 1.2.3, TensorFlow.js 4.22 (core + webgl backend only). `npm audit` reports no vulnerabilities.
- **Smaller downloads**: the image tracking bundle is 65% smaller (`mindar-image-aframe.prod.js`: 1.76 MB → 0.62 MB, 160 kB gzipped), and the face tracking bundle 90% smaller (`mindar-face-aframe.prod.js`: 2.17 MB → 0.21 MB, 66 kB gzipped) because it no longer includes OpenCV.
- **Better performance on phones**: one processing pass per camera frame (`requestVideoFrameCallback`) instead of one per display refresh, MediaPipe in video mode, render resolution capped at 2x device pixel ratio.
- **Stability**: fixed memory leaks (gpu tensors, wasm memory allocated on every face tracking frame, web workers and MediaPipe graphs left behind by `stop()`), more reliable camera start on iOS, `stop()` / `start()` / `switchCamera()` can be called repeatedly.
- **Automated tests**: end-to-end tests of the production build with a simulated camera, on Chromium, Firefox and WebKit, and unit tests of the face geometry estimator.

See [CHANGELOG.md](CHANGELOG.md) for the complete list, including the (few) breaking changes.

The documentation of the original project still applies: https://hiukim.github.io/mind-ar-js-doc

## Creador AR: build an experience without code

`studio/` is a web app that turns a card or any printed image into an AR experience: drop the image, check how well a camera will recognize it, place content on it (image, video, 3D model, text, link button), try it with a simulated camera and download a folder ready for any https hosting. It is static and runs entirely in the browser: nothing is uploaded.

```
npm install
npm run build
npm run studio        # http://localhost:8090/studio/
```

`npm run build:studio` creates `dist-studio/`, a self-contained copy to host it online. The interface is in Spanish.

## Documentación en español

Guides for users and developers are in [`docs/`](docs/README.md):

- [Creador AR](docs/creador.md): the app above, step by step.
- [Imágenes objetivo](docs/imagenes-objetivo.md): how to choose a target image that tracks well.
- [Integración](docs/integracion.md): using the library from your own code (A-Frame, three.js, bundlers, React), with the options, events and methods of image and face tracking.
- [Publicar](docs/publicar.md): hosting, testing on a phone and troubleshooting.
- [Hoja de ruta](docs/hoja-de-ruta.md): proposed improvements.


# Fund Raising

MindAR is the only actively maintained web AR SDK which offer comparable features to commercial alternatives. This library is currently maintained by me as an individual developer. To raise fund for continuous development and to provide timely supports and responses to issues, here is a list of related projects/ services that you can support.

<table>
  <tbody>
    <tr>
      <td valign="top">
        <h2>Unity WebAR Foundation</h2>
        <p>
          <a href="https://assetstore.unity.com/packages/tools/integration/webar-foundation-250806">WebAR Foundation</a> is a unity package that allows Unity developer to build WebGL-platform AR applications. It acts as a Unity Plugin that wraps around popular Web SDK.
        </p>
        <p>
          If you are a Unity developer, check it out! <a href="https://github.com/hiukim/unity-webar-foundation" target="_blank">https://github.com/hiukim/unity-webar-foundation</a>
        </p>
        <p>
      </td>
      <td><img src="https://user-images.githubusercontent.com/459126/240146462-c7c2559d-cde9-43cd-846a-cf490ce99bb3.png" border="10"/></td>
    </tr>
    <tr>
      <td valign="top">
        <h2>Web AR Development Course</h2>
        <p>I'm offering a WebAR development course in Udemy. It's a very comprehensive guide to Web AR development, not limited to MindAR.</p>
        <p>Check it out if you are interested: <a target="_blank" href="https://www.udemy.com/course/introduction-to-web-ar-development/?referralCode=D2565F4CA6D767F30D61">https://www.udemy.com/course/introduction-to-web-ar-development/?referralCode=D2565F4CA6D767F30D61</a></p>
      </td>
      <td width="50%">
        <img src="https://user-images.githubusercontent.com/459126/141425015-f5fe2912-b26d-4366-8952-5866a072fb34.jpg"/>
      </td>
    </tr>
    <tr>
      <td valign="top">
        <h2>MindAR Studio</h2>
        <p>
          MindAR Studio allows you to build Face Tracking AR without coding. You can build AR effects through a drag-n-drop editor and export static webpages for self-host. Free to use!
        </p>
        <p>
          Check it out if you are interested! <a href="https://studio.mindar.org" target="_blank">https://studio.mindar.org</a>
        </p>
      </td>
      <td><img src="https://www.mindar.org/content/images/2022/07/screenshot.png" border="10"/></td>
    </tr>    
    <tr>
      <td valign="top">
        <h2>Pictarize</h2>
        <p>
          Pictarize is a hosted platform for creating and publishing Image Tracking AR applications. Free to use!
        </p>
        <p>
          Check it out if you are interested! <a href="https://pictarize.com" target="_blank">https://pictarize.com</a>
        </p>
      </td>
      <td><img src="https://hiukim.github.io/mind-ar-js-doc/assets/images/pictarize-studio-98ea8d35d963ebcd7d31ca7695c3f984.png" border="10"/></td>
    </tr>
  </tbody>
</table>

# Documentation

Official Documentation: https://hiukim.github.io/mind-ar-js-doc

# Demo - Try it yourself

<table>
  <tbody>
    <tr>
      <td valign="top" width="50%">
        <h2>Image Tracking - Basic Example</h2>
        <p>Demo video: https://youtu.be/hgVB9HpQpqY </p>
        <p>Try it yourself: https://hiukim.github.io/mind-ar-js-doc/examples/basic/</p>
      </td>
      <td>
        <img src="https://hiukim.github.io/mind-ar-js-doc/assets/images/basic-demo-fde07aa7567bf213e61b37dbaa192fec.gif" width="300px">
      </td>
    </tr>
    <tr>
      <td valign="top">
        <h2>Image Tracking - Multiple Targets Example</h2>
        <p>Try it yourself: https://hiukim.github.io/mind-ar-js-doc/examples/multi-tracks</p>
      </td>
      <td>
        <img src="https://hiukim.github.io/mind-ar-js-doc/assets/images/multi-targets-demo-8b5fc868f6b0847a9818e8bf0ba2c1c3.gif" width="300px">
      </td>
    </tr>
    <tr>
      <td valign="top">
        <h2>Image Tracking - Interactive Example</h2>
        <p>Demo video: https://youtu.be/gm57gL1NGoQ</p>
        <p>Try it yourself: https://hiukim.github.io/mind-ar-js-doc/examples/interative</p>
      </td>
      <td>
        <img src="https://hiukim.github.io/mind-ar-js-doc/assets/images/interactive-demo-1ab348a381cbd808f4d52c8750524d11.gif" width="300px"/>
      </td>
    </tr>
    <tr>
      <td valign="top">
        <h2>Face Tracking - Virtual Try-On Example</h2>
        <p>Try it yourself: https://hiukim.github.io/mind-ar-js-doc/face-tracking-examples/tryon</p>
      </td>
      <td>
        <img src="https://hiukim.github.io/mind-ar-js-doc/assets/images/face-tryon-demo-369c4ba701f1df2099ecf05c27f0c944.gif"  width="300px"/>
      </td>
    </tr>
    <tr>
      <td valign="top">
        <h2>Face Tracking - Face Mesh Effect</h2>
        <p>Try it yourself: https://hiukim.github.io/mind-ar-js-doc/more-examples/threejs-face-facemesh</p>
      </td>
      <td>
        <img src="https://hiukim.github.io/mind-ar-js-doc/assets/images/face-mesh-demo-8f5bd8d1bcbffbdb76896b58171ecc8a.gif"  width="300px"/>
      </td>
    </tr>
  </tbody>
</table>

### More examples

More examples can be found here: https://hiukim.github.io/mind-ar-js-doc/examples/summary


# Quick Start
Learn how to build the Basic example above in 5 minutes with a plain text editor! 

Quick Start Guide: https://hiukim.github.io/mind-ar-js-doc/quick-start/overview

Build the library first (`npm install` and `npm run build`, see the Development Guide below), and host the `dist` folder together with your page.

#### Requirements

- The page must be served over **https** (or from `localhost`): browsers only give camera access to secure contexts.
- A browser with WebGL and ES2022 support: Safari / iOS 16.4+, Chrome / Edge 111+, Firefox 114+ (browsers released since early 2023).

#### A-Frame

To give you a quick idea, this is the complete source code for the Basic example. It's static HTML page, you can host it anywhere.

```html
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <script src="https://aframe.io/releases/1.8.0/aframe.min.js"></script>
    <script src="./dist/mindar-image-aframe.prod.js"></script>
  </head>
  <body>
    <a-scene mindar-image="imageTargetSrc: ./examples/image-tracking/assets/card-example/card.mind;" vr-mode-ui="enabled: false" device-orientation-permission-ui="enabled: false">
      <a-assets>
        <img id="card" src="./examples/image-tracking/assets/card-example/card.png" />
        <a-asset-item id="avatarModel" src="./examples/image-tracking/assets/card-example/softmind/scene.gltf"></a-asset-item>
      </a-assets>

      <a-camera position="0 0 0" look-controls="enabled: false"></a-camera>
      <a-entity mindar-image-target="targetIndex: 0">
        <a-plane src="#card" position="0 0 0" height="0.552" width="1" rotation="0 0 0"></a-plane>
        <a-gltf-model rotation="0 0 0 " position="0 0 0.1" scale="0.005 0.005 0.005" src="#avatarModel" animation="property: position; to: 0 0.1 0.1; dur: 1000; easing: easeInOutQuad; loop: true; dir: alternate">
      </a-entity>
    </a-scene>
  </body>
</html>
```

For face tracking, use `./dist/mindar-face-aframe.prod.js` and the `mindar-face` components in the same way.

#### three.js

The three.js builds are ES modules, and three.js itself is a peer dependency (r160 or newer) that your application provides. Without a bundler, use an import map:

```html
<script type="importmap">
  {
    "imports": {
      "three": "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js",
      "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/"
    }
  }
</script>
<script type="module">
  import * as THREE from 'three';
  import {MindARThree} from './dist/mindar-image-three.prod.js';

  const mindarThree = new MindARThree({
    container: document.querySelector('#container'),
    imageTargetSrc: './examples/image-tracking/assets/card-example/card.mind',
  });
  const {renderer, scene, camera} = mindarThree;

  const anchor = mindarThree.addAnchor(0);
  anchor.group.add(new THREE.Mesh(
    new THREE.PlaneGeometry(1, 0.55),
    new THREE.MeshBasicMaterial({color: 0x00ffff, transparent: true, opacity: 0.5})
  ));

  await mindarThree.start();
  renderer.setAnimationLoop(() => renderer.render(scene, camera));
</script>
```

With a bundler (Vite, webpack, ...), install the package and import it by name. This fork is not published to npm: create a tarball with `npm run build` and `npm pack`, then `npm install ./mind-ar-1.3.0.tgz three` in your project.

```js
import {MindARThree} from 'mind-ar/image-three';   // image tracking
import {MindARThree} from 'mind-ar/face-three';    // face tracking
import {Controller, Compiler} from 'mind-ar/image'; // image tracking core, without three.js
import {Controller} from 'mind-ar/face';            // face tracking core, without three.js
```

The previous import paths (`mind-ar/dist/mindar-image-three.prod.js`, `mind-ar/src/...`) keep working.

#### Performance on phones

- The renderer pixel ratio is capped at 2 (many phones have 3x screens or more, which is very expensive to render for little visual gain). Call `mindarThree.renderer.setPixelRatio(...)` after creating `MindARThree` to change it.
- Always call `stop()` when leaving the AR view of a single page application: it stops the camera and releases the resources of the tracker (gpu memory, web worker, video element).
- Face tracking runs the MediaPipe model on the GPU, and switches to the CPU by itself on devices where the GPU version is not available or returns invalid results (see [KnownIssues.md](KnownIssues.md)).
- Image targets with rich detail and contrast are found faster and tracked more reliably. Test your targets with the compiler tool below.

#### Self-hosting the face tracking model

Face tracking downloads the MediaPipe runtime (wasm) and model from public CDNs by default (`cdn.jsdelivr.net` and `storage.googleapis.com`). To serve them from your own domain, copy `node_modules/@mediapipe/tasks-vision/wasm` and the [face_landmarker.task](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task) model to your server, and pass their locations:

```js
new MindARThree({container, wasmPath: '/mediapipe/wasm', modelPath: '/mediapipe/face_landmarker.task'});
```

```html
<a-scene mindar-face="wasmPath: /mediapipe/wasm; modelPath: /mediapipe/face_landmarker.task" ...>
```

The wasm files must come from the same `@mediapipe/tasks-vision` version the library was built with (1.2.3).

# Target Images Compiler
The Creador AR of this repository (`npm run studio`, see above) compiles target images, rates their quality and exports the `.mind` file, alone or inside a complete experience.

The original project also hosts an online compiler. If you don't know what it is, go through the Quick Start guide 

https://hiukim.github.io/mind-ar-js-doc/tools/compile

<img src="https://hiukim.github.io/mind-ar-js-doc/assets/images/step2-9f3c4dcb8a2e60766d86f950d06929ea.png" width="300"/>

# Roadmaps
1. Supports more augmented reality features, like Hand Tracking, Body Tracking and Plane Tracking

2. Research on different state-of-the-arts algorithms to improve tracking accuracy and performance

3. More educational references.

# Contributions
I personally don't come from a strong computer vision background, and I'm having a hard time improving the tracking accuracy. I could really use some help from computer vision expert. Please reach out and discuss.

Also welcome javascript experts to help with the non-engine part, like improving the APIs and so.

If you are graphics designer or 3D artists and can contribute to the visual. Even if you just use MindAR to develop some cool applications, please show us!

Whatever you can think of. It's an opensource web AR framework for everyone!

# Development Guide

#### Directories explained

1. `/src` folder contains majority of the source code
2. `/examples` folder contains examples to test out during development
3. `/testing/e2e` folder contains the automated end-to-end tests, and `/testing/unit` the unit tests
4. `/studio` folder contains the Creador AR (static app, loads the build from `/dist`), and `/scripts` its local server and deploy script
5. `/docs` folder contains the documentation (in Spanish)

#### Setup

Node.js 20.19+ or 22.12+ is required (for Vite 8).

```
npm install
```

#### To create a production build

run `> npm run build`. the build will be generated in `dist` folder:

| file | format | usage |
| --- | --- | --- |
| `mindar-image-aframe.prod.js`, `mindar-face-aframe.prod.js` | classic script, everything bundled | `<script src>` after A-Frame |
| `mindar-image-three.prod.js`, `mindar-face-three.prod.js` | ES module, three.js external | three.js applications |
| `mindar-image.prod.js`, `mindar-face.prod.js` | ES module | core only (controller, compiler), bring your own renderer |

#### For development

run `> npm run dev`. This starts the Vite development server on **https** (camera access requires a secure context) with a self-signed certificate, also reachable from other devices in your network. Open the printed url (e.g. `https://localhost:5173`), accept the certificate warning, and pick an example. The examples load the code directly from `src`, and reload when you change it.

To test on a phone, connect it to the same network and open the `Network` url printed by the server (e.g. `https://192.168.1.10:5173`).

`> npm run build-dev` creates an unminified build with source maps in `dist-dev`. `> npm run watch` does the same and rebuilds the ES module builds on every change (the A-Frame builds are only built once, when the command starts).

The examples need a webcam. To work without one, see the simulated camera of the end-to-end tests below.

#### Tests

`> npm run test:unit` runs the unit tests in node.js: they check the face geometry estimator (face matrix, face scale, metric landmarks) against reference results for several sets of face landmarks.

For the end-to-end tests, run `> npm run build` and then `> npm run test:e2e`. Docker is required.

The tests open the production build in real browsers (Playwright, inside a container), replace the camera with a video stream of a target image or a face, and check the complete pipeline: target compilation, detection, tracking, anchors, `stop()` / `start()` cycles and gpu memory leaks. The `studio` page drives the Creador AR like a user (sample target, content, simulated preview) and validates the downloaded package.

By default the tests run on Chromium and Firefox. Other options are set through environment variables:

```
BROWSERS=chromium,firefox,webkit npm run test:e2e      # bash
$env:BROWSERS="chromium,firefox,webkit"; npm run test:e2e   # powershell
```

`PAGES` selects the test pages (e.g. `image-three,face-aframe`), `VERBOSE=1` prints the browser console.

WebKit (the engine of Safari) is supported, but its Linux build does not always deliver the frames of the simulated camera. A failed page is retried once; if a WebKit page still fails with a video that never became ready, run it again. This only affects the simulated camera, and is no replacement for a test on a real iPhone.

The same test pages can be opened by hand, also on a phone and without https, since they don't use the real camera:

```
node testing/e2e/serve.mjs 8080
```

and open `http://<your ip>:8080/testing/e2e/pages/image-three.html` (or `image-aframe`, `face-three`, `face-aframe`, `image-compiler`, `studio`).

#### Compiling targets in node.js

Image targets can be compiled without a browser with `OfflineCompiler` (see `examples/nodejs/createImageTargetLibrary.js`). This needs the optional [canvas](https://www.npmjs.com/package/canvas) package: `npm install canvas`.


#### webgl backend
This library utilize tensorflowjs (https://github.com/tensorflow/tfjs) for webgl backend. Yes, tensorflow is a machine learning library, but we didn't use it for machine learning! :) Tensorflowjs has a very solid webgl engine which allows us to write general purpose GPU application (in this case, our AR application). 

The core detection and tracking algorithm is written with custom operations in tensorflowjs. They are like shaders program. It might looks intimidating at first, but it's actually not that difficult to understand.

# Credits
The computer vision idea is borrowed from artoolkit (i.e. https://github.com/artoolkitx/artoolkit5). Unfortunately, the library doesn't seems to be maintained anymore.

Face Tracking is based on mediapipe face mesh model (i.e. https://google.github.io/mediapipe/solutions/face_mesh.html)

