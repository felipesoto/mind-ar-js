# Creador AR

Una aplicación web para convertir una imagen en una experiencia de realidad aumentada sin escribir código. Vive en la carpeta [`studio/`](../studio) y funciona completa en el navegador: tus imágenes y videos no se suben a ningún servidor.

## Abrirlo

```
npm install
npm run build
npm run studio
```

Luego abre `http://localhost:8090/studio/`. Para usar otro puerto: `node scripts/studio.mjs 3000`.

`npm run build` genera la biblioteca en `dist/`, que el creador usa para compilar las imágenes y que incluye en cada paquete que descargas. Solo hay que repetirlo si cambias el código de `src/`.

Para dejarlo disponible en internet para otras personas, mira [Publicar el creador](#publicar-el-creador).

## Paso 1: Imágenes

Suelta una o varias imágenes en la mesa de trabajo (JPG, PNG o WebP), o elige **Usar la tarjeta de ejemplo**.

Cada imagen se analiza en unos segundos y recibe una calificación de 0 a 100:

| Calificación | Puntaje | Qué esperar |
| --- | --- | --- |
| Excelente | 80 o más | Se detecta rápido y el contenido queda estable |
| Buena | 62 a 79 | Funciona bien con buena luz |
| Aceptable | 42 a 61 | Funciona, pero puede tardar en detectarse o temblar |
| Débil | menos de 42 | Probablemente no se detecte: conviene cambiarla |

El puntaje sale de tres medidas, tomadas de los mismos datos que usará la cámara:

- **Detalle para detectarla**: cuántos puntos característicos encontró el detector. Es lo que permite reconocer la imagen la primera vez.
- **Reparto en la imagen**: si esos puntos cubren toda la imagen o se concentran en una esquina.
- **Contraste para seguirla**: cuántos puntos sirven para seguir la imagen cuando se mueve.

Con **Mostrar lo que ve la cámara** activado, sobre la imagen aparecen los puntos de detección (círculos magenta), los de seguimiento (cuadrados amarillos) y, con rayas, las zonas donde no hay nada de qué agarrarse. Si hay debilidades, el panel explica cómo corregirlas. La guía completa está en [imagenes-objetivo.md](imagenes-objetivo.md).

Notas:

- Las imágenes de más de 1024 px se reducen antes de compilar. Una cámara entrega cuadros de unos 640 × 480 px, así que más resolución no mejora la detección y sí alarga la espera y el tamaño del archivo.
- Las transparencias se rellenan con blanco, como quedaría la imagen impresa.
- El orden de las imágenes en la columna izquierda es su número (`targetIndex`) dentro del archivo `.mind`.

## Paso 2: Contenido

Elige una imagen en la columna izquierda y agrégale contenido con los botones del panel, o arrastrando archivos a la mesa de trabajo.

| Tipo | Archivo | Comportamiento |
| --- | --- | --- |
| Imagen | PNG, JPG, WebP, GIF | Se muestra plana sobre la imagen. Los PNG conservan su transparencia |
| Video | MP4 (H.264) recomendado | Se reproduce mientras la cámara ve la imagen y se pausa al perderla |
| Modelo 3D | `.glb` | Se ajusta solo al tamaño que elijas, se apoya sobre la imagen y reproduce sus animaciones |
| Texto | — | Admite tildes, eñes, emojis y varias líneas |
| Botón con enlace | — | Abre una página, WhatsApp, un teléfono o un correo al tocarlo |

La mesa muestra la imagen **vista desde arriba**. Arrastra cada contenido para ubicarlo, o selecciónalo y usa las flechas del teclado (con Mayús avanza más rápido; Supr lo quita). En el panel ajustas:

- **Tamaño**: 100 % es el ancho de la imagen. En modelos 3D es su lado más largo; en textos, el alto de la letra.
- **Posición horizontal y vertical**: 0 es el centro de la imagen. El contenido puede quedar fuera de ella, por ejemplo un botón debajo de la tarjeta.
- **Separación de la imagen**: cuánto flota sobre la superficie.
- **Giro**: en grados.
- **Cubrir la imagen** (imágenes y videos): lo centra y lo agranda hasta tapar la imagen completa. Es lo habitual para que un video "reemplace" la foto impresa.

Consejos:

- Los modelos `.gltf` con varios archivos no se aceptan. Conviértelos a `.glb` (un solo archivo) con [gltf.report](https://gltf.report) o Blender.
- Mantén los archivos livianos: un video de 5 MB carga en segundos con datos móviles; uno de 50 MB, no. El creador avisa sobre los 25 MB.
- Enlaces válidos para el botón: `https://…`, `https://wa.me/56912345678`, `tel:+56912345678`, `mailto:hola@ejemplo.cl`. Si escribes `ejemplo.cl`, se completa a `https://ejemplo.cl`.

## Paso 3: Probar

La vista previa ejecuta **la misma página que vas a descargar**, dentro de un marco con forma de teléfono. Toca **Comenzar** dentro del marco.

- **Cámara simulada** (por defecto): reemplaza la cámara por un video de tu imagen moviéndose suavemente. Sirve para revisar posiciones, tamaños, videos y modelos sin imprimir nada. Si el proyecto tiene varias imágenes, simula la que esté seleccionada en la columna izquierda.
- **La de este equipo**: usa la cámara real. Apúntala a la imagen impresa, o abierta en otra pantalla.

La cámara simulada está probada en Chrome, Edge y Firefox. En Safari puede no entregar imagen (no se pudo verificar): si pasa, la vista previa lo avisa y basta con elegir la cámara real o abrir el creador en otro navegador. El paquete descargado no usa la cámara simulada.

En el mismo paso configuras la **pantalla de inicio**: título, instrucción, texto y color del botón. Esa pantalla no es decorativa: los navegadores exigen un toque del usuario antes de reproducir video con sonido, y ese toque es el botón.

Otras opciones:

- **Mostrar una miniatura de la imagen mientras la cámara la busca**: ayuda a quien no sabe qué debe enfocar.
- **Mostrar el contenido de varias imágenes a la vez** (con dos o más imágenes): por defecto se sigue una imagen por vez, que es lo más liviano para el teléfono.

Probar en el teléfono requiere publicar el paquete: mira [publicar.md](publicar.md).

## Paso 4: Descargar

**Descargar el paquete .zip** entrega una carpeta autosuficiente:

```
mi-experiencia-ar/
├── index.html                      La página. Se puede editar a mano
├── targets.mind                    Tus imágenes, compiladas
├── lib/
│   ├── mindar-image-aframe.prod.js MindAR
│   ├── experiencia.js              Lógica: inicio, videos, modelos, textos, botones
│   └── experiencia.css             Estilos de la pantalla de inicio
├── assets/                         Tu contenido y una copia reducida de cada imagen
└── LEEME.txt                       Cómo publicarla
```

El nombre de la carpeta sale del título de la pantalla de inicio. La única dependencia externa es A-Frame, que se carga desde `aframe.io`.

**Descargar solo targets.mind** es para quien programa: entrega el archivo compilado para usarlo con tu propio código ([integracion.md](integracion.md)).

## Editar el paquete a mano

`index.html` está escrito para leerse. Cada imagen es un bloque, y cada contenido una línea:

```html
<a-entity mindar-image-target="targetIndex: 0">
  <a-video src="#capa-4" data-video="capa-4" width="1" height="0.5625" position="0 0 0.001" rotation="0 0 0"></a-video>
  <a-entity ar-label data-text="Hola" data-size="0.12" data-color="#ffffff" position="0 0.42 0.002" rotation="0 0 0"></a-entity>
</a-entity>
```

- `position="x y z"` y `width` / `height` están en anchos de la imagen.
- `ar-label` dibuja un texto. Con `data-background` tiene fondo, y con `data-href` se vuelve un botón.
- `ar-model="size: 0.5; base: y; animate: true"` ajusta un modelo `.glb` a ese tamaño y lo apoya en la imagen.
- Puedes agregar cualquier entidad de [A-Frame](https://aframe.io/docs/) dentro del bloque: luces, partículas, animaciones (`animation="property: rotation; to: 0 0 360; loop: true; dur: 4000"`).

Si cambias las **imágenes objetivo** hay que volver al creador y generar un nuevo `targets.mind`. Cambiar el contenido no lo requiere.

## Publicar el creador

Para que otras personas lo usen sin instalar nada:

```
npm run build:studio
```

Genera `dist-studio/`, una carpeta estática con el creador y la parte de MindAR que necesita. Súbela tal cual a GitHub Pages, Netlify, Cloudflare Pages o cualquier hosting con https.

## Límites actuales

- El proyecto no se guarda: al recargar la página se pierde. Descarga el paquete antes de cerrar.
- No abre paquetes ya descargados para seguir editándolos.
- Solo seguimiento de imágenes. Los efectos sobre el rostro se hacen con código ([integracion.md](integracion.md#seguimiento-de-rostro)).
- La interfaz está en español.

Estas mejoras están descritas en [hoja-de-ruta.md](hoja-de-ruta.md).
