// Frame pacing for the processing loops.
//
// For <video> inputs we wait for the next *new* video frame (requestVideoFrameCallback).
// A camera usually delivers 30fps while phone displays refresh at 60-120Hz, so pacing on
// requestAnimationFrame would run the whole detection/tracking pipeline 2-4 times on the
// very same camera frame, wasting GPU time and battery.

// If no new video frame arrives within this time (e.g. video paused, or a browser quirk),
// fall back to requestAnimationFrame so the loop never stalls.
const VIDEO_FRAME_TIMEOUT = 150;

export const supportsVideoFrameCallback = (input) => {
  return !!input && typeof input.requestVideoFrameCallback === 'function';
}

export const nextFrame = (input) => {
  return new Promise((resolve) => {
    if (!supportsVideoFrameCallback(input)) {
      requestAnimationFrame(() => resolve());
      return;
    }

    let done = false;
    let timer = null;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve();
    };

    const handle = input.requestVideoFrameCallback(finish);
    timer = setTimeout(() => {
      if (done) return;
      if (typeof input.cancelVideoFrameCallback === 'function') {
        input.cancelVideoFrameCallback(handle);
      }
      // requestAnimationFrame doesn't fire in hidden tabs, so we stay idle in background
      requestAnimationFrame(finish);
    }, VIDEO_FRAME_TIMEOUT);
  });
}
