import { Scene, WebGLRenderer, PerspectiveCamera, SRGBColorSpace, Mesh, MeshStandardMaterial, Group } from "three";
//import { CSS3DRenderer } from '../libs/CSS3DRenderer.js';
import {CSS3DRenderer} from 'three/addons/renderers/CSS3DRenderer.js'
import { Controller } from "./controller.js";
import { UI } from "../ui/ui.js";
import {BufferGeometry,BufferAttribute} from "three";
import { isCameraSupported, createCameraVideo, buildCameraConstraints, startCameraStream, stopCameraStream } from "../libs/camera.js";
const THREE={BufferGeometry,BufferAttribute};

// Rendering above 2x device pixel ratio costs a lot of fill rate on phones (many are 3x or more)
// for very little visual gain. Use renderer.setPixelRatio() after construction to override.
const MAX_PIXEL_RATIO = 2;

export class MindARThree {
  constructor({container, uiLoading="yes", uiScanning="yes", uiError="yes", filterMinCF=null, filterBeta=null,
    userDeviceId = null, environmentDeviceId = null, disableFaceMirror = false,
    wasmPath = null, modelPath = null,
  }) {
    this.container = container;
    this.ui = new UI({ uiLoading, uiScanning, uiError });

    this.controller = new Controller({
      filterMinCF: filterMinCF,
      filterBeta: filterBeta,
      wasmPath,
      modelPath,
    });
    this.disableFaceMirror = disableFaceMirror;
    this.scene = new Scene();
    this.cssScene = new Scene();
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true });
    this.cssRenderer = new CSS3DRenderer({ antialias: true });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    this.camera = new PerspectiveCamera();
    this.userDeviceId = userDeviceId;
    this.environmentDeviceId = environmentDeviceId;

    this.anchors = [];
    this.faceMeshes = [];

    this.latestEstimate = null;

    this.container.appendChild(this.renderer.domElement);
    this.container.appendChild(this.cssRenderer.domElement);

    this.shouldFaceUser = true;
    this.video = null;

    this._onResize = this._resize.bind(this);
    window.addEventListener('resize', this._onResize);
  }

  async start() {
    this.ui.showLoading();
    try {
      await this._startVideo();
      await this._startAR();
    } finally {
      this.ui.hideLoading();
    }
  }

  stop() {
    this.controller.stopProcessVideo();
    this.latestEstimate = null;
    // nothing is tracked anymore
    this.anchors.forEach((anchor) => {
      if (anchor.css) {
        anchor.group.children.forEach((obj) => {
          obj.element.style.visibility = "hidden";
        });
      } else {
        anchor.group.visible = false;
      }
    });
    this.faceMeshes.forEach((faceMesh) => {
      faceMesh.visible = false;
    });
    if (this.video) {
      this.video.removeEventListener('resize', this._onResize);
      stopCameraStream(this.video);
      this.video = null;
    }
  }

  switchCamera() {
    this.shouldFaceUser = !this.shouldFaceUser;
    this.stop();
    return this.start();
  }

  addFaceMesh() {
    const faceGeometry = this.controller.createThreeFaceGeometry(THREE);
    const faceMesh = new Mesh(faceGeometry, new MeshStandardMaterial({ color: 0xffffff }));
    faceMesh.visible = false;
    faceMesh.matrixAutoUpdate = false;
    this.faceMeshes.push(faceMesh);
    return faceMesh;
  }

  addAnchor(landmarkIndex) {
    const group = new Group();
    group.matrixAutoUpdate = false;
    const anchor = { group, landmarkIndex, css: false };
    this.anchors.push(anchor);
    this.scene.add(group);
    return anchor;
  }

  addCSSAnchor(landmarkIndex) {
    const group = new Group();
    group.matrixAutoUpdate = false;
    const anchor = { group, landmarkIndex, css: true };
    this.anchors.push(anchor);
    this.cssScene.add(group);
    return anchor;
  }

  getLatestEstimate() {
    return this.latestEstimate;
  }

  async _startVideo() {
    if (!isCameraSupported()) {
      this.ui.showCompatibility();
      throw new Error("MindAR: camera access (getUserMedia) is not available. A secure context (https) is required.");
    }

    const video = createCameraVideo(this.container);
    this.video = video;

    const constraints = buildCameraConstraints(this.shouldFaceUser
      ? {facingMode: 'user', deviceId: this.userDeviceId}
      : {facingMode: 'environment', deviceId: this.environmentDeviceId});

    try {
      await startCameraStream(video, constraints, () => this.video !== video);
    } catch (err) {
      if (this.video === video) { // otherwise: stop() was called while the camera was starting
        console.log("getUserMedia error", err);
        stopCameraStream(video);
        this.video = null;
      }
      throw err;
    }

    // the video dimensions change after the window 'resize' event when a phone is rotated
    video.addEventListener('resize', this._onResize);
  }

  async _startAR() {
    const video = this.video;

    this.controller.onUpdate = ({ hasFace, estimateResult }) => {
      for (let i = 0; i < this.anchors.length; i++) {
        if (this.anchors[i].css) {
          this.anchors[i].group.children.forEach((obj) => {
            obj.element.style.visibility = hasFace ? "visible" : "hidden";
          });
        } else {
          this.anchors[i].group.visible = hasFace;
        }
      }
      for (let i = 0; i < this.faceMeshes.length; i++) {
        this.faceMeshes[i].visible = hasFace;
      }

      if (hasFace) {
        const { metricLandmarks, faceMatrix, faceScale, blendshapes} = estimateResult;
        this.latestEstimate = estimateResult;

        for (let i = 0; i < this.anchors.length; i++) {
          const landmarkIndex = this.anchors[i].landmarkIndex;
          const landmarkMatrix = this.controller.getLandmarkMatrix(landmarkIndex);

          if (this.anchors[i].css) {
            const cssScale = 0.001;

            const scaledElements = [
              cssScale * landmarkMatrix[0], cssScale * landmarkMatrix[1], landmarkMatrix[2], landmarkMatrix[3],
              cssScale * landmarkMatrix[4], cssScale * landmarkMatrix[5], landmarkMatrix[6], landmarkMatrix[7],
              cssScale * landmarkMatrix[8], cssScale * landmarkMatrix[9], landmarkMatrix[10], landmarkMatrix[11],
              cssScale * landmarkMatrix[12], cssScale * landmarkMatrix[13], landmarkMatrix[14], landmarkMatrix[15]
            ]
            this.anchors[i].group.matrix.set(...scaledElements);
          } else {
            this.anchors[i].group.matrix.set(...landmarkMatrix);
          }
        }
        for (let i = 0; i < this.faceMeshes.length; i++) {
          this.faceMeshes[i].matrix.set(...faceMatrix);
        }
      } else {
        this.latestEstimate = null;
      }
    }
    this._resize();

    const flipFace = this.shouldFaceUser && !this.disableFaceMirror;

    await this.controller.setup(flipFace);
    if (this.video !== video) return; // stopped while loading
    await this.controller.dummyRun(video);

    this._resize();
    this.controller.processVideo(video);
  }

  _resize() {
    const { renderer, cssRenderer, camera, container, video } = this;
    if (!video) return;

    if (true) { // only needed if video dimension updated (e.g. when mobile orientation changes)
      this.video.setAttribute('width', this.video.videoWidth);
      this.video.setAttribute('height', this.video.videoHeight);
      this.controller.onInputResized(video);

      const { fov, aspect, near, far } = this.controller.getCameraParams();
      this.camera.fov = fov;
      this.camera.aspect = aspect;
      this.camera.near = near;
      this.camera.far = far;
      this.camera.updateProjectionMatrix();

      this.renderer.setSize(this.video.videoWidth, this.video.videoHeight);
      this.cssRenderer.setSize(this.video.videoWidth, this.video.videoHeight);
    }

    let vw, vh; // display css width, height
    const videoRatio = video.videoWidth / video.videoHeight;
    const containerRatio = container.clientWidth / container.clientHeight;
    if (videoRatio > containerRatio) {
      vh = container.clientHeight;
      vw = vh * videoRatio;
    } else {
      vw = container.clientWidth;
      vh = vw / videoRatio;
    }

    video.style.top = (-(vh - container.clientHeight) / 2) + "px";
    video.style.left = (-(vw - container.clientWidth) / 2) + "px";
    video.style.width = vw + "px";
    video.style.height = vh + "px";

    if (this.shouldFaceUser && !this.disableFaceMirror) {
      video.style.transform = 'scaleX(-1)';
    } else {
      video.style.transform = 'scaleX(1)';
    }

    const canvas = renderer.domElement;
    const cssCanvas = cssRenderer.domElement;

    canvas.style.position = 'absolute';
    canvas.style.top = video.style.top;
    canvas.style.left = video.style.left;
    canvas.style.width = video.style.width;
    canvas.style.height = video.style.height;

    cssCanvas.style.position = 'absolute';
    cssCanvas.style.top = video.style.top;
    cssCanvas.style.left = video.style.left;
    // cannot set style width for cssCanvas, because that is also used as renderer size
    //cssCanvas.style.width = video.style.width;
    //cssCanvas.style.height = video.style.height;
    cssCanvas.style.transformOrigin = "top left";
    cssCanvas.style.transform = 'scale(' + (vw / parseFloat(cssCanvas.style.width)) + ',' + (vh / parseFloat(cssCanvas.style.height)) + ')';
  }
}

if (!window.MINDAR) {
  window.MINDAR = {};
}
if (!window.MINDAR.FACE) {
  window.MINDAR.FACE = {};
}

window.MINDAR.FACE.MindARThree = MindARThree;
//window.MINDAR.FACE.THREE = THREE;
