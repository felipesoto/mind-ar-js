# Integrar MindAR en tu proyecto

Para quien quiere escribir el código de la experiencia. Si prefieres no programar, usa el [Creador AR](creador.md).

- [Obtener la biblioteca](#obtener-la-biblioteca)
- [Seguimiento de imágenes con A-Frame](#seguimiento-de-imágenes-con-a-frame)
- [Seguimiento de imágenes con three.js](#seguimiento-de-imágenes-con-threejs)
- [Seguimiento de rostro](#seguimiento-de-rostro)
- [Con un bundler o un framework](#con-un-bundler-o-un-framework)
- [Compilar imágenes desde código](#compilar-imágenes-desde-código)
- [Recetas](#recetas)

## Obtener la biblioteca

Esta versión (1.3.0) no está publicada en npm ni en un CDN: se genera desde el repositorio.

```
npm install
npm run build
```

Los archivos quedan en `dist/`:

| Archivo | Formato | Para |
| --- | --- | --- |
| `mindar-image-aframe.prod.js` | Script clásico, un solo archivo | Imágenes con A-Frame |
| `mindar-face-aframe.prod.js` | Script clásico, un solo archivo | Rostro con A-Frame |
| `mindar-image-three.prod.js` | Módulo ES | Imágenes con three.js |
| `mindar-face-three.prod.js` | Módulo ES | Rostro con three.js |
| `mindar-image.prod.js`, `mindar-face.prod.js` | Módulo ES | Solo el motor (controlador y compilador), con tu propio renderizador |

Los scripts de A-Frame son independientes: copia ese único archivo junto a tu página. Los módulos ES importan otros archivos de `dist/` (los de nombre con código, como `controller-XXXX.js`): copia la carpeta `dist/` completa.

Atajo: cada paquete que descarga el [Creador AR](creador.md) ya trae `lib/mindar-image-aframe.prod.js`.

También necesitas un archivo `.mind` con tus imágenes. Se genera en el paso 4 del Creador AR (**Descargar solo targets.mind**) o [desde código](#compilar-imágenes-desde-código).

**Requisito de siempre:** la página debe abrirse con https o desde `localhost`. Sin eso el navegador no entrega la cámara.

## Seguimiento de imágenes con A-Frame

La forma más corta. Una página completa:

```html
<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <script src="https://aframe.io/releases/1.8.0/aframe.min.js"></script>
  <script src="./mindar-image-aframe.prod.js"></script>
  <style>
    body { margin: 0; }
    .ar { position: absolute; inset: 0; overflow: hidden; }
  </style>
</head>
<body>
  <div class="ar">
    <a-scene mindar-image="imageTargetSrc: ./targets.mind" embedded
             vr-mode-ui="enabled: false" device-orientation-permission-ui="enabled: false">
      <a-assets>
        <img id="foto" src="./foto.png">
        <a-asset-item id="modelo" src="./modelo.glb"></a-asset-item>
      </a-assets>

      <a-camera position="0 0 0" look-controls="enabled: false"></a-camera>

      <a-entity mindar-image-target="targetIndex: 0">
        <a-image src="#foto" width="1" height="0.55"></a-image>
        <a-gltf-model src="#modelo" position="0 0 0.1" scale="0.2 0.2 0.2" rotation="90 0 0"></a-gltf-model>
      </a-entity>
    </a-scene>
  </div>
</body>
</html>
```

Lo que está dentro de `mindar-image-target` se mueve con la imagen. `1` unidad es el ancho de la imagen; el centro es `0 0 0`; `z` positivo sale de la superficie hacia la cámara. Un modelo modelado "de pie" necesita `rotation="90 0 0"` para quedar parado sobre la imagen.

### Opciones de `mindar-image`

| Opción | Por defecto | Qué hace |
| --- | --- | --- |
| `imageTargetSrc` | — | Ruta al archivo `.mind` |
| `maxTrack` | `1` | Cuántas imágenes se siguen al mismo tiempo |
| `autoStart` | `true` | Enciende la cámara al cargar. Con `false`, la enciendes tú con `start()` |
| `uiLoading`, `uiScanning`, `uiError` | `yes` | Pantallas incluidas de carga, escaneo y error. `no` las quita; un selector CSS (`#mi-pantalla`) usa un elemento tuyo |
| `filterMinCF` | `0.001` | Suavizado del movimiento. Más bajo: más estable, pero con más retraso |
| `filterBeta` | `1000` | Reacción a movimientos rápidos. Más alto: menos retraso, más temblor |
| `warmupTolerance` | `5` | Cuadros seguidos que debe verse la imagen antes de mostrar el contenido |
| `missTolerance` | `5` | Cuadros seguidos sin verla antes de ocultarlo |
| `showStats` | `false` | Muestra un contador de cuadros (requiere cargar `stats.js`) |

### Eventos

```js
const scene = document.querySelector('a-scene');
const target = document.querySelector('[mindar-image-target]');

scene.addEventListener('arReady', () => { /* cámara encendida, buscando la imagen */ });
scene.addEventListener('arError', (event) => { /* event.detail.error: 'VIDEO_FAIL' (cámara) o 'START_FAIL' */ });

target.addEventListener('targetFound', () => { /* la imagen apareció */ });
target.addEventListener('targetLost', () => { /* se perdió */ });
target.addEventListener('targetUpdate', () => { /* en cada cuadro procesado */ });
```

### Controlarlo desde JavaScript

```js
// Pídelo al usarlo, no al cargar la página: A-Frame crea los sistemas después de DOMContentLoaded.
const ar = () => document.querySelector('a-scene').systems['mindar-image-system'];

ar().start();        // enciende la cámara y comienza
ar().stop();         // apaga la cámara y libera recursos
ar().pause(true);    // pausa el seguimiento; con true la cámara sigue visible
ar().unpause();
ar().switchTarget(1); // busca solo la imagen 1; con -1 vuelve a buscar todas
```

## Seguimiento de imágenes con three.js

Para quien ya trabaja con three.js. La biblioteca es un módulo ES y three.js lo aportas tú (r160 o superior).

```html
<div id="container" style="width: 100vw; height: 100vh; position: relative; overflow: hidden"></div>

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

  const mindar = new MindARThree({
    container: document.querySelector('#container'),
    imageTargetSrc: './targets.mind',
  });
  const {renderer, scene, camera} = mindar;

  const anchor = mindar.addAnchor(0); // imagen 0 del .mind
  anchor.group.add(new THREE.Mesh(
    new THREE.PlaneGeometry(1, 0.55),
    new THREE.MeshBasicMaterial({color: 0xd4006e, transparent: true, opacity: 0.6})
  ));
  anchor.onTargetFound = () => console.log('encontrada');
  anchor.onTargetLost = () => console.log('perdida');

  try {
    await mindar.start();
    renderer.setAnimationLoop(() => renderer.render(scene, camera));
  } catch (error) {
    // cámara denegada, página sin https o .mind no encontrado
    console.error(error);
  }
</script>
```

### `new MindARThree(opciones)`

| Opción | Por defecto | Qué hace |
| --- | --- | --- |
| `container` | — | Elemento que contendrá el video y la escena. Debe tener tamaño y `position: relative` |
| `imageTargetSrc` | — | Ruta al `.mind` |
| `maxTrack`, `filterMinCF`, `filterBeta`, `warmupTolerance`, `missTolerance` | — | Igual que en A-Frame |
| `uiLoading`, `uiScanning`, `uiError` | `"yes"` | Igual que en A-Frame |
| `userDeviceId`, `environmentDeviceId` | — | Fuerza una cámara específica (frontal / trasera) por su `deviceId` |

| Miembro | Descripción |
| --- | --- |
| `renderer`, `scene`, `camera` | Objetos de three.js ya configurados |
| `cssRenderer`, `cssScene` | Para anclar elementos HTML con `addCSSAnchor()` |
| `addAnchor(targetIndex)` | Devuelve `{group, onTargetFound, onTargetLost, onTargetUpdate, visible}`. Agrega tus objetos a `group` |
| `addCSSAnchor(targetIndex)` | Igual, para objetos `CSS3DObject` |
| `start()` | Promesa. Se rechaza si no hay cámara o no carga el `.mind` |
| `stop()` | Apaga la cámara y libera gpu, worker y video. Llámalo siempre al salir de la vista AR |
| `switchCamera()` | Alterna entre cámara frontal y trasera |

El renderizador limita la densidad de píxeles a 2 para cuidar el rendimiento en teléfonos. Para cambiarlo: `mindar.renderer.setPixelRatio(...)`.

## Seguimiento de rostro

Sigue 468 puntos del rostro con el modelo de MediaPipe. Sirve para probar lentes, sombreros, maquillaje o máscaras. No necesita archivo `.mind`.

### Con A-Frame

```html
<script src="https://aframe.io/releases/1.8.0/aframe.min.js"></script>
<script src="./mindar-face-aframe.prod.js"></script>

<div class="ar">
  <a-scene mindar-face embedded vr-mode-ui="enabled: false" device-orientation-permission-ui="enabled: false">
    <a-assets>
      <a-asset-item id="lentes" src="./lentes.glb"></a-asset-item>
    </a-assets>
    <a-camera active="false" position="0 0 0" look-controls="enabled: false"></a-camera>

    <!-- 168: entre los ojos -->
    <a-entity mindar-face-target="anchorIndex: 168">
      <a-gltf-model src="#lentes" scale="0.01 0.01 0.01"></a-gltf-model>
    </a-entity>
  </a-scene>
</div>
```

Puntos de anclaje habituales (`anchorIndex`): `168` entre los ojos, `1` punta de la nariz, `10` parte alta de la frente, `152` mentón, `127` y `356` junto a las orejas. El mapa completo, y la plantilla para dibujar texturas de rostro, está en [`canonical_face_model_uv_visualization.png`](../examples/face-tracking/assets/canonical_face_model_uv_visualization.png).

| Opción de `mindar-face` | Por defecto | Qué hace |
| --- | --- | --- |
| `autoStart` | `true` | Enciende la cámara al cargar |
| `faceOccluder` | `true` | Agrega una cabeza invisible que tapa lo que queda detrás (las patillas de unos lentes, por ejemplo) |
| `disableFaceMirror` | `false` | Por defecto la cámara frontal se muestra como espejo |
| `filterMinCF`, `filterBeta` | — | Suavizado, como en imágenes |
| `uiLoading`, `uiScanning`, `uiError` | `yes` | Pantallas incluidas |
| `wasmPath`, `modelPath` | CDN públicos | Para servir el motor y el modelo de MediaPipe desde tu dominio |

Eventos en la escena: `arReady`, `arError`, `targetFound`, `targetLost`. Sistema: `scene.systems['mindar-face-system']` con `start()`, `stop()` y `switchCamera()`.

### Con three.js

```js
import * as THREE from 'three';
import {MindARThree} from './dist/mindar-face-three.prod.js';

const mindar = new MindARThree({container: document.querySelector('#container')});
const {renderer, scene, camera} = mindar;

const anchor = mindar.addAnchor(1); // punta de la nariz
anchor.group.add(new THREE.Mesh(new THREE.SphereGeometry(0.1), new THREE.MeshBasicMaterial({color: 0xd4006e})));

// una malla que cubre el rostro, para maquillaje o máscaras (su material necesita una luz)
scene.add(new THREE.HemisphereLight(0xffffff, 0xbbbbff, 1));
const faceMesh = mindar.addFaceMesh();
faceMesh.material.map = new THREE.TextureLoader().load('./mascara.png');
faceMesh.material.transparent = true;
faceMesh.material.needsUpdate = true;
scene.add(faceMesh);

await mindar.start();
renderer.setAnimationLoop(() => {
  const estimate = mindar.getLatestEstimate(); // null si no hay rostro
  // estimate.blendshapes: expresiones (boca abierta, parpadeo, sonrisa...) con valores de 0 a 1
  renderer.render(scene, camera);
});
```

### Servir MediaPipe desde tu dominio

El seguimiento de rostro descarga el motor (wasm, ~3 MB comprimido) y el modelo (3,8 MB) desde `cdn.jsdelivr.net` y `storage.googleapis.com`. Para no depender de ellos, copia `node_modules/@mediapipe/tasks-vision/wasm` y el modelo [`face_landmarker.task`](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task) a tu servidor:

```js
new MindARThree({container, wasmPath: '/mediapipe/wasm', modelPath: '/mediapipe/face_landmarker.task'});
```

Los archivos wasm deben ser de la misma versión de `@mediapipe/tasks-vision` con que se generó la biblioteca (1.2.3).

## Con un bundler o un framework

Genera un paquete instalable desde el repositorio:

```
npm run build
npm pack
```

Y en tu proyecto:

```
npm install ../mind-ar-js/mind-ar-1.3.0.tgz three
```

```js
import {MindARThree} from 'mind-ar/image-three';    // imágenes + three.js
import {MindARThree} from 'mind-ar/face-three';     // rostro + three.js
import {Controller, Compiler} from 'mind-ar/image'; // solo el motor de imágenes
import {Controller} from 'mind-ar/face';            // solo el motor de rostro
```

Pon el `.mind` y tus modelos en la carpeta de archivos estáticos (`public/` en Vite y Next.js).

### React

```jsx
import {useEffect, useRef} from 'react';
import * as THREE from 'three';
import {MindARThree} from 'mind-ar/image-three';

export function VistaAR() {
  const container = useRef(null);

  useEffect(() => {
    const mindar = new MindARThree({container: container.current, imageTargetSrc: '/targets.mind'});
    const {renderer, scene, camera} = mindar;
    const anchor = mindar.addAnchor(0);
    anchor.group.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 0.55), new THREE.MeshBasicMaterial({color: 0xd4006e})));

    mindar.start()
      .then(() => renderer.setAnimationLoop(() => renderer.render(scene, camera)))
      .catch((error) => console.error(error)); // también se rechaza si el componente se desmonta mientras carga

    return () => {
      renderer.setAnimationLoop(null);
      mindar.stop(); // apaga la cámara al salir de la vista
    };
  }, []);

  return <div ref={container} style={{width: '100%', height: '100dvh', position: 'relative', overflow: 'hidden'}} />;
}
```

En Next.js, MindAR solo puede ejecutarse en el navegador: marca el componente con `'use client'` y cárgalo con `dynamic(() => import('./VistaAR'), {ssr: false})`.

Con esbuild hay una limitación conocida: mira [KnownIssues.md](../KnownIssues.md).

## Compilar imágenes desde código

### En el navegador

```js
import {Compiler} from './dist/mindar-image.prod.js';

const image = new Image();
image.src = './tarjeta.png';
await image.decode();

const compiler = new Compiler();
await compiler.compileImageTargets([image], (percent) => console.log(`${percent.toFixed(0)} %`));
const buffer = compiler.exportData(); // Uint8Array: el contenido del archivo .mind

// usarlo sin guardarlo en un archivo: una url temporal
const url = URL.createObjectURL(new Blob([buffer]));
new MindARThree({container, imageTargetSrc: url});
```

`compileImageTargets` acepta varias imágenes (elementos `<img>` o `<canvas>`); el orden define el `targetIndex`. Compilar toma de 1 a 5 segundos por imagen en un computador.

### En Node.js

Para generar `.mind` en un servidor o en un script de construcción. Requiere el paquete opcional `canvas` (`npm install canvas`):

```js
import {OfflineCompiler} from 'mind-ar/offline-compiler';
import {loadImage} from 'canvas';
import {writeFile} from 'node:fs/promises';

const images = await Promise.all(['tarjeta.png', 'afiche.jpg'].map((path) => loadImage(path)));
const compiler = new OfflineCompiler();
await compiler.compileImageTargets(images, console.log);
await writeFile('targets.mind', compiler.exportData());
```

## Recetas

### Video que se reproduce al encontrar la imagen

```html
<a-assets>
  <video id="clip" src="./clip.mp4" loop playsinline webkit-playsinline preload="auto"></video>
</a-assets>
...
<a-entity id="tarjeta" mindar-image-target="targetIndex: 0">
  <a-video src="#clip" width="1" height="0.5625"></a-video>
</a-entity>

<script>
  const clip = document.querySelector('#clip');
  const tarjeta = document.querySelector('#tarjeta');
  tarjeta.addEventListener('targetFound', () => clip.play());
  tarjeta.addEventListener('targetLost', () => clip.pause());
</script>
```

Para que el video suene, el navegador exige un toque previo del usuario. Usa `autoStart: false` y un botón "Comenzar" que llame a `clip.play()`, luego a `clip.pause()` y finalmente a `start()`. El paquete del Creador AR ya lo hace así: su `lib/experiencia.js` sirve de referencia.

### Botón que abre un enlace

```html
<a-camera position="0 0 0" look-controls="enabled: false"
          cursor="fuse: false; rayOrigin: mouse" raycaster="objects: .clickable; near: 10; far: 100000"></a-camera>

<a-entity mindar-image-target="targetIndex: 0">
  <a-plane class="clickable" id="boton" color="#d4006e" width="0.5" height="0.15" position="0 -0.45 0"></a-plane>
</a-entity>

<script>
  document.querySelector('#boton').addEventListener('click', () => window.open('https://ejemplo.cl', '_blank'));
</script>
```

### Varias imágenes, cada una con su contenido

```html
<a-scene mindar-image="imageTargetSrc: ./targets.mind; maxTrack: 2" ...>
  <a-entity mindar-image-target="targetIndex: 0"> ... </a-entity>
  <a-entity mindar-image-target="targetIndex: 1"> ... </a-entity>
</a-scene>
```

### Pantallas de carga propias

```html
<div id="cargando" class="hidden">Preparando la cámara…</div>
<a-scene mindar-image="imageTargetSrc: ./targets.mind; uiLoading: #cargando; uiScanning: no" ...>
```

MindAR agrega y quita la clase `hidden` del elemento; defínela en tu CSS (`.hidden { display: none; }`).

### Salir de la vista AR en una app de una sola página

Llama siempre a `stop()`: apaga la cámara (y su luz indicadora) y libera la memoria de la gpu. `start()` puede llamarse de nuevo después.
