// Replaces the camera with a video stream of a still image, so the AR pipeline can be tested end-to-end
// in any browser (including headless ones) without a physical camera or special browser flags.

export const installFakeCamera = async (imageUrl, {width = 640, height = 480, imageWidth = 420} = {}) => {
  const img = new Image();
  img.src = imageUrl;
  await img.decode();
  const imageHeight = imageWidth * img.height / img.width;

  // Every camera request gets its own canvas, drawn until its track is stopped. (Some browsers only deliver
  // frames to the first capture of a canvas, so a single shared canvas would not survive stop() + start())
  const createCameraStream = () => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    let tick = 0;
    const draw = () => {
      ctx.fillStyle = '#888';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, (width - imageWidth) / 2, (height - imageHeight) / 2, imageWidth, imageHeight);
      // change one pixel on every frame, so the browser keeps emitting new video frames
      ctx.fillStyle = (tick++ % 2) ? '#000' : '#fff';
      ctx.fillRect(0, 0, 1, 1);
    };
    draw();

    const stream = canvas.captureStream(30);
    const timer = setInterval(() => {
      if (stream.getTracks().every((track) => track.readyState === 'ended')) {
        clearInterval(timer);
        return;
      }
      draw();
    }, 1000 / 30);
    return stream;
  };

  const mediaDevices = {
    getUserMedia: async () => createCameraStream(),
    enumerateDevices: async () => [],
  };
  Object.defineProperty(navigator, 'mediaDevices', {value: mediaDevices, configurable: true});
};

const state = {status: 'pending', step: 'init', detail: {}};
window.__mindarTest = state;

// records what the test is doing, so that a timeout can be diagnosed
export const step = (name) => {
  state.step = name;
};

export const pass = (detail = {}) => {
  if (state.status !== 'pending') return;
  state.detail = detail;
  state.status = 'pass';
};

export const fail = (error) => {
  if (state.status !== 'pending') return;
  // some browsers don't include the message in the stack
  const stack = (error && error.stack) ? String(error.stack).split(/\r?\n/).slice(0, 4).join(' | ') : '';
  state.detail = {error: String(error), stack};
  state.status = 'fail';
};

window.addEventListener('error', (e) => fail(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => fail(e.reason));

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// resolves with the number of times `count()` increased per second, measured over `duration` ms
export const measureRate = async (count, duration = 2000) => {
  const start = count();
  const startTime = performance.now();
  await sleep(duration);
  return Math.round((count() - start) / (performance.now() - startTime) * 1000 * 10) / 10;
};

// the lowest value of `read()` over a short period. Used to compare resource counters (e.g. gpu tensors)
// between two moments, ignoring what the frame in flight is holding temporarily
export const minOver = async (read, duration = 300) => {
  const startTime = performance.now();
  let min = read();
  while (performance.now() - startTime < duration) {
    await sleep(5);
    min = Math.min(min, read());
  }
  return min;
};

export const waitFor = async (condition, {timeout = 60000, message = 'condition'} = {}) => {
  const start = performance.now();
  while (!condition()) {
    if (performance.now() - start > timeout) throw new Error(`timeout waiting for ${message}`);
    await sleep(50);
  }
};
