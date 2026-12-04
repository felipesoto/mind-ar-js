import {CompilerBase} from './compiler-base.js'
import CompilerWorker  from "./compiler.worker.js?worker&inline";

export class Compiler extends CompilerBase {
  createProcessCanvas(img) {
    const processCanvas = document.createElement('canvas');
    processCanvas.width = img.width;
    processCanvas.height = img.height;
    return processCanvas;
  }

  compileTrack({progressCallback, targetImages, basePercent}) {
    return new Promise((resolve, reject) => {
      const worker = new CompilerWorker();
      worker.onmessage = (e) => {
        if (e.data.type === 'progress') {
          progressCallback(basePercent + e.data.percent * basePercent/100);
        } else if (e.data.type === 'compileDone') {
          worker.terminate(); // one worker per compilation: without this, every compilation left a worker behind
          resolve(e.data.list);
        }
      };
      worker.onerror = (e) => {
        worker.terminate();
        reject(new Error(`MindAR: failed to compile the tracking data (${e.message || 'worker error'})`));
      };
      worker.postMessage({ type: 'compile', targetImages });
    });
  }
}
