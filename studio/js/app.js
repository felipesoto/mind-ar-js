// Creador AR: upload a target image, check its quality, place content on it, try it and download
// a ready-to-host AR experience. Everything runs in the browser.
import {prepareTargetImage, compileTarget, buildMindFile, analyzeTarget, qualityLevel, qualityTips, MAX_SIDE} from './targets.js';
import {buildIndexHtml, buildReadme, assignFileNames, normalizeLink, AFRAME_URL} from './template.js';
import {createZip} from './zip.js';

const STEPS = [
  {id: 'imagenes', label: 'Imágenes'},
  {id: 'contenido', label: 'Contenido'},
  {id: 'probar', label: 'Probar'},
  {id: 'descargar', label: 'Descargar'},
];

const icon = (paths) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICONS = {
  imagen: icon('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m4 18 5-5 4 4 3-3 4 4"/>'),
  video: icon('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>'),
  modelo: icon('<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>'),
  texto: icon('<path d="M5 6V4h14v2M12 4v16M9 20h6"/>'),
  boton: icon('<rect x="3" y="7" width="18" height="10" rx="5"/><path d="M9 12h6"/>'),
  quitar: icon('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
};

const TYPES = {
  imagen: {label: 'Imagen', accept: 'image/png,image/jpeg,image/webp,image/gif'},
  video: {label: 'Video', accept: 'video/mp4,video/webm,video/quicktime'},
  modelo: {label: 'Modelo 3D', accept: '.glb,model/gltf-binary'},
  texto: {label: 'Texto'},
  boton: {label: 'Botón con enlace'},
};

const state = {
  step: 'imagenes',
  targets: [],
  targetId: null,
  layerId: null,
  showPoints: true,
  previewMode: 'simulada',
  notice: null,   // {text, error}
  pack: null,     // files of the package, while the download step is open
  settings: {
    title: 'Mi experiencia AR',
    instruction: 'Apunta la cámara a la imagen para ver el contenido.',
    buttonLabel: 'Comenzar',
    color: '#d4006e',
    showHint: true,
    trackAll: false,
  },
};

let nextId = 1;
let pendingLayerType = null;
let previewUrls = [];
let previewVersion = 0;

const $ = (selector, root = document) => root.querySelector(selector);
const $bench = $('#bench');
const $steps = $('#steps');
const $rail = $('#rail');
const $mat = $('#mat');
const $sheet = $('#sheet');
const $live = $('#live');
const $pickTarget = $('#pick-target');
const $pickLayer = $('#pick-layer');

const esc = (value) => String(value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const formatBytes = (bytes) => {
  if (bytes == null) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} kB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
};
const slug = (text) => String(text)
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'experiencia-ar';

const announce = (text) => {
  $live.textContent = text;
  setTimeout(() => { if ($live.textContent === text) $live.textContent = ''; }, 2000);
};

const readyTargets = () => state.targets.filter((target) => target.status === 'listo');
const selectedTarget = () => state.targets.find((target) => target.id === state.targetId) || null;
// the target the content / preview steps work on: the selected one once it is compiled
const activeTarget = () => {
  const selected = selectedTarget();
  return (selected && selected.status === 'listo') ? selected : (readyTargets()[0] || null);
};
const selectedLayer = () => {
  const target = activeTarget();
  return target ? (target.layers.find((layer) => layer.id === state.layerId) || null) : null;
};
const layerName = (layer) => (layer.type === 'texto' || layer.type === 'boton')
  ? (layer.text.split('\n')[0] || TYPES[layer.type].label)
  : layer.name;

const flash = (text, error = false) => {
  state.notice = {text, error};
  renderSheet();
  announce(text);
};

/* ------------------------------------------------------------------ targets */

const addTargets = async (files) => {
  const images = [...files].filter((file) => /^image\/(png|jpeg|webp)$/.test(file.type));
  if (images.length === 0) {
    flash('Ese archivo no sirve como imagen objetivo. Usa JPG, PNG o WebP.', true);
    return;
  }
  state.notice = null;
  for (const file of images) {
    const target = {
      id: nextId++, name: file.name, status: 'cargando', progress: 0, layers: [],
      url: null, canvas: null, blob: null, compiled: null, quality: null, error: null,
    };
    state.targets.push(target);
    state.targetId = target.id;
    render();
    try {
      Object.assign(target, await prepareTargetImage(file));
    } catch (e) {
      target.status = 'error';
      target.error = e.message;
      render();
      continue;
    }
    target.status = 'compilando';
    render();
    compileTarget(target.canvas, (percent) => {
      target.progress = percent;
      updateProgress(target);
    }).then((compiled) => {
      if (!state.targets.includes(target)) return; // removed while compiling
      target.compiled = compiled;
      target.quality = analyzeTarget(compiled);
      target.status = 'listo';
      target.canvas = null;
      announce(`${target.name}: calidad ${qualityLevel(target.quality.score).label.toLowerCase()}.`);
      onTargetSettled(target);
    }).catch((e) => {
      console.error(e);
      target.status = 'error';
      target.error = 'No se pudo analizar la imagen. Revisa que el navegador tenga WebGL activo y vuelve a intentarlo.';
      onTargetSettled(target);
    });
  }
};

// a compilation ended: refresh what depends on it without disturbing a form the user may be filling in
const onTargetSettled = (target) => {
  renderSteps();
  renderRail();
  if (state.step === 'imagenes' && target.id === state.targetId) {
    renderMat();
    renderSheet();
  }
};

const updateProgress = (target) => {
  const value = Math.round(target.progress);
  document.querySelectorAll(`[data-progress="${target.id}"]`).forEach((el) => {
    if (el.tagName === 'PROGRESS') el.value = value;
    else el.textContent = `${value} %`;
  });
};

const removeTarget = (id) => {
  const index = state.targets.findIndex((target) => target.id === id);
  if (index === -1) return;
  const [target] = state.targets.splice(index, 1);
  if (target.url) URL.revokeObjectURL(target.url);
  target.layers.forEach((layer) => layer.url && URL.revokeObjectURL(layer.url));
  const next = state.targets[Math.min(index, state.targets.length - 1)];
  state.targetId = next ? next.id : null;
  state.layerId = null;
  if (readyTargets().length === 0) state.step = 'imagenes';
  render();
  announce(`Se quitó ${target.name}.`);
};

const loadSample = async () => {
  try {
    const response = await fetch('ejemplos/tarjeta.png');
    if (!response.ok) throw new Error(String(response.status));
    const blob = await response.blob();
    await addTargets([new File([blob], 'tarjeta-de-ejemplo.png', {type: 'image/png'})]);
  } catch (e) {
    flash('No se pudo cargar la tarjeta de ejemplo.', true);
  }
};

/* ------------------------------------------------------------------- layers */

const readImageAspect = (url) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img.naturalHeight / img.naturalWidth);
  img.onerror = () => reject(new Error('El navegador no pudo abrir esa imagen.'));
  img.src = url;
});

const readVideoAspect = (url) => new Promise((resolve, reject) => {
  const video = document.createElement('video');
  video.preload = 'metadata';
  video.muted = true;
  video.onloadedmetadata = () => resolve((video.videoHeight / video.videoWidth) || 9 / 16);
  video.onerror = () => reject(new Error('El navegador no puede reproducir ese video. Usa MP4 (H.264).'));
  video.src = url;
});

const typeOfFile = (file) => {
  if (/\.glb$/i.test(file.name)) return 'modelo';
  if (/\.gltf$/i.test(file.name)) return 'gltf';
  if (file.type.startsWith('image/')) return 'imagen';
  if (file.type.startsWith('video/')) return 'video';
  return null;
};

const addLayer = async (type, file = null) => {
  const target = activeTarget();
  if (!target) return;
  const targetAspect = target.height / target.width;
  const layer = {
    id: nextId++, type, name: file ? file.name : TYPES[type].label, file, url: null,
    x: 0, y: 0, z: 0, size: 0.6, rotation: 0, aspect: 1,
  };
  try {
    if (file) layer.url = URL.createObjectURL(file);
    if (type === 'imagen') {
      layer.aspect = await readImageAspect(layer.url);
    } else if (type === 'video') {
      layer.aspect = await readVideoAspect(layer.url);
      Object.assign(layer, {size: 1, loop: true, muted: false});
    } else if (type === 'modelo') {
      Object.assign(layer, {size: 0.5, upright: true, animate: true});
    } else if (type === 'texto') {
      Object.assign(layer, {text: 'Tu texto', size: 0.12, color: '#ffffff', background: '', y: targetAspect / 2 + 0.14});
    } else if (type === 'boton') {
      Object.assign(layer, {text: 'Visitar sitio', href: '', size: 0.07, color: '#ffffff', background: state.settings.color, y: -(targetAspect / 2 + 0.14)});
    }
  } catch (e) {
    if (layer.url) URL.revokeObjectURL(layer.url);
    flash(e.message, true);
    return;
  }
  target.layers.push(layer);
  state.layerId = layer.id;
  state.notice = null;
  if (file && file.size > 25 * 1024 * 1024) {
    state.notice = {text: `${file.name} pesa ${formatBytes(file.size)}. En un teléfono con datos móviles tardará en cargar: conviene reducirlo.`, error: false};
  }
  renderMat();
  renderSheet();
  announce(`${TYPES[type].label} agregado.`);
};

const addLayerFiles = (files) => {
  [...files].forEach((file) => {
    const type = typeOfFile(file);
    if (type === 'gltf') flash('Los modelos .gltf usan varios archivos. Conviértelo a .glb, que va en uno solo.', true);
    else if (!type) flash(`${file.name} no es una imagen, un video ni un modelo .glb.`, true);
    else addLayer(type, file);
  });
};

const removeLayer = (id) => {
  const target = activeTarget();
  if (!target) return;
  const index = target.layers.findIndex((layer) => layer.id === id);
  if (index === -1) return;
  const [layer] = target.layers.splice(index, 1);
  if (layer.url) URL.revokeObjectURL(layer.url);
  if (state.layerId === id) state.layerId = target.layers.length ? target.layers[Math.max(0, index - 1)].id : null;
  renderMat();
  renderSheet();
  announce('Contenido quitado.');
};

const selectLayer = (id) => {
  if (state.layerId === id) return;
  state.layerId = id;
  document.querySelectorAll('.layer').forEach((el) => {
    el.classList.toggle('is-selected', Number(el.dataset.layer) === id);
  });
  renderSheet();
};

// pushes the values of a layer to its element on the mat and to the fields of the sheet
const syncLayer = (layer) => {
  const el = $(`.layer[data-layer="${layer.id}"]`, $mat);
  if (el) {
    el.style.setProperty('--x', layer.x);
    el.style.setProperty('--y', layer.y);
    el.style.setProperty('--size', layer.size);
    el.style.setProperty('--rot', layer.rotation);
    if (layer.type === 'texto' || layer.type === 'boton') {
      el.textContent = layer.text;
      el.style.color = layer.color;
      if (layer.type === 'boton') el.style.background = layer.background;
    }
  }
  $sheet.querySelectorAll('[data-scope="layer"][type="range"]').forEach((input) => {
    const value = Math.round(layer[input.dataset.field] * Number(input.dataset.scale));
    if (Number(input.value) !== value) input.value = value;
    const output = input.parentElement.querySelector('output');
    if (output) output.textContent = `${value}${input.dataset.unit}`;
  });
  const pick = $(`.layer-pick[data-id="${layer.id}"] span`, $sheet);
  if (pick) pick.textContent = layerName(layer);
};

/* ------------------------------------------------------------------ package */

const libCache = new Map();
const fetchBytes = async (url) => {
  if (!libCache.has(url)) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`No se encontró ${url}. Ejecuta "npm run build" en el repositorio de MindAR.`);
    libCache.set(url, new Uint8Array(await response.arrayBuffer()));
  }
  return libCache.get(url);
};

const buildPackage = async () => {
  const targets = readyTargets();
  const names = assignFileNames(targets);
  const mind = buildMindFile(targets.map((target) => target.compiled));
  const html = buildIndexHtml({
    settings: state.settings,
    targets,
    urls: {
      aframe: AFRAME_URL,
      mindar: 'lib/mindar-image-aframe.prod.js',
      runtimeScript: 'lib/experiencia.js',
      runtimeStyle: 'lib/experiencia.css',
      mind: 'targets.mind',
      target: (index) => `assets/${names.targets[index]}`,
      layer: (layer) => `assets/${names.layers.get(layer.id)}`,
      simulatedCamera: null,
    },
  });
  const [mindar, runtimeScript, runtimeStyle] = await Promise.all([
    fetchBytes('../dist/mindar-image-aframe.prod.js'),
    fetchBytes('runtime/experiencia.js'),
    fetchBytes('runtime/experiencia.css'),
  ]);

  const files = [
    {name: 'index.html', data: html, note: 'La página de la experiencia'},
    {name: 'targets.mind', data: mind, note: targets.length === 1 ? 'Tu imagen, compilada para la cámara' : `Tus ${targets.length} imágenes, compiladas para la cámara`},
    {name: 'lib/mindar-image-aframe.prod.js', data: mindar, note: 'MindAR'},
    {name: 'lib/experiencia.js', data: runtimeScript, note: 'Lógica de la experiencia'},
    {name: 'lib/experiencia.css', data: runtimeStyle, note: 'Estilos de la pantalla de inicio'},
    ...targets.map((target, index) => ({name: `assets/${names.targets[index]}`, data: target.blob, note: `Imagen ${index + 1}: copia de referencia y miniatura de ayuda`})),
    ...targets.flatMap((target) => target.layers.filter((layer) => layer.file).map((layer) => (
      {name: `assets/${names.layers.get(layer.id)}`, data: layer.file, note: TYPES[layer.type].label}
    ))),
    {name: 'LEEME.txt', data: buildReadme({settings: state.settings, targets, fileNames: names}), note: 'Cómo publicarla'},
  ];
  files.forEach((file) => {
    file.size = typeof file.data === 'string' ? new TextEncoder().encode(file.data).length : (file.data.size ?? file.data.byteLength);
  });
  return {folder: slug(state.settings.title), files, mind};
};

const download = (blob, name) => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};

const downloadZip = async (button) => {
  button.disabled = true;
  try {
    const pack = state.pack || await buildPackage();
    const zip = await createZip(pack.files.map((file) => ({name: `${pack.folder}/${file.name}`, data: file.data})));
    download(zip, `${pack.folder}.zip`);
    flash(`Se descargó ${pack.folder}.zip (${formatBytes(zip.size)}).`);
  } catch (e) {
    console.error(e);
    flash(e.message, true);
  }
  button.disabled = false;
};

const downloadMind = async () => {
  const mind = buildMindFile(readyTargets().map((target) => target.compiled));
  download(new Blob([mind], {type: 'application/octet-stream'}), 'targets.mind');
  flash('Se descargó targets.mind.');
};

/* ------------------------------------------------------------------ preview */

const startPreview = () => {
  const frame = $('#preview', $mat);
  if (!frame) return;
  previewUrls.forEach((url) => URL.revokeObjectURL(url));
  previewUrls = [];

  const targets = readyTargets();
  const simulated = activeTarget();
  const base = new URL('.', window.location.href);
  const mindUrl = URL.createObjectURL(new Blob([buildMindFile(targets.map((target) => target.compiled))]));
  const html = buildIndexHtml({
    settings: state.settings,
    targets,
    urls: {
      aframe: AFRAME_URL,
      mindar: new URL('../dist/mindar-image-aframe.prod.js', base).href,
      runtimeScript: new URL('runtime/experiencia.js', base).href,
      runtimeStyle: new URL('runtime/experiencia.css', base).href,
      mind: mindUrl,
      target: (index) => targets[index].url,
      layer: (layer) => layer.url,
      simulatedCamera: state.previewMode === 'simulada'
        ? {script: new URL('runtime/camara-simulada.js', base).href, image: simulated.url}
        : null,
    },
  });
  const pageUrl = URL.createObjectURL(new Blob([html], {type: 'text/html'}));
  previewUrls.push(mindUrl, pageUrl);
  frame.src = pageUrl;
};

const restartPreview = () => {
  previewVersion += 1;
  renderMat();
};

/* ------------------------------------------------------------------- render */

const renderSteps = () => {
  const unlocked = readyTargets().length > 0;
  $steps.innerHTML = STEPS.map((step, index) => `
    <li><button type="button" class="step" data-action="go" data-step="${step.id}"
      ${step.id === state.step ? 'aria-current="step"' : ''} ${(index > 0 && !unlocked) ? 'disabled' : ''}>
      <span class="step-number">${index + 1}</span>${step.label}
    </button></li>`).join('');
};

const railState = (target) => {
  if (target.status === 'listo') {
    const level = qualityLevel(target.quality.score);
    return `<span class="thumb-state" data-level="${level.id}">${level.label}</span>`;
  }
  if (target.status === 'error') return '<span class="thumb-state" data-level="error">No sirve</span>';
  return `<span class="thumb-state" data-progress="${target.id}">${Math.round(target.progress)} %</span>`;
};

const renderRail = () => {
  $bench.classList.toggle('is-empty', state.targets.length === 0);
  const active = state.step === 'imagenes' ? selectedTarget() : activeTarget();
  $rail.innerHTML = `
    <p class="rail-title" id="rail-title">Imágenes</p>
    ${state.targets.map((target, index) => `
      <button type="button" class="thumb" data-action="select-target" data-id="${target.id}"
        aria-pressed="${active && active.id === target.id}" aria-label="Imagen ${index + 1}: ${esc(target.name)}"
        ${(state.step !== 'imagenes' && target.status !== 'listo') ? 'disabled' : ''}>
        <span class="thumb-index">${index + 1}</span>
        ${target.url ? `<img src="${target.url}" alt="">` : '<img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==">'}
        ${railState(target)}
      </button>`).join('')}
    <button type="button" class="rail-add" data-action="pick-target">Agregar imagen</button>`;
};

const drawOverlay = (canvas, target) => {
  const {quality} = target;
  const width = canvas.width = target.width;
  const height = canvas.height = target.height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, width, height);
  if (!state.showPoints) return;
  const unit = Math.max(width, height) / 260;

  // zones where detection has almost nothing to hold on to
  const cellW = width / quality.cols;
  const cellH = height / quality.rows;
  ctx.save();
  ctx.lineWidth = unit * 0.9;
  quality.weakCells.forEach(({col, row}) => {
    const x = col * cellW;
    const y = row * cellH;
    ctx.fillStyle = 'rgb(18 33 29 / 0.38)';
    ctx.fillRect(x, y, cellW, cellH);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, cellW, cellH);
    ctx.clip();
    ctx.strokeStyle = 'rgb(255 255 255 / 0.85)';
    ctx.beginPath();
    for (let d = -cellH; d < cellW; d += unit * 5) {
      ctx.moveTo(x + d, y + cellH);
      ctx.lineTo(x + d + cellH, y);
    }
    ctx.stroke();
    ctx.restore();
  });
  ctx.restore();

  // tracking points: yellow squares
  ctx.fillStyle = '#f6c700';
  ctx.strokeStyle = '#12211d';
  ctx.lineWidth = unit * 0.5;
  const side = unit * 2.6;
  quality.trackingPoints.forEach((p) => {
    ctx.fillRect(p.x * width - side / 2, p.y * height - side / 2, side, side);
    ctx.strokeRect(p.x * width - side / 2, p.y * height - side / 2, side, side);
  });

  // detection points: magenta dots
  ctx.fillStyle = '#d4006e';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = unit * 0.6;
  quality.detectionPoints.forEach((p) => {
    ctx.beginPath();
    ctx.arc(p.x * width, p.y * height, unit * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
};

const dropcardHtml = () => `
  <div class="dropcard">
    <h1>Suelta aquí la imagen de tu tarjeta</h1>
    <p>Una tarjeta, un afiche o la tapa de un libro pueden mostrar video, modelos 3D o enlaces cuando alguien los mira con la cámara del teléfono.</p>
    <div class="dropcard-actions">
      <button type="button" class="btn btn-primary" data-action="pick-target">Elegir imagen</button>
      <button type="button" class="btn btn-on-mat" data-action="load-sample">Usar la tarjeta de ejemplo</button>
    </div>
  </div>`;

const matImages = () => {
  const target = selectedTarget();
  if (!target) return dropcardHtml();
  if (!target.url) {
    return target.status === 'error'
      ? '<div class="dropcard"><h1>No se pudo abrir la imagen</h1><p>Prueba con un archivo JPG o PNG.</p></div>'
      : '<div class="dropcard"><p>Abriendo la imagen…</p></div>';
  }
  const busy = target.status === 'compilando' ? `
    <div class="proof-busy">
      <label for="compile-progress">Analizando la imagen… <span data-progress="${target.id}">${Math.round(target.progress)} %</span></label>
      <progress id="compile-progress" max="100" value="${Math.round(target.progress)}" data-progress="${target.id}"></progress>
    </div>` : '';
  const bar = target.status === 'listo' ? `
    <label><input type="checkbox" data-scope="state" data-field="showPoints" ${state.showPoints ? 'checked' : ''}> Mostrar lo que ve la cámara</label>
    <span class="legend"><i></i> Puntos para detectarla</span>
    <span class="legend"><i class="is-track"></i> Puntos para seguirla</span>
    ${target.quality.weakCells.length ? '<span class="legend"><i class="is-weak"></i> Zonas sin detalle</span>' : ''}` : '';
  return `
    <div class="stage">
      <div class="stage-body">
        <figure class="proof">
          <div class="proof-image">
            <img src="${target.url}" alt="Imagen objetivo ${esc(target.name)}">
            <canvas id="overlay"></canvas>
            ${busy}
          </div>
        </figure>
      </div>
      <div class="stage-bar">${bar}</div>
    </div>`;
};

const layerHtml = (layer) => {
  let style = `--x:${layer.x};--y:${layer.y};--size:${layer.size};--rot:${layer.rotation};--ar:${layer.aspect}`;
  let inner = '';
  if (layer.type === 'imagen') inner = `<img src="${layer.url}" alt="">`;
  else if (layer.type === 'video') inner = `<video src="${layer.url}#t=0.1" muted playsinline preload="metadata"></video>`;
  else if (layer.type === 'modelo') inner = `${ICONS.modelo}<span>${esc(layer.name)}</span>`;
  else {
    inner = esc(layer.text);
    style += `;color:${layer.color}`;
    if (layer.type === 'boton') style += `;background:${layer.background}`;
  }
  const label = `${TYPES[layer.type].label}: ${layerName(layer)}. Arrástralo o usa las flechas del teclado para moverlo.`;
  return `<button type="button" class="layer layer-${layer.type}${layer.id === state.layerId ? ' is-selected' : ''}" data-layer="${layer.id}" style="${style}" aria-label="${esc(label)}">${inner}</button>`;
};

const matContent = () => {
  const target = activeTarget();
  return `
    <div class="stage">
      <div class="stage-body">
        <div class="editor" id="editor" data-aspect="${target.height / target.width}">
          <div class="editor-target"><img src="${target.url}" alt="Imagen objetivo ${esc(target.name)}"></div>
          ${target.layers.map(layerHtml).join('')}
        </div>
      </div>
      <div class="stage-bar"><span class="stage-note">La imagen vista desde arriba. Arrastra el contenido para ubicarlo; en «Probar» lo ves en 3D.</span></div>
    </div>`;
};

const matPreview = () => {
  const target = activeTarget();
  const note = state.previewMode === 'simulada'
    ? `Cámara simulada con «${esc(target.name)}». Toca «${esc(state.settings.buttonLabel)}» dentro del teléfono.`
    : `Toca «${esc(state.settings.buttonLabel)}», permite la cámara y apúntala a la imagen impresa o abierta en otra pantalla.`;
  return `
    <div class="stage">
      <div class="stage-body">
        <div class="phone"><iframe id="preview" title="Vista previa de la experiencia" allow="camera; microphone; autoplay"></iframe></div>
      </div>
      <div class="stage-bar"><span class="stage-note">${note}</span></div>
    </div>`;
};

const matDownload = () => {
  if (!state.pack) {
    return '<div class="packing"><h2>Preparando el paquete…</h2></div>';
  }
  if (state.pack.error) {
    return `<div class="packing"><h2>No se pudo preparar el paquete</h2><p class="packing-sub">${esc(state.pack.error)}</p></div>`;
  }
  const total = state.pack.files.reduce((sum, file) => sum + file.size, 0);
  return `
    <div class="packing">
      <h2>${esc(state.pack.folder)}.zip</h2>
      <p class="packing-sub">${state.pack.files.length} archivos, ${formatBytes(total)} sin comprimir. Una carpeta que funciona en cualquier hosting con https.</p>
      <ul class="filelist">
        ${state.pack.files.map((file) => `<li><code>${esc(file.name)}</code><span class="size">${formatBytes(file.size)}</span><small>${esc(file.note)}</small></li>`).join('')}
      </ul>
      <ol class="nextsteps">
        <li>Descomprime el archivo y sube la carpeta completa a un hosting con https (GitHub Pages, Netlify, Cloudflare Pages o el de tu sitio).</li>
        <li>Abre la dirección en el teléfono y apunta la cámara a la imagen impresa.</li>
        <li>Pon un código QR con esa dirección junto a la imagen, para que cualquiera llegue a la experiencia.</li>
      </ol>
    </div>`;
};

let matKey = '';
const renderMat = () => {
  // the preview keeps running across unrelated renders: it is only rebuilt when asked to
  const key = state.step === 'probar' ? `probar:${previewVersion}` : '';
  if (key && key === matKey) return;
  matKey = key;

  if (state.step === 'imagenes' || !activeTarget()) {
    $mat.innerHTML = matImages();
    const target = selectedTarget();
    const overlay = $('#overlay', $mat);
    if (overlay && target && target.status === 'listo') drawOverlay(overlay, target);
  } else if (state.step === 'contenido') {
    $mat.innerHTML = matContent();
    layoutEditor();
  } else if (state.step === 'probar') {
    $mat.innerHTML = matPreview();
    startPreview();
  } else {
    $mat.innerHTML = matDownload();
  }
};

// 1 unit = the width of the target. The target takes about half of the stage, so content can sit around it.
const layoutEditor = () => {
  const editor = $('#editor', $mat);
  if (!editor) return;
  const aspect = Number(editor.dataset.aspect);
  const unit = Math.max(80, Math.min(editor.clientWidth * 0.5, editor.clientHeight * 0.5 / aspect));
  editor.style.setProperty('--unit', `${unit}px`);
};

const noticeHtml = () => state.notice
  ? `<p class="note${state.notice.error ? ' is-error' : ''}" role="${state.notice.error ? 'alert' : 'status'}">${esc(state.notice.text)}</p>`
  : '';

const meterHtml = (label, value, detail) => `
  <div class="meter">
    <span>${label}</span><span class="meter-value">${detail}</span>
    <div class="meter-track" style="--v:${value.toFixed(3)}"><i></i></div>
  </div>`;

const sheetImages = () => {
  const target = selectedTarget();
  if (!target) {
    return `
      <div>
        <h2 tabindex="-1">Qué imagen funciona mejor</h2>
      </div>
      ${noticeHtml()}
      <ul class="plain-list">
        <li>Con mucho detalle: fotos, ilustraciones, texto, texturas.</li>
        <li>Con contraste entre zonas claras y oscuras.</li>
        <li>Sin grandes áreas lisas ni patrones que se repiten.</li>
        <li>En JPG o PNG, de 500 px o más por lado.</li>
      </ul>
      <div class="sheet-section">
        <h3>Cómo funciona</h3>
        <p class="sheet-lead">Subes la imagen y el creador revisa qué tan bien la reconocerá una cámara. Luego le pones contenido encima, la pruebas aquí mismo y descargas una carpeta lista para publicar.</p>
        <p class="sheet-lead">Tus archivos no salen de este equipo: todo se procesa en el navegador.</p>
      </div>`;
  }

  const index = state.targets.indexOf(target);
  const head = `
    <div>
      <h2 tabindex="-1">${esc(target.name)}</h2>
      <p class="sheet-lead">Imagen ${index + 1} de ${state.targets.length}</p>
    </div>
    ${noticeHtml()}`;
  const remove = '<div class="inline-actions"><button type="button" class="btn btn-quiet btn-danger" data-action="remove-target">Quitar esta imagen</button></div>';

  if (target.status === 'error') {
    return `${head}<p class="note is-error" role="alert">${esc(target.error)}</p>${remove}`;
  }
  if (target.status !== 'listo') {
    return `${head}<p class="sheet-lead">Se está midiendo qué tan fácil será reconocerla con una cámara. Tarda unos segundos; puedes agregar más imágenes mientras tanto.</p>${remove}`;
  }

  const {quality} = target;
  const level = qualityLevel(quality.score);
  const tips = qualityTips(target);
  const resized = target.width !== target.originalWidth;
  return `${head}
    <div class="sheet-section" data-level="${level.id}">
      <div class="quality-head">
        <div class="quality-score" aria-hidden="true">${quality.score}</div>
        <div>
          <p class="quality-label">${level.label}</p>
          <p>${level.summary}</p>
        </div>
      </div>
      <p class="visually-hidden">Calidad ${quality.score} de 100.</p>
      <div class="meters">
        ${meterHtml('Detalle para detectarla', quality.detail, `${quality.perKeyframe} puntos`)}
        ${meterHtml('Reparto en la imagen', quality.coverage, `${Math.round(quality.coverage * 100)} %`)}
        ${meterHtml('Contraste para seguirla', quality.tracking, `${quality.trackingCount} puntos`)}
      </div>
    </div>
    ${tips.length ? `
    <div class="sheet-section">
      <h3>Cómo mejorarla</h3>
      <ul class="plain-list">${tips.map((tip) => `<li>${esc(tip)}</li>`).join('')}</ul>
    </div>` : ''}
    <div class="sheet-section">
      <dl class="facts">
        <dt>Archivo original</dt><dd>${target.originalWidth} × ${target.originalHeight} px</dd>
        <dt>Se compila a</dt><dd>${target.width} × ${target.height} px${resized ? ` (reducida a ${MAX_SIDE} px: más no mejora la detección)` : ''}</dd>
      </dl>
      ${remove}
    </div>
    <div class="sheet-foot">
      <button type="button" class="btn btn-primary" data-action="go" data-step="contenido">Agregar contenido</button>
      <button type="button" class="btn" data-action="pick-target">Agregar otra imagen</button>
    </div>`;
};

const rangeField = (layer, {field, label, min, max, scale = 100, unit = ' %', hint = ''}) => {
  const value = Math.round(layer[field] * scale);
  return `
    <div class="field">
      <label for="f-${field}">${label}</label>
      <div class="field-row">
        <input id="f-${field}" type="range" min="${min}" max="${max}" step="1" value="${value}"
          data-scope="layer" data-field="${field}" data-scale="${scale}" data-unit="${unit}">
        <output for="f-${field}">${value}${unit}</output>
      </div>
      ${hint ? `<p class="field-hint">${hint}</p>` : ''}
    </div>`;
};

const checkField = (scope, field, checked, label) => `
  <label class="check"><input type="checkbox" data-scope="${scope}" data-field="${field}" ${checked ? 'checked' : ''}><span>${label}</span></label>`;

const layerFields = (layer) => {
  const isLabel = layer.type === 'texto' || layer.type === 'boton';
  const parts = [];
  if (layer.type === 'texto') {
    parts.push(`
      <div class="field">
        <label for="f-text">Texto</label>
        <textarea id="f-text" data-scope="layer" data-field="text" rows="2">${esc(layer.text)}</textarea>
      </div>`);
  }
  if (layer.type === 'boton') {
    parts.push(`
      <div class="field">
        <label for="f-text">Texto del botón</label>
        <input id="f-text" type="text" data-scope="layer" data-field="text" value="${esc(layer.text)}">
      </div>
      <div class="field">
        <label for="f-href">Enlace que abre</label>
        <input id="f-href" type="url" inputmode="url" autocapitalize="none" autocorrect="off" spellcheck="false"
          placeholder="https://" data-scope="layer" data-field="href" value="${esc(layer.href)}" aria-describedby="f-href-hint">
        <p class="field-hint" id="f-href-hint">Una página (https://…), WhatsApp (https://wa.me/56912345678), un teléfono (tel:+56912345678) o un correo (mailto:…).</p>
      </div>`);
  }
  if (isLabel) {
    parts.push(`
      <div class="inline-actions">
        <div class="field"><label for="f-color">Color del texto</label><input id="f-color" type="color" data-scope="layer" data-field="color" value="${esc(layer.color)}"></div>
        ${layer.type === 'boton' ? `<div class="field"><label for="f-background">Color del botón</label><input id="f-background" type="color" data-scope="layer" data-field="background" value="${esc(layer.background)}"></div>` : ''}
      </div>`);
  }
  parts.push(rangeField(layer, {
    field: 'size', label: isLabel ? 'Tamaño de la letra' : 'Tamaño',
    min: isLabel ? 2 : 5, max: isLabel ? 40 : 300,
    hint: isLabel ? '' : (layer.type === 'modelo' ? 'Lado más largo del modelo. 100 % es el ancho de la imagen.' : '100 % es el ancho de la imagen.'),
  }));
  if (layer.type === 'imagen' || layer.type === 'video') {
    parts.push('<div class="inline-actions"><button type="button" class="btn" data-action="cover-target">Cubrir la imagen</button><button type="button" class="btn" data-action="center-layer">Centrar</button></div>');
  }
  parts.push(rangeField(layer, {field: 'x', label: 'Posición horizontal', min: -150, max: 150}));
  parts.push(rangeField(layer, {field: 'y', label: 'Posición vertical', min: -150, max: 150}));
  parts.push(rangeField(layer, {field: 'z', label: 'Separación de la imagen', min: 0, max: 100, hint: 'Qué tanto flota sobre la superficie.'}));
  parts.push(rangeField(layer, {field: 'rotation', label: 'Giro', min: -180, max: 180, scale: 1, unit: '°'}));
  if (layer.type === 'video') {
    parts.push(checkField('layer', 'loop', layer.loop, 'Repetir al terminar'));
    parts.push(checkField('layer', 'muted', layer.muted, 'Sin sonido'));
    parts.push('<p class="field-hint">Se reproduce mientras la cámara ve la imagen y se pausa cuando la pierde. Usa MP4 (H.264): es el que abren todos los teléfonos.</p>');
  }
  if (layer.type === 'modelo') {
    parts.push(checkField('layer', 'upright', layer.upright, 'De pie sobre la imagen'));
    parts.push(checkField('layer', 'animate', layer.animate, 'Reproducir sus animaciones'));
    parts.push('<p class="field-hint">Aquí se ve como un recuadro. El modelo real aparece en «Probar».</p>');
  }
  return parts.join('');
};

const sheetContent = () => {
  const target = activeTarget();
  const layer = selectedLayer();
  return `
    <div>
      <h2 tabindex="-1">Contenido</h2>
      <p class="sheet-lead">Lo que aparece sobre «${esc(target.name)}» cuando la cámara la encuentra.</p>
    </div>
    ${noticeHtml()}
    <div class="addgrid" role="group" aria-label="Agregar contenido">
      ${Object.entries(TYPES).map(([type, info]) => `<button type="button" class="btn" data-action="add-layer" data-type="${type}">${ICONS[type]}${info.label}</button>`).join('')}
    </div>
    ${target.layers.length ? `
    <ul class="layers" aria-label="Contenido agregado">
      ${target.layers.map((item) => `
        <li>
          <button type="button" class="layer-pick" data-action="select-layer" data-id="${item.id}" aria-pressed="${item.id === state.layerId}">${ICONS[item.type]}<span>${esc(layerName(item))}</span></button>
          <button type="button" class="icon-btn" data-action="remove-layer" data-id="${item.id}" aria-label="Quitar ${esc(layerName(item))}">${ICONS.quitar}</button>
        </li>`).join('')}
    </ul>` : '<p class="sheet-lead">Aún no hay contenido. Elige arriba qué quieres mostrar, o arrastra un archivo a la mesa de trabajo.</p>'}
    ${layer ? `
    <div class="sheet-section">
      <h3>${TYPES[layer.type].label}</h3>
      <div class="fields">${layerFields(layer)}</div>
    </div>` : ''}
    <div class="sheet-foot">
      <button type="button" class="btn btn-primary" data-action="go" data-step="probar">Probar la experiencia</button>
    </div>`;
};

const sheetPreview = () => {
  const {settings} = state;
  const hasContent = readyTargets().some((target) => target.layers.length > 0);
  return `
    <div>
      <h2 tabindex="-1">Probar</h2>
      <p class="sheet-lead">La experiencia tal como se verá en un teléfono.</p>
    </div>
    ${noticeHtml()}
    ${hasContent ? '' : '<p class="note">Todavía no agregas contenido: la cámara encontrará la imagen, pero no mostrará nada.</p>'}
    <fieldset class="choice">
      <legend>Cámara</legend>
      <label class="check"><input type="radio" name="previewMode" value="simulada" data-scope="state" data-field="previewMode" ${state.previewMode === 'simulada' ? 'checked' : ''}>
        <span><strong>Simulada</strong><br>Muestra tu imagen moviéndose. No necesita cámara ni imprimir nada.</span></label>
      <label class="check"><input type="radio" name="previewMode" value="real" data-scope="state" data-field="previewMode" ${state.previewMode === 'real' ? 'checked' : ''}>
        <span><strong>La de este equipo</strong><br>Apunta la cámara a la imagen impresa o abierta en otra pantalla.</span></label>
    </fieldset>
    <button type="button" class="btn" data-action="restart-preview">Reiniciar la vista previa</button>
    <div class="sheet-section">
      <h3>Pantalla de inicio</h3>
      <div class="fields">
        <div class="field"><label for="s-title">Título</label><input id="s-title" type="text" data-scope="settings" data-field="title" value="${esc(settings.title)}"></div>
        <div class="field"><label for="s-instruction">Instrucción</label><textarea id="s-instruction" rows="2" data-scope="settings" data-field="instruction">${esc(settings.instruction)}</textarea></div>
        <div class="field"><label for="s-button">Texto del botón</label><input id="s-button" type="text" data-scope="settings" data-field="buttonLabel" value="${esc(settings.buttonLabel)}"></div>
        <div class="field"><label for="s-color">Color del botón</label><input id="s-color" type="color" data-scope="settings" data-field="color" value="${esc(settings.color)}"></div>
        ${checkField('settings', 'showHint', settings.showHint, 'Mostrar una miniatura de la imagen mientras la cámara la busca')}
        ${readyTargets().length > 1 ? checkField('settings', 'trackAll', settings.trackAll, 'Mostrar el contenido de varias imágenes a la vez (hasta 3; exige más al teléfono)') : ''}
      </div>
    </div>
    <div class="sheet-foot">
      <button type="button" class="btn btn-primary" data-action="go" data-step="descargar">Preparar la descarga</button>
    </div>`;
};

const SNIPPET = `<script src="https://aframe.io/releases/1.8.0/aframe.min.js"></script>
<script src="mindar-image-aframe.prod.js"></script>

<a-scene mindar-image="imageTargetSrc: targets.mind"
         vr-mode-ui="enabled: false"
         device-orientation-permission-ui="enabled: false">
  <a-camera position="0 0 0" look-controls="enabled: false"></a-camera>
  <a-entity mindar-image-target="targetIndex: 0">
    <a-plane color="#d4006e" opacity="0.6" width="1" height="0.55"></a-plane>
  </a-entity>
</a-scene>`;

const sheetDownload = () => `
  <div>
    <h2 tabindex="-1">Descargar</h2>
    <p class="sheet-lead">Todo lo que necesita la experiencia, en una carpeta.</p>
  </div>
  ${noticeHtml()}
  <div class="fields">
    <button type="button" class="btn btn-primary" data-action="download-zip" ${state.pack && !state.pack.error ? '' : 'disabled'}>Descargar el paquete .zip</button>
    <p class="field-hint">La cámara solo funciona en páginas con https. Abrir <code>index.html</code> con doble clic no sirve: hay que publicarla o usar un servidor local.</p>
  </div>
  <div class="sheet-section">
    <h3>Si programas</h3>
    <p class="sheet-lead">Usa solo el archivo compilado en tu propio proyecto con A-Frame o three.js.</p>
    <button type="button" class="btn" data-action="download-mind">Descargar solo targets.mind</button>
    <details class="code">
      <summary>Ejemplo mínimo con A-Frame</summary>
      <pre><code>${esc(SNIPPET)}</code></pre>
    </details>
  </div>`;

const renderSheet = () => {
  if (state.step === 'imagenes' || !activeTarget()) $sheet.innerHTML = sheetImages();
  else if (state.step === 'contenido') $sheet.innerHTML = sheetContent();
  else if (state.step === 'probar') $sheet.innerHTML = sheetPreview();
  else $sheet.innerHTML = sheetDownload();
};

const render = () => {
  renderSteps();
  renderRail();
  renderMat();
  renderSheet();
};

const goToStep = (step) => {
  if (step !== 'imagenes' && readyTargets().length === 0) return;
  state.step = step;
  state.notice = null;
  state.pack = null;
  if (step !== 'imagenes') {
    const target = activeTarget();
    state.targetId = target.id;
    if (!target.layers.some((layer) => layer.id === state.layerId)) {
      state.layerId = target.layers.length ? target.layers[0].id : null;
    }
  }
  if (step === 'probar') previewVersion += 1;
  render();
  const heading = $('h2', $sheet);
  if (heading) heading.focus({preventScroll: true});
  if (step === 'descargar') {
    buildPackage()
      .then((pack) => { state.pack = pack; })
      .catch((e) => { console.error(e); state.pack = {error: e.message}; })
      .finally(() => {
        if (state.step !== 'descargar') return;
        renderMat();
        renderSheet();
      });
  }
};

/* ------------------------------------------------------------------- events */

document.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const {action} = el.dataset;
  const id = Number(el.dataset.id);

  if (action === 'pick-target') {
    $pickTarget.click();
  } else if (action === 'load-sample') {
    loadSample();
  } else if (action === 'select-target') {
    state.targetId = id;
    state.layerId = null;
    state.notice = null;
    if (state.step === 'probar') previewVersion += 1;
    if (state.step !== 'imagenes') {
      const target = activeTarget();
      state.layerId = target.layers.length ? target.layers[0].id : null;
    }
    render();
  } else if (action === 'remove-target') {
    removeTarget(state.targetId);
  } else if (action === 'go') {
    goToStep(el.dataset.step);
  } else if (action === 'add-layer') {
    const {type} = el.dataset;
    if (TYPES[type].accept) {
      pendingLayerType = type;
      $pickLayer.accept = TYPES[type].accept;
      $pickLayer.click();
    } else {
      addLayer(type);
    }
  } else if (action === 'select-layer') {
    selectLayer(id);
  } else if (action === 'remove-layer') {
    removeLayer(id);
  } else if (action === 'cover-target' || action === 'center-layer') {
    const layer = selectedLayer();
    if (!layer) return;
    layer.x = 0;
    layer.y = 0;
    if (action === 'cover-target') {
      // the smallest size that leaves no part of the target uncovered
      const target = activeTarget();
      layer.size = Math.max(1, (target.height / target.width) / layer.aspect);
      layer.rotation = 0;
      layer.z = 0;
    }
    syncLayer(layer);
  } else if (action === 'restart-preview') {
    restartPreview();
  } else if (action === 'download-zip') {
    downloadZip(el);
  } else if (action === 'download-mind') {
    downloadMind();
  }
});

$pickTarget.addEventListener('change', () => {
  if ($pickTarget.files.length) addTargets($pickTarget.files);
  $pickTarget.value = '';
});

$pickLayer.addEventListener('change', () => {
  const [file] = $pickLayer.files;
  $pickLayer.value = '';
  if (!file) return;
  const detected = typeOfFile(file);
  if (detected === 'gltf') {
    flash('Los modelos .gltf usan varios archivos. Conviértelo a .glb, que va en uno solo.', true);
  } else if (detected !== pendingLayerType) {
    flash(`${file.name} no sirve como ${TYPES[pendingLayerType].label.toLowerCase()}.`, true);
  } else {
    addLayer(pendingLayerType, file);
  }
});

const readField = (el) => {
  if (el.type === 'checkbox') return el.checked;
  if (el.type === 'range') return Number(el.value) / Number(el.dataset.scale || 1);
  return el.value;
};

document.addEventListener('input', (event) => {
  const el = event.target.closest('[data-field]');
  if (!el) return;
  const {scope, field} = el.dataset;
  if (scope === 'layer') {
    const layer = selectedLayer();
    if (!layer) return;
    layer[field] = readField(el);
    syncLayer(layer);
  } else if (scope === 'settings') {
    state.settings[field] = readField(el);
  }
});

document.addEventListener('change', (event) => {
  const el = event.target.closest('[data-field]');
  if (!el) return;
  const {scope, field} = el.dataset;
  if (scope === 'state') {
    state[field] = readField(el);
    if (field === 'showPoints') renderMat();
    if (field === 'previewMode') restartPreview();
  } else if (scope === 'settings' && state.step === 'probar') {
    restartPreview(); // a committed change of the start screen: show it
  } else if (scope === 'layer' && field === 'href') {
    const layer = selectedLayer();
    if (layer && layer.href.trim() && !normalizeLink(layer.href)) {
      flash('Ese enlace no se puede usar. Debe empezar con https://, tel: o mailto:.', true);
    }
  }
});

// dragging a layer on the mat
let drag = null;

$mat.addEventListener('pointerdown', (event) => {
  const el = event.target.closest('.layer');
  if (!el || event.button !== 0) return;
  const id = Number(el.dataset.layer);
  selectLayer(id);
  const layer = selectedLayer();
  const editor = $('#editor', $mat);
  if (!layer || !editor) return;
  drag = {
    el, layer, moved: false,
    startX: event.clientX, startY: event.clientY, x: layer.x, y: layer.y,
    unit: parseFloat(getComputedStyle(editor).getPropertyValue('--unit')),
  };
  el.setPointerCapture(event.pointerId);
});

$mat.addEventListener('pointermove', (event) => {
  if (!drag || !drag.el.hasPointerCapture(event.pointerId)) return;
  const dx = event.clientX - drag.startX;
  const dy = event.clientY - drag.startY;
  if (!drag.moved && Math.hypot(dx, dy) < 4) return; // a click, not a drag
  drag.moved = true;
  drag.el.classList.add('is-dragging');
  drag.layer.x = clamp(Math.round((drag.x + dx / drag.unit) * 100) / 100, -1.5, 1.5);
  drag.layer.y = clamp(Math.round((drag.y - dy / drag.unit) * 100) / 100, -1.5, 1.5);
  syncLayer(drag.layer);
});

$mat.addEventListener('lostpointercapture', () => {
  if (!drag) return;
  drag.el.classList.remove('is-dragging');
  if (drag.moved) announce('Contenido movido.');
  drag = null;
});

$mat.addEventListener('keydown', (event) => {
  const el = event.target.closest('.layer');
  if (!el) return;
  const moves = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1]};
  if (event.key === 'Delete' || event.key === 'Backspace') {
    event.preventDefault();
    removeLayer(Number(el.dataset.layer));
    return;
  }
  const move = moves[event.key];
  if (!move) return;
  event.preventDefault();
  selectLayer(Number(el.dataset.layer));
  const layer = selectedLayer();
  const step = event.shiftKey ? 0.1 : 0.01;
  layer.x = clamp(Math.round((layer.x + move[0] * step) * 100) / 100, -1.5, 1.5);
  layer.y = clamp(Math.round((layer.y + move[1] * step) * 100) / 100, -1.5, 1.5);
  syncLayer(layer);
  announce('Contenido movido.');
});

$mat.addEventListener('focusin', (event) => {
  const el = event.target.closest('.layer');
  if (el && !drag) selectLayer(Number(el.dataset.layer));
});

// dropping files on the mat: target images in the first step, content in the second
const hasFiles = (event) => event.dataTransfer && [...event.dataTransfer.types].includes('Files');

$mat.addEventListener('dragover', (event) => {
  if (!hasFiles(event) || state.step === 'probar' || state.step === 'descargar') return;
  event.preventDefault();
  $mat.classList.add('is-dragover');
});

$mat.addEventListener('dragleave', () => $mat.classList.remove('is-dragover'));

$mat.addEventListener('drop', (event) => {
  $mat.classList.remove('is-dragover');
  if (!hasFiles(event) || state.step === 'probar' || state.step === 'descargar') return;
  event.preventDefault();
  if (state.step === 'contenido' && activeTarget()) addLayerFiles(event.dataTransfer.files);
  else addTargets(event.dataTransfer.files);
});

// a file dropped next to the mat must not replace the page
window.addEventListener('dragover', (event) => { if (hasFiles(event)) event.preventDefault(); });
window.addEventListener('drop', (event) => { if (hasFiles(event)) event.preventDefault(); });

new ResizeObserver(layoutEditor).observe($mat);

render();
