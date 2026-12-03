// Shared camera helpers for the three.js and A-Frame integrations.

export const isCameraSupported = () => {
  return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
}

// Creates the <video> element that shows the camera feed behind the AR canvas.
export const createCameraVideo = (container) => {
  const video = document.createElement('video');

  // iOS Safari only plays a camera stream inline (instead of fullscreen, or not at all)
  // when the video is muted + playsinline. Setting the `muted` attribute after creation does
  // not update the property in every browser, so we set both.
  video.setAttribute('autoplay', '');
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.autoplay = true;
  video.muted = true;
  video.playsInline = true;

  video.style.position = 'absolute';
  video.style.top = '0px';
  video.style.left = '0px';
  video.style.zIndex = '-2';
  container.appendChild(video);
  return video;
}

// facingMode: 'user' | 'environment'. deviceId (optional) takes precedence.
export const buildCameraConstraints = ({facingMode, deviceId = null}) => {
  const video = {};
  if (deviceId) {
    video.deviceId = {exact: deviceId};
  } else {
    video.facingMode = facingMode;
  }
  return {audio: false, video};
}

export const CAMERA_START_CANCELLED = 'MindAR: stopped while the camera was starting';

// Attach a camera stream to the video. Resolves once the video dimensions are known.
// isCancelled: called after each asynchronous step. When it returns true (the application stopped in the
//   meantime), the camera is released again and the promise rejects with CAMERA_START_CANCELLED.
export const startCameraStream = async (video, constraints, isCancelled = () => false) => {
  const stream = await navigator.mediaDevices.getUserMedia(constraints);
  const cancelIfNeeded = () => {
    if (!isCancelled()) return;
    stream.getTracks().forEach((track) => track.stop());
    throw new Error(CAMERA_START_CANCELLED);
  };
  cancelIfNeeded();

  const metadataLoaded = new Promise((resolve, reject) => {
    video.addEventListener('loadedmetadata', () => resolve(), {once: true});
    video.addEventListener('error', () => reject(video.error || new Error('video error')), {once: true});
  });
  video.srcObject = stream;

  // The autoplay attribute is normally enough, but an explicit play() right away makes the start reliable
  // on iOS / WebKit. It may reject under strict autoplay policies: the stream then plays through autoplay.
  const played = video.play();
  if (played && played.catch) played.catch(() => {});

  try {
    await metadataLoaded;
  } catch (e) {
    stream.getTracks().forEach((track) => track.stop());
    throw e;
  }
  cancelIfNeeded();

  video.setAttribute('width', video.videoWidth);
  video.setAttribute('height', video.videoHeight);
  return stream;
}

export const stopCameraStream = (video) => {
  if (!video) return;
  const stream = video.srcObject;
  if (stream && stream.getTracks) {
    stream.getTracks().forEach((track) => track.stop());
  }
  video.srcObject = null;
  video.remove();
}
