import {FilesetResolver, FaceLandmarker} from "@mediapipe/tasks-vision";

// Must match the installed @mediapipe/tasks-vision version (checked at build time, see vite.config.*.js),
// because the wasm runtime is loaded separately from the javascript bundle.
export const MEDIAPIPE_VERSION = "1.2.3";

const DEFAULT_WASM_PATH = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const DEFAULT_MODEL_PATH = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

class FaceMeshHelper {
  // wasmPath / modelPath allow self-hosting the mediapipe runtime and model instead of loading them from CDN
  constructor({wasmPath = null, modelPath = null} = {}) {
    this.wasmPath = wasmPath || DEFAULT_WASM_PATH;
    this.modelPath = modelPath || DEFAULT_MODEL_PATH;
    this.faceLandmarker = null;
    this.lastTimestamp = -1;
  }

  async init() {
    const filesetResolver = await FilesetResolver.forVisionTasks(this.wasmPath);
    const createLandmarker = (delegate) => FaceLandmarker.createFromOptions(filesetResolver, {
      baseOptions: {
        modelAssetPath: this.modelPath,
        delegate,
      },
      outputFaceBlendshapes: true,
      // VIDEO mode tracks the face across frames, instead of running the (slower) face detector on every frame
      runningMode: "VIDEO",
      numFaces: 1
    });

    try {
      this.faceLandmarker = await createLandmarker("GPU");
    } catch (e) {
      console.warn("MindAR: mediapipe GPU delegate not available, falling back to CPU", e);
      this.faceLandmarker = await createLandmarker("CPU");
    }
  }

  async detect(input) {
    // mediapipe requires strictly increasing timestamps (in ms)
    const timestamp = Math.max(performance.now(), this.lastTimestamp + 1);
    this.lastTimestamp = timestamp;
    return this.faceLandmarker.detectForVideo(input, timestamp);
  }

  dispose() {
    if (this.faceLandmarker) {
      this.faceLandmarker.close();
      this.faceLandmarker = null;
    }
  }
}

export {
 FaceMeshHelper
}
