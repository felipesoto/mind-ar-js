import { Matrix4, Vector3, Quaternion, Scene, WebGLRenderer, PerspectiveCamera, Group, SRGBColorSpace } from "three";
import { memory, env, engine, backend, getBackend, ready } from '@tensorflow/tfjs-core';
//import { CSS3DRenderer } from '../libs/CSS3DRenderer.js';
import {CSS3DRenderer} from 'three/addons/renderers/CSS3DRenderer.js'
import { Controller } from "./controller.js";
import { UI } from "../ui/ui.js";
import { isCameraSupported, createCameraVideo, buildCameraConstraints, startCameraStream, stopCameraStream } from "../libs/camera.js";

// Rendering above 2x device pixel ratio costs a lot of fill rate on phones (many are 3x or more)
// for very little visual gain. Use renderer.setPixelRatio() after construction to override.
const MAX_PIXEL_RATIO = 2;

const cssScaleDownMatrix = new Matrix4();
cssScaleDownMatrix.compose(new Vector3(), new Quaternion(), new Vector3(0.001, 0.001, 0.001));

const invisibleMatrix = new Matrix4().set(0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,1);

export class MindARThree {
  constructor({
    container, imageTargetSrc, maxTrack, uiLoading = "yes", uiScanning = "yes", uiError = "yes",
    filterMinCF = null, filterBeta = null, warmupTolerance = null, missTolerance = null,
    userDeviceId = null, environmentDeviceId = null
  }) {
    this.container = container;
    this.imageTargetSrc = imageTargetSrc;
    this.maxTrack = maxTrack;
    this.filterMinCF = filterMinCF;
    this.filterBeta = filterBeta;
    this.warmupTolerance = warmupTolerance;
    this.missTolerance = missTolerance;
    this.ui = new UI({ uiLoading, uiScanning, uiError });
    this.userDeviceId = userDeviceId;
    this.environmentDeviceId = environmentDeviceId;

    this.shouldFaceUser = false;

    this.scene = new Scene();
    this.cssScene = new Scene();
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true });
    this.cssRenderer = new CSS3DRenderer({ antialias: true });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    this.camera = new PerspectiveCamera();
    this.anchors = [];

    this.renderer.domElement.style.position = 'absolute';
    this.cssRenderer.domElement.style.position = 'absolute';
    this.container.appendChild(this.renderer.domElement);
    this.container.appendChild(this.cssRenderer.domElement);

    this.video = null;
    this.controller = null;

    this._onResize = this.resize.bind(this);
    window.addEventListener('resize', this._onResize);
  }

  async start() {
    this.ui.showLoading();
    try {
      await this._startVideo();
      await this._startAR();
    } catch (e) {
      this.ui.hideLoading();
      throw e;
    }
  }

  stop() {
    if (this.controller) {
      this.controller.dispose();
      this.controller = null;
    }
    if (this.video) {
      this.video.removeEventListener('resize', this._onResize);
      stopCameraStream(this.video);
      this.video = null;
    }

    // nothing is tracked anymore: hide the anchors, so that onTargetFound fires again after the next start()
    this.anchors.forEach((anchor) => {
      if (anchor.css) {
        anchor.group.children.forEach((obj) => {
          obj.element.style.visibility = "hidden";
        });
      } else {
        anchor.group.visible = false;
      }
      anchor.group.matrix = invisibleMatrix;
      if (anchor.visible) {
        anchor.visible = false;
        if (anchor.onTargetLost) anchor.onTargetLost();
      }
    });
    this.ui.hideScanning();
  }

  switchCamera() {
    this.shouldFaceUser = !this.shouldFaceUser;
    this.stop();
    return this.start();
  }

  addAnchor(targetIndex) {
    const group = new Group();
    group.visible = false;
    group.matrixAutoUpdate = false;
    const anchor = { group, targetIndex, onTargetFound: null, onTargetLost: null, onTargetUpdate: null, css: false, visible: false };
    this.anchors.push(anchor);
    this.scene.add(group);
    return anchor;
  }

  addCSSAnchor(targetIndex) {
    const group = new Group();
    group.visible = false;
    group.matrixAutoUpdate = false;
    const anchor = { group, targetIndex, onTargetFound: null, onTargetLost: null, onTargetUpdate: null, css: true, visible: false };
    this.anchors.push(anchor);
    this.cssScene.add(group);
    return anchor;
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

    const controller = new Controller({
      inputWidth: video.videoWidth,
      inputHeight: video.videoHeight,
      filterMinCF: this.filterMinCF,
      filterBeta: this.filterBeta,
      warmupTolerance: this.warmupTolerance,
      missTolerance: this.missTolerance,
      maxTrack: this.maxTrack,
      onUpdate: (data) => {
        if (data.type === 'updateMatrix') {
          const { targetIndex, worldMatrix } = data;

          for (let i = 0; i < this.anchors.length; i++) {
            if (this.anchors[i].targetIndex === targetIndex) {
              if (this.anchors[i].css) {
                this.anchors[i].group.children.forEach((obj) => {
                  obj.element.style.visibility = worldMatrix === null ? "hidden" : "visible";
                });
              } else {
                this.anchors[i].group.visible = worldMatrix !== null;
              }

              if (worldMatrix !== null) {
                let m = new Matrix4();
                m.elements = [...worldMatrix];
                m.multiply(this.postMatrixs[targetIndex]);
                if (this.anchors[i].css) {
                  m.multiply(cssScaleDownMatrix);
                }
                this.anchors[i].group.matrix = m;
              } else {
                this.anchors[i].group.matrix = invisibleMatrix;
              }

              if (this.anchors[i].visible && worldMatrix === null) {
                this.anchors[i].visible = false;
                if (this.anchors[i].onTargetLost) {
                  this.anchors[i].onTargetLost();
                }
              }

              if (!this.anchors[i].visible && worldMatrix !== null) {
                this.anchors[i].visible = true;
                if (this.anchors[i].onTargetFound) {
                  this.anchors[i].onTargetFound();
                }
              }
              
              if (this.anchors[i].onTargetUpdate) {
                this.anchors[i].onTargetUpdate();
              }
            }
          }

          let isAnyVisible = this.anchors.reduce((acc, anchor) => {
            return acc || anchor.visible;
          }, false);
          if (isAnyVisible) {
            this.ui.hideScanning();
          } else {
            this.ui.showScanning();
          }
        }
      }
    });

    this.controller = controller;

    this.resize();

    const { dimensions: imageTargetDimensions } = await controller.addImageTargets(this.imageTargetSrc);
    if (this.controller !== controller) return; // stopped while loading

    this.postMatrixs = [];
    for (let i = 0; i < imageTargetDimensions.length; i++) {
      const position = new Vector3();
      const quaternion = new Quaternion();
      const scale = new Vector3();
      const [markerWidth, markerHeight] = imageTargetDimensions[i];
      position.x = markerWidth / 2;
      position.y = markerWidth / 2 + (markerHeight - markerWidth) / 2;
      scale.x = markerWidth;
      scale.y = markerWidth;
      scale.z = markerWidth;
      const postMatrix = new Matrix4();
      postMatrix.compose(position, quaternion, scale);
      this.postMatrixs.push(postMatrix);
    }

    await controller.dummyRun(video);
    if (this.controller !== controller) return;
    this.ui.hideLoading();
    this.ui.showScanning();

    controller.processVideo(video);
  }

  resize() {
    const { renderer, cssRenderer, camera, container, video } = this;
    if (!video || !this.controller) return;

    this.video.setAttribute('width', this.video.videoWidth);
    this.video.setAttribute('height', this.video.videoHeight);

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

    const proj = this.controller.getProjectionMatrix();

    // TODO: move this logic to controller
    // Handle when phone is rotated, video width and height are swapped
    const inputRatio = this.controller.inputWidth / this.controller.inputHeight;
    let inputAdjust;
    if (inputRatio > containerRatio) {
      inputAdjust = this.video.width / this.controller.inputWidth;
    } else {
      inputAdjust = this.video.height / this.controller.inputHeight;
    }
    let videoDisplayHeight;
    let videoDisplayWidth;
    if (inputRatio > containerRatio) {
      videoDisplayHeight = container.clientHeight;
      videoDisplayHeight *= inputAdjust;
    } else {
      videoDisplayWidth = container.clientWidth;
      videoDisplayHeight = videoDisplayWidth / this.controller.inputWidth * this.controller.inputHeight;
      videoDisplayHeight *= inputAdjust;
    }
    let fovAdjust = container.clientHeight / videoDisplayHeight;

    // const fov = 2 * Math.atan(1 / proj[5] / vh * container.clientHeight) * 180 / Math.PI; // vertical fov
    const fov = 2 * Math.atan(1 / proj[5] * fovAdjust) * 180 / Math.PI; // vertical fov
    const near = proj[14] / (proj[10] - 1.0);
    const far = proj[14] / (proj[10] + 1.0);
    const ratio = proj[5] / proj[0]; // (r-l) / (t-b)

    camera.fov = fov;
    camera.near = near;
    camera.far = far;
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();

    video.style.top = (-(vh - container.clientHeight) / 2) + "px";
    video.style.left = (-(vw - container.clientWidth) / 2) + "px";
    video.style.width = vw + "px";
    video.style.height = vh + "px";

    const canvas = renderer.domElement;
    const cssCanvas = cssRenderer.domElement;

    canvas.style.position = 'absolute';
    canvas.style.left = 0;
    canvas.style.top = 0;
    canvas.style.width = container.clientWidth + 'px';
    canvas.style.height = container.clientHeight + 'px';

    cssCanvas.style.position = 'absolute';
    cssCanvas.style.left = 0;
    cssCanvas.style.top = 0;
    cssCanvas.style.width = container.clientWidth + 'px';
    cssCanvas.style.height = container.clientHeight + 'px';

    renderer.setSize(container.clientWidth, container.clientHeight);
    cssRenderer.setSize(container.clientWidth, container.clientHeight);
  }
}

if (!window.MINDAR) {
  window.MINDAR = {};
}
if (!window.MINDAR.IMAGE) {
  window.MINDAR.IMAGE = {};
}

window.MINDAR.IMAGE.MindARThree = MindARThree;
// debugging handles for the tensorflowjs gpu engine (e.g. MINDAR.IMAGE.tf.memory()).
// Only a few functions are exposed: exporting the whole tfjs namespace would prevent tree-shaking it.
window.MINDAR.IMAGE.tf = { memory, env, engine, backend, getBackend, ready };
