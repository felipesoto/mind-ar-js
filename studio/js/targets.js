// Target images: loading, compiling (with the MindAR compiler) and quality analysis.
import {Compiler} from '../../dist/mindar-image.prod.js';

// Camera frames are ~640x480: a target larger than this adds compile time and file size, not accuracy.
export const MAX_SIDE = 1024;
export const MIN_SIDE = 240;

const loadBitmap = async (file) => {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file);
    } catch (e) { /* fall through to <img> (e.g. svg) */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
};

const canvasToBlob = (canvas, type, quality) => new Promise((resolve, reject) => {
  canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('No se pudo exportar la imagen')), type, quality);
});

// Reads an image file and prepares it as a target: flattened on white (print has no transparency)
// and reduced to MAX_SIDE. Returns the canvas the compiler will read, and a jpeg copy for the package.
export const prepareTargetImage = async (file) => {
  let source;
  try {
    source = await loadBitmap(file);
  } catch (e) {
    throw new Error('El navegador no pudo abrir este archivo como imagen. Usa JPG o PNG.');
  }
  const originalWidth = source.width;
  const originalHeight = source.height;
  if (!originalWidth || !originalHeight) throw new Error('La imagen está vacía.');

  const ratio = Math.min(1, MAX_SIDE / Math.max(originalWidth, originalHeight));
  const width = Math.max(1, Math.round(originalWidth * ratio));
  const height = Math.max(1, Math.round(originalHeight * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', {willReadFrequently: true});
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);
  if (source.close) source.close();

  const blob = await canvasToBlob(canvas, 'image/jpeg', 0.9);
  return {canvas, width, height, originalWidth, originalHeight, blob, url: URL.createObjectURL(blob)};
};

// One image at a time: the compiler uses the gpu, and parallel runs only compete for it.
let queue = Promise.resolve();

// Resolves with the compiled data of one target: {targetImage: {width, height}, trackingData, matchingData}
export const compileTarget = (canvas, onProgress = () => {}) => {
  const run = async () => {
    const compiler = new Compiler();
    const [data] = await compiler.compileImageTargets([canvas], (percent) => onProgress(Math.min(100, percent)));
    return {
      targetImage: {width: data.targetImage.width, height: data.targetImage.height},
      trackingData: data.trackingData,
      matchingData: data.matchingData,
    };
  };
  const result = queue.then(run);
  queue = result.catch(() => {});
  return result;
};

// The .mind file with the given compiled targets, in order (target index = position in the list).
export const buildMindFile = (compiledList) => {
  const compiler = new Compiler();
  compiler.data = compiledList;
  return compiler.exportData();
};

const GRID = 6;

// Quality of a compiled target, from what the tracker will really use:
//  - detail:   feature points found for detection (the first sighting of the image)
//  - coverage: how evenly those points are spread over the image
//  - tracking: points the tracker can follow once the image was detected
// Each is 0..1; `score` is 0..100.
export const analyzeTarget = (compiled) => {
  const {matchingData, trackingData, targetImage} = compiled;
  const cols = targetImage.width >= targetImage.height ? GRID : Math.max(3, Math.round(GRID * targetImage.width / targetImage.height));
  const rows = targetImage.height >= targetImage.width ? GRID : Math.max(3, Math.round(GRID * targetImage.height / targetImage.width));
  const cells = new Uint16Array(cols * rows);

  const detectionPoints = []; // normalized 0..1, for drawing
  let detectionCount = 0;
  matchingData.forEach((keyframe, index) => {
    const points = [...keyframe.maximaPoints, ...keyframe.minimaPoints];
    detectionCount += points.length;
    points.forEach((p) => {
      const nx = p.x / keyframe.width;
      const ny = p.y / keyframe.height;
      const cx = Math.min(cols - 1, Math.max(0, Math.floor(nx * cols)));
      const cy = Math.min(rows - 1, Math.max(0, Math.floor(ny * rows)));
      cells[cy * cols + cx] += 1;
      if (index === 0) detectionPoints.push({x: nx, y: ny, size: p.scale});
    });
  });
  const perKeyframe = detectionCount / Math.max(1, matchingData.length);

  // the tracker follows the points of the smallest tracking image
  const trackingFrame = trackingData[trackingData.length - 1];
  const trackingPoints = trackingFrame.points.map((p) => ({x: p.x / trackingFrame.width, y: p.y / trackingFrame.height}));
  const trackingCells = new Uint16Array(cols * rows);
  trackingPoints.forEach((p) => {
    const cx = Math.min(cols - 1, Math.max(0, Math.floor(p.x * cols)));
    const cy = Math.min(rows - 1, Math.max(0, Math.floor(p.y * rows)));
    trackingCells[cy * cols + cx] += 1;
  });

  // a cell is weak when detection has almost nothing to hold on to there
  const weakThreshold = Math.max(2, Math.round(detectionCount / cells.length * 0.15));
  const weakCells = [];
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] < weakThreshold) weakCells.push({col: i % cols, row: Math.floor(i / cols)});
  }

  // Calibrated with the example targets of MindAR: the illustrated ones (raccoon, bear) give ~250 detection
  // points per scale and ~25 tracking points; a flat logo gives under 10 and none.
  const detail = Math.min(1, perKeyframe / 220);
  const coverage = 1 - weakCells.length / cells.length;
  const tracking = Math.min(1, trackingPoints.length / 30);
  const score = Math.round(100 * (0.4 * detail + 0.3 * coverage + 0.3 * tracking));

  return {
    score, detail, coverage, tracking,
    detectionCount, perKeyframe: Math.round(perKeyframe), trackingCount: trackingPoints.length,
    keyframes: matchingData.length,
    cols, rows, weakCells, detectionPoints, trackingPoints,
  };
};

export const qualityLevel = (score) => {
  if (score >= 80) return {id: 'excelente', label: 'Excelente', summary: 'Se detecta rápido y el contenido se mantiene estable.'};
  if (score >= 62) return {id: 'buena', label: 'Buena', summary: 'Funciona bien con buena luz.'};
  if (score >= 42) return {id: 'aceptable', label: 'Aceptable', summary: 'Funciona, pero puede tardar en detectarse o temblar.'};
  return {id: 'debil', label: 'Débil', summary: 'Es probable que no se detecte. Conviene cambiar la imagen.'};
};

// Plain-language advice for the weak spots of a target.
export const qualityTips = (target) => {
  const {quality, originalWidth, originalHeight, width, height} = target;
  const tips = [];
  if (Math.min(originalWidth, originalHeight) < MIN_SIDE) {
    tips.push(`La imagen es pequeña (${originalWidth} × ${originalHeight} px). Usa una de al menos 500 px por lado.`);
  }
  if (quality.detail < 0.45) {
    tips.push('Tiene poco detalle. Las fotos, ilustraciones y texturas funcionan mejor que los logos planos o los fondos lisos.');
  }
  if (quality.coverage < 0.7) {
    tips.push('Hay zonas vacías (marcadas con rayas). Llena esos espacios con texto, dibujos o un patrón, o recorta la imagen.');
  }
  if (quality.tracking < 0.45) {
    tips.push('Falta contraste. Los bordes definidos entre claros y oscuros ayudan a que el contenido no tiemble.');
  }
  const aspect = Math.max(width, height) / Math.min(width, height);
  if (aspect > 2.5) {
    tips.push('Es muy alargada. Las imágenes más cercanas a un cuadrado o una tarjeta se siguen mejor.');
  }
  return tips;
};
