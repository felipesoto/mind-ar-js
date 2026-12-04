// Generates the web page of an AR experience (A-Frame + MindAR) from the project of the studio.
// The same generator feeds the downloadable package and the live preview: only the urls differ.

export const AFRAME_URL = 'https://aframe.io/releases/1.8.0/aframe.min.js';

const escapeAttr = (value) => String(value)
  .replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/\r?\n/g, '&#10;');

const escapeText = (value) => String(value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const num = (value) => String(Math.round((Number(value) || 0) * 10000) / 10000);

// links typed by the user: only schemes that make sense for a button
export const normalizeLink = (value) => {
  const link = String(value || '').trim();
  if (!link) return '';
  if (/^(https?:|mailto:|tel:|sms:)/i.test(link)) return link;
  if (/^[a-z][a-z0-9+.-]*:/i.test(link)) return ''; // any other scheme (javascript:, data:, ...) is dropped
  return `https://${link}`;
};

// black or white text, whichever reads better on the given #rrggbb color
export const readableOn = (hex) => {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!match) return '#ffffff';
  const value = parseInt(match[1], 16);
  const channel = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const luminance = 0.2126 * channel(value >> 16) + 0.7152 * channel((value >> 8) & 0xff) + 0.0722 * channel(value & 0xff);
  return luminance > 0.45 ? '#101614' : '#ffffff';
};

const slug = (name) => String(name)
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-+|-+$/g, '') || 'archivo';

// File names of the package for every target image and layer file, unique and url-safe.
export const assignFileNames = (targets) => {
  const used = new Set();
  const unique = (name) => {
    const dot = name.lastIndexOf('.');
    const base = dot > 0 ? name.slice(0, dot) : name;
    const ext = dot > 0 ? name.slice(dot) : '';
    let candidate = name;
    for (let i = 2; used.has(candidate); i++) candidate = `${base}-${i}${ext}`;
    used.add(candidate);
    return candidate;
  };
  const names = {targets: [], layers: new Map()};
  targets.forEach((target, index) => {
    names.targets.push(unique(`objetivo-${index + 1}.jpg`));
    target.layers.forEach((layer) => {
      if (layer.file) names.layers.set(layer.id, unique(slug(layer.file.name)));
    });
  });
  return names;
};

const layerMarkup = (layer, order, indent) => {
  // a hair of separation between layers at the same height, so they don't flicker (z-fighting)
  const position = `${num(layer.x)} ${num(layer.y)} ${num(layer.z + 0.001 * (order + 1))}`;
  const rotation = `0 0 ${num(layer.rotation)}`;
  const id = `capa-${layer.id}`;

  if (layer.type === 'imagen') {
    return `${indent}<a-image src="#${id}" width="${num(layer.size)}" height="${num(layer.size * layer.aspect)}" position="${position}" rotation="${rotation}"></a-image>`;
  }
  if (layer.type === 'video') {
    return `${indent}<a-video src="#${id}" data-video="${id}" width="${num(layer.size)}" height="${num(layer.size * layer.aspect)}" position="${position}" rotation="${rotation}"></a-video>`;
  }
  if (layer.type === 'modelo') {
    const upright = layer.upright;
    return [
      `${indent}<a-entity position="${position}" rotation="${rotation}">`,
      `${indent}  <a-entity gltf-model="#${id}" ar-model="size: ${num(layer.size)}; base: ${upright ? 'y' : 'z'}; animate: ${layer.animate ? 'true' : 'false'}" rotation="${upright ? '90 0 0' : '0 0 0'}"></a-entity>`,
      `${indent}</a-entity>`,
    ].join('\n');
  }
  // texto / boton
  const attrs = [
    'ar-label',
    `data-text="${escapeAttr(layer.text)}"`,
    `data-size="${num(layer.size)}"`,
    `data-color="${escapeAttr(layer.color)}"`,
  ];
  if (layer.type === 'boton') {
    attrs.push(`data-background="${escapeAttr(layer.background)}"`);
    const href = normalizeLink(layer.href);
    if (href) attrs.push(`data-href="${escapeAttr(href)}"`);
  } else if (layer.background) {
    attrs.push(`data-background="${escapeAttr(layer.background)}"`);
  }
  return `${indent}<a-entity ${attrs.join(' ')} position="${position}" rotation="${rotation}"></a-entity>`;
};

// urls: {
//   aframe, mindar, runtimeScript, runtimeStyle, mind,
//   target(index) -> url of the target image, layer(layer) -> url of the file of a layer,
//   simulatedCamera: null | {script, image}   (preview only)
// }
export const buildIndexHtml = ({settings, targets, urls}) => {
  const allLayers = targets.flatMap((target) => target.layers);
  const images = allLayers.filter((layer) => layer.type === 'imagen');
  const models = allLayers.filter((layer) => layer.type === 'modelo');
  const videos = allLayers.filter((layer) => layer.type === 'video');
  const hasButtons = allLayers.some((layer) => layer.type === 'boton' && normalizeLink(layer.href));
  const maxTrack = settings.trackAll ? Math.min(targets.length, 3) : 1;

  const assets = [
    ...images.map((layer) => `        <img id="capa-${layer.id}" src="${escapeAttr(urls.layer(layer))}" crossorigin="anonymous">`),
    ...models.map((layer) => `        <a-asset-item id="capa-${layer.id}" src="${escapeAttr(urls.layer(layer))}"></a-asset-item>`),
  ];

  const videoTags = videos.map((layer) => (
    `    <video id="capa-${layer.id}" data-ar src="${escapeAttr(urls.layer(layer))}" playsinline webkit-playsinline preload="auto" crossorigin="anonymous"${layer.loop ? ' loop' : ''}${layer.muted ? ' muted' : ''}></video>`
  ));

  const targetBlocks = targets.map((target, index) => {
    const layers = target.layers.map((layer, order) => layerMarkup(layer, order, '        '));
    return [
      `      <!-- Imagen ${index + 1}: ${escapeText(target.name).replace(/--/g, '-')} -->`,
      `      <a-entity mindar-image-target="targetIndex: ${index}">`,
      ...(layers.length ? layers : ['        <!-- sin contenido -->']),
      '      </a-entity>',
    ].join('\n');
  });

  const camera = hasButtons
    ? '<a-camera position="0 0 0" look-controls="enabled: false" cursor="fuse: false; rayOrigin: mouse" raycaster="objects: .clickable; near: 10; far: 100000"></a-camera>'
    : '<a-camera position="0 0 0" look-controls="enabled: false"></a-camera>';

  const hintImages = targets.slice(0, 3).map((target, index) => `<img src="${escapeAttr(urls.target(index))}" alt="">`).join('');

  const head = [
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
    `  <title>${escapeText(settings.title)}</title>`,
    `  <link rel="stylesheet" href="${escapeAttr(urls.runtimeStyle)}">`,
    ...(urls.simulatedCamera ? [
      `  <script>window.__CAMARA_SIMULADA__ = {imagen: ${JSON.stringify(urls.simulatedCamera.image)}};</script>`,
      `  <script src="${escapeAttr(urls.simulatedCamera.script)}"></script>`,
    ] : []),
    `  <script src="${escapeAttr(urls.aframe)}"></script>`,
    `  <script src="${escapeAttr(urls.mindar)}"></script>`,
    `  <script src="${escapeAttr(urls.runtimeScript)}"></script>`,
  ];

  return `<!doctype html>
<html lang="es">
<head>
${head.join('\n')}
</head>
<body style="--color: ${escapeAttr(settings.color)}; --color-texto: ${readableOn(settings.color)}">

  <!-- Pantalla de inicio. El toque en el botón enciende la cámara y habilita el sonido. -->
  <section id="inicio" class="pantalla">
    <h1>${escapeText(settings.title)}</h1>
    <p>${escapeText(settings.instruction)}</p>
    <button id="comenzar" type="button">${escapeText(settings.buttonLabel)}</button>
  </section>

  <!-- Aviso si la cámara no está disponible (sin permiso, o página sin https) -->
  <section id="aviso" class="pantalla" hidden>
    <h1>No se pudo abrir la cámara</h1>
    <p>Permite el acceso a la cámara y revisa que la dirección empiece con https.</p>
    <button id="reintentar" type="button">Reintentar</button>
  </section>
${settings.showHint ? `
  <!-- Miniatura de la imagen a buscar, visible mientras la cámara no la encuentra -->
  <div id="pista" hidden>${hintImages}<span>${escapeText(targets.length > 1 ? 'Busca una de estas imágenes' : 'Busca esta imagen')}</span></div>
` : ''}${videoTags.length ? `
  <div hidden>
${videoTags.join('\n')}
  </div>
` : ''}
  <div class="ar">
    <a-scene mindar-image="imageTargetSrc: ${escapeAttr(urls.mind)}; autoStart: false; maxTrack: ${maxTrack}; uiError: no" embedded renderer="colorManagement: true" xr-mode-ui="enabled: false" vr-mode-ui="enabled: false" device-orientation-permission-ui="enabled: false">
${assets.length ? `      <a-assets timeout="20000">\n${assets.join('\n')}\n      </a-assets>\n\n` : ''}      ${camera}

      <!--
        Cada bloque es una imagen del archivo targets.mind, en el mismo orden (targetIndex).
        Unidades: 1 = ancho de la imagen. El centro de la imagen es 0 0 0; z la separa de la superficie.
      -->
${targetBlocks.join('\n\n')}
    </a-scene>
  </div>
</body>
</html>
`;
};

export const buildReadme = ({settings, targets, fileNames}) => `${settings.title}
${'='.repeat(Math.max(8, settings.title.length))}

Experiencia de realidad aumentada creada con el Creador AR (MindAR).

CONTENIDO
  index.html     La página de la experiencia. Puedes editarla con cualquier editor de texto.
  targets.mind   Las imágenes compiladas que reconoce la cámara (${targets.length}).
  lib/           MindAR y la lógica de la experiencia. No necesitas tocarla.
  assets/        Tu contenido y una copia reducida de cada imagen (${fileNames.targets.join(', ')}),
                 que se usa como miniatura de ayuda. Para imprimir, usa tu archivo original.

CÓMO PUBLICARLA
  La cámara solo funciona en páginas con https (o en localhost). Abrir index.html con doble clic no sirve.

  1. Sube TODA la carpeta, tal cual, a un hosting de archivos estáticos con https:
     GitHub Pages, Netlify (arrastra la carpeta en app.netlify.com/drop), Cloudflare Pages,
     Vercel, o el hosting de tu sitio web.
  2. Abre la dirección en el teléfono y toca "${settings.buttonLabel}".
  3. Apunta la cámara a la imagen impresa (o en otra pantalla).

CÓMO PROBARLA EN TU COMPUTADOR
  Con Node.js instalado, abre una terminal en esta carpeta y ejecuta:
      npx serve
  Luego abre http://localhost:3000 (en localhost la cámara funciona sin https).

CONSEJOS
  - Imprime la imagen sin brillo y úsala con buena luz.
  - Para llevar a la gente a la experiencia, pon junto a la imagen un código QR con la dirección.
  - Si cambias las imágenes hay que volver a generar targets.mind en el Creador AR.

Documentación: docs/ del repositorio de MindAR (guía de publicación y solución de problemas).
`;
