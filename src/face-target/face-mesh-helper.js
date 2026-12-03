import {FilesetResolver, FaceLandmarker} from "@mediapipe/tasks-vision";

// Must match the installed @mediapipe/tasks-vision version (checked at build time, see vite.config.*.js),
// because the wasm runtime is loaded separately from the javascript bundle.
export const MEDIAPIPE_VERSION = "1.2.3";

const DEFAULT_WASM_PATH = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const DEFAULT_MODEL_PATH = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

// Landmarks are normalized by the image size: they stay close to [0, 1], also for a face partly outside the image.
const MAX_LANDMARK_VALUE = 10;
const MIN_FACE_EXTENT = 1e-4;

// A mediapipe graph that reported an error stays unusable, so it is replaced. Limited, in case it keeps failing.
const MAX_CONSECUTIVE_RESTARTS = 3;

// On some GPUs (seen on the Adreno 830, Chrome for Android) the GPU delegate reports no error, but returns
// garbage: huge or NaN coordinates. Such a result must never reach the application.
const isPlausible = (results) => {
  const faces = results.faceLandmarks;
  if (!faces || faces.length === 0) return true;

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const {x, y, z} of faces[0]) {
    // written so that NaN fails too
    if (!(Math.abs(x) <= MAX_LANDMARK_VALUE && Math.abs(y) <= MAX_LANDMARK_VALUE && Math.abs(z) <= MAX_LANDMARK_VALUE)) {
      return false;
    }
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return (maxX - minX) > MIN_FACE_EXTENT && (maxY - minY) > MIN_FACE_EXTENT;
};

// Remembered for the lifetime of the page, so that only the first start pays for finding it out.
let gpuDelegateBroken = false;

class FaceMeshHelper {
  // wasmPath / modelPath allow self-hosting the mediapipe runtime and model instead of loading them from CDN
  constructor({wasmPath = null, modelPath = null} = {}) {
    this.wasmPath = wasmPath || DEFAULT_WASM_PATH;
    this.modelPath = modelPath || DEFAULT_MODEL_PATH;
    this.filesetResolver = null;
    this.faceLandmarker = null;
    this.delegate = null; // the one in use: "GPU" or "CPU"
    this.lastTimestamp = -1;
    this.consecutiveRestarts = 0;
    this.disposed = false;
  }

  async init() {
    this.filesetResolver = await FilesetResolver.forVisionTasks(this.wasmPath);

    if (!gpuDelegateBroken) {
      try {
        await this._createLandmarker("GPU");
        return;
      } catch (e) {
        if (this.disposed) throw e;
        console.warn("MindAR: mediapipe GPU delegate not available, falling back to CPU", e);
      }
    }
    await this._createLandmarker("CPU");
  }

  // The GPU delegate is preferred. When it turns out not to work (see isPlausible), the helper switches to the
  // CPU delegate and repeats the detection, so the caller only notices a slower first frame.
  async detect(input) {
    if (this.delegate === "GPU") {
      let reason;
      try {
        const results = this._detect(input);
        if (isPlausible(results)) return results;
        reason = "it returned implausible landmarks";
      } catch (e) {
        reason = e;
      }
      gpuDelegateBroken = true;
      console.warn("MindAR: the mediapipe GPU delegate does not work on this device, switching to CPU:", reason);
      await this._createLandmarker("CPU");
    }

    let results;
    try {
      results = this._detect(input);
    } catch (e) {
      if (this.consecutiveRestarts < MAX_CONSECUTIVE_RESTARTS) {
        this.consecutiveRestarts += 1;
        await this._createLandmarker("CPU");
      }
      throw e;
    }
    this.consecutiveRestarts = 0;
    return isPlausible(results) ? results : {...results, faceLandmarks: [], faceBlendshapes: []};
  }

  dispose() {
    this.disposed = true;
    this._closeLandmarker();
  }

  async _createLandmarker(delegate) {
    this._closeLandmarker();
    const faceLandmarker = await FaceLandmarker.createFromOptions(this.filesetResolver, {
      baseOptions: {
        modelAssetPath: this.modelPath,
        delegate,
      },
      outputFaceBlendshapes: true,
      // VIDEO mode tracks the face across frames, instead of running the (slower) face detector on every frame
      runningMode: "VIDEO",
      numFaces: 1
    });
    if (this.disposed) { // disposed while the model was loading
      faceLandmarker.close();
      throw new Error("MindAR: face mesh helper was disposed");
    }
    this.faceLandmarker = faceLandmarker;
    this.delegate = delegate;
  }

  _closeLandmarker() {
    if (!this.faceLandmarker) return;
    try {
      this.faceLandmarker.close();
    } catch (e) {
      // a graph that failed may fail to close too
    }
    this.faceLandmarker = null;
    this.delegate = null;
  }

  _detect(input) {
    // mediapipe requires strictly increasing timestamps (in ms)
    const timestamp = Math.max(performance.now(), this.lastTimestamp + 1);
    this.lastTimestamp = timestamp;
    return this.faceLandmarker.detectForVideo(input, timestamp);
  }
}

export {
 FaceMeshHelper
}
