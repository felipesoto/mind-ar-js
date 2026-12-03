// ref: https://github.com/google/mediapipe/blob/master/mediapipe/modules/face_geometry/libs/geometry_pipeline.cc#L72-L290
//
import {positions as canonicalMetricLandmarks, landmarkBasis} from "./face-data.js";

const landmarkWeights = [];
for (let i = 0; i < canonicalMetricLandmarks.length; i++) {
  landmarkWeights[i] = 0;
}
landmarkBasis.forEach(([index, w]) => {
  landmarkWeights[index] = w;
});

const sqrtWeights = [];
for (let i = 0; i < landmarkWeights.length; i++) {
  sqrtWeights[i] = Math.sqrt(landmarkWeights[i]); 
}

let leftMostLandmarkIndex = 0;
let rightMostLandmarkIndex = 0;
for (let i = 0; i < canonicalMetricLandmarks.length; i++) {
  if (canonicalMetricLandmarks[i][0] < canonicalMetricLandmarks[leftMostLandmarkIndex][0]) {
    leftMostLandmarkIndex = i;
  }
  if (canonicalMetricLandmarks[i][0] > canonicalMetricLandmarks[rightMostLandmarkIndex][0]) {
    rightMostLandmarkIndex = i;
  }
}

class Estimator {
  constructor(input) {
    const near = 1;
    const far = 10000;
    const frameHeight = input.height;
    const frameWidth = input.width;
    const focalLength = frameWidth;
    const fov = 2 * Math.atan(frameHeight / (2 * focalLength));
    const nearHeight = 2 * near * Math.tan(0.5 * fov);
    const nearWidth = frameWidth * nearHeight / frameHeight;

    this.near = near;
    this.far = far; 
    this.frameHeight = frameHeight;
    this.frameWidth = frameWidth;
    this.focalLength = focalLength;
    this.fov = fov;
    this.left = -0.5 * nearWidth;
    this.right = 0.5 * nearWidth;
    this.bottom = -0.5 * nearHeight;
    this.top = 0.5 * nearHeight;
    this.focalLength = focalLength;
    this.center = [frameWidth/2, frameHeight/2];
    //console.log("new estimator", this);
  }

  estimate(landmarks) {
    landmarks = landmarks.slice(0, canonicalMetricLandmarks.length); // in new mediapipe version, there is 10 extra landmarks for iris (which we don't have in canonical model)

    //console.log("landmarks", landmarks);
    const screenLandmarks = this._projectToScreen(landmarks);
    //console.log("screenLandmarks", screenLandmarks);

    let intermediateLandmarks = this._cloneLandmarks(screenLandmarks);
    this._changeHandedness(intermediateLandmarks);

    const depthOffset = screenLandmarks.reduce((a, l) => {
      return a + l[2];
    }, 0) / screenLandmarks.length;

    const firstIterationScale = this._estimateScale(intermediateLandmarks);

    intermediateLandmarks = this._cloneLandmarks(screenLandmarks);
    this._moveAndRescaleZ(depthOffset, firstIterationScale, intermediateLandmarks);
    this._unprojectScreen(intermediateLandmarks)
    this._changeHandedness(intermediateLandmarks);

    const secondIterationScale = this._estimateScale(intermediateLandmarks);
    //console.log("estimator secondIterationScale", secondIterationScale);

    let metricLandmarks = this._cloneLandmarks(screenLandmarks);
    const totalScale = firstIterationScale * secondIterationScale;
    this._moveAndRescaleZ(depthOffset, totalScale, metricLandmarks);
    this._unprojectScreen(metricLandmarks);
    this._changeHandedness(metricLandmarks);

    // metricLandmarks = scale * rotation * (landmarks in the canonical face space) + translation
    const {rotation, scale, translation} = this._solveWeightedOrthogonal(canonicalMetricLandmarks, metricLandmarks, sqrtWeights);

    // move the landmarks to the canonical face space, with the inverse of the pose transform:
    //   rotation^T * (metricLandmark - translation) / scale
    const newMetricLandmarks = [];
    for (let l = 0; l < metricLandmarks.length; l++) {
      const d0 = metricLandmarks[l][0] - translation[0];
      const d1 = metricLandmarks[l][1] - translation[1];
      const d2 = metricLandmarks[l][2] - translation[2];
      newMetricLandmarks[l] = [
        (rotation[0][0] * d0 + rotation[1][0] * d1 + rotation[2][0] * d2) / scale,
        (rotation[0][1] * d0 + rotation[1][1] * d1 + rotation[2][1] * d2) / scale,
        (rotation[0][2] * d0 + rotation[1][2] * d1 + rotation[2][2] * d2) / scale,
      ];
    }

    // The face matrix is the rigid transform (no scale) that places newMetricLandmarks in front of a camera
    // with focal length = frame width, such that they project onto the detected landmarks.
    //
    // Previous versions solved it as a perspective-n-point problem (OpenCV solvePnP). That is not needed:
    // metricLandmarks are the detected landmarks unprojected with that same camera, and a perspective
    // projection does not change when a point is scaled, so
    //
    //   rotation * newMetricLandmark + translation / scale  ( = metricLandmark / scale )
    //
    // projects exactly onto the detected landmark, for every landmark. This is the pose with zero
    // reprojection error that solvePnP converged to (see testing/unit/face-estimator.test.mjs).
    const m = [
      rotation[0][0], rotation[0][1], rotation[0][2], translation[0] / scale,
      rotation[1][0], rotation[1][1], rotation[1][2], translation[1] / scale,
      rotation[2][0], rotation[2][1], rotation[2][2], translation[2] / scale,
      0, 0, 0, 1
    ];
    const faceScale = (newMetricLandmarks[rightMostLandmarkIndex][0] - newMetricLandmarks[leftMostLandmarkIndex][0]);

    return {metricLandmarks: newMetricLandmarks, faceMatrix: m, faceScale};
  }

  _estimateScale(landmarks) {
    return this._solveWeightedOrthogonal(canonicalMetricLandmarks, landmarks, sqrtWeights).scale;
  }

  // Orthogonal Procrustes solver: the similarity transform (rotation, uniform scale, translation) that best
  // maps sources to targets (weighted least squares)
  _solveWeightedOrthogonal(sources, targets, sqrtWeights) {
    const weightedSources = [];
    const weightedTargets = [];
    
    for (let i = 0; i < sources.length; i++) {
      weightedSources.push([sources[i][0] * sqrtWeights[i], sources[i][1] * sqrtWeights[i], sources[i][2] * sqrtWeights[i]]);
      weightedTargets.push([targets[i][0] * sqrtWeights[i], targets[i][1] * sqrtWeights[i], targets[i][2] * sqrtWeights[i]]);
    }
    const totalWeight = sqrtWeights.reduce((a, w) => a + w * w, 0);

    const twiceWeightedSources = [];
    for (let i = 0; i < weightedSources.length; i++) {
      twiceWeightedSources[i] = [
	weightedSources[i][0] * sqrtWeights[i],
	weightedSources[i][1] * sqrtWeights[i],
	weightedSources[i][2] * sqrtWeights[i],
      ]
    }
    const sourceCenterOfMass = [0,0,0];
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < twiceWeightedSources.length; i++) {
	sourceCenterOfMass[k] += twiceWeightedSources[i][k];
      }
      sourceCenterOfMass[k] /= totalWeight;
    }

    const centeredWeightedSources = [];
    for (let i = 0; i < twiceWeightedSources.length; i++) {
      centeredWeightedSources[i] = [];
      for (let k = 0; k < 3; k++) {
	centeredWeightedSources[i][k] = weightedSources[i][k] - sourceCenterOfMass[k] * sqrtWeights[i];
      }
    }

    const designMatrix = [[0,0,0],[0,0,0],[0,0,0]];
    for (let k = 0; k < 3; k++) {
      for (let l = 0; l < 3; l++) {
	for (let i = 0; i < weightedTargets.length; i++) {
	  designMatrix[k][l] += weightedTargets[i][k] * centeredWeightedSources[i][l];
	}
      }
    }
    //console.log("estimator design Matrix", designMatrix);

    const rotation = this._computeOptimalRotation(designMatrix);

    //console.log("estimator rotation", rotation);
    const scale = this._computeOptimalScale(centeredWeightedSources, weightedSources, weightedTargets, rotation);
    //console.log("estimator scale", scale);

    const rotationAndScale = [[],[],[]];
    for (let k = 0; k < 3; k++) {
      for (let l = 0; l < 3; l++) {
	rotationAndScale[k][l] = scale * rotation[k][l];
      }
    }

    const pointwiseDiffs = [];
    for (let l = 0; l < weightedSources.length; l++) {
      pointwiseDiffs[l] = [];
      for (let k = 0; k < 3; k++) {
	pointwiseDiffs[l][k] = weightedTargets[l][k];
	for (let i = 0; i < 3; i++) {
	  pointwiseDiffs[l][k] -= rotationAndScale[k][i] * weightedSources[l][i];
	}
      }
    }

    const weightedPointwiseDiffs = [];
    for (let l = 0; l < pointwiseDiffs.length; l++) {
      weightedPointwiseDiffs[l] = [];
      for (let k = 0; k < 3; k++) {
	weightedPointwiseDiffs[l][k] = pointwiseDiffs[l][k] * sqrtWeights[l]; 
      }
    }

    const translation = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < weightedPointwiseDiffs.length; i++) {
	translation[k] += weightedPointwiseDiffs[i][k];
      }
      translation[k] /= totalWeight;
    }

    // targets = scale * rotation * sources + translation
    return {rotation, scale, translation};
  }

  // The rotation closest to the design matrix: U * V^T, from its singular value decomposition U * S * V^T
  _computeOptimalRotation(designMatrix) {
    // One-sided Jacobi SVD: the columns of g are rotated until they are orthogonal to each other.
    // They converge to the columns of U * S, and v accumulates the rotations.
    const g = [designMatrix[0].slice(), designMatrix[1].slice(), designMatrix[2].slice()];
    const v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

    for (let sweep = 0; sweep < 60; sweep++) {
      let rotated = false;
      for (let p = 0; p < 2; p++) {
        for (let q = p + 1; q < 3; q++) {
          let alpha = 0, beta = 0, gamma = 0;
          for (let i = 0; i < 3; i++) {
            alpha += g[i][p] * g[i][p];
            beta += g[i][q] * g[i][q];
            gamma += g[i][p] * g[i][q];
          }
          if (gamma === 0 || Math.abs(gamma) <= 1e-15 * Math.sqrt(alpha * beta)) continue;
          rotated = true;

          const zeta = (beta - alpha) / (2 * gamma);
          const t = (zeta >= 0? 1: -1) / (Math.abs(zeta) + Math.sqrt(1 + zeta * zeta));
          const c = 1 / Math.sqrt(1 + t * t);
          const s = c * t;
          for (let i = 0; i < 3; i++) {
            const gp = g[i][p], gq = g[i][q];
            g[i][p] = c * gp - s * gq;
            g[i][q] = s * gp + c * gq;
            const vp = v[i][p], vq = v[i][q];
            v[i][p] = c * vp - s * vq;
            v[i][q] = s * vp + c * vq;
          }
        }
      }
      if (!rotated) break;
    }

    // singular values, and the columns of U
    const singularValues = [0, 0, 0];
    for (let j = 0; j < 3; j++) {
      singularValues[j] = Math.sqrt(g[0][j] * g[0][j] + g[1][j] * g[1][j] + g[2][j] * g[2][j]);
    }
    const u = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 3; i++) {
        u[i][j] = g[i][j] / singularValues[j];
      }
    }

    // The direction of the smallest singular value is the cross product of the other two. This is the same
    // column as above, except that it disallows a reflection (det = -1, as mediapipe does: v is a rotation,
    // so u has to be one too) and that it is still defined when the smallest singular value is zero.
    let k = 0;
    if (singularValues[1] < singularValues[k]) k = 1;
    if (singularValues[2] < singularValues[k]) k = 2;
    const a = (k + 1) % 3;
    const b = (k + 2) % 3;
    u[0][k] = u[1][a] * u[2][b] - u[2][a] * u[1][b];
    u[1][k] = u[2][a] * u[0][b] - u[0][a] * u[2][b];
    u[2][k] = u[0][a] * u[1][b] - u[1][a] * u[0][b];

    const rotation = [[0,0,0], [0,0,0], [0,0,0]];
    for (let i = 0; i < 3; i++) {
      for (let l = 0; l < 3; l++) {
        for (let j = 0; j < 3; j++) {
          rotation[i][l] += u[i][j] * v[l][j];
        }
      }
    }
    return rotation;
  }

  _computeOptimalScale(centeredWeightedSources, weightedSources, weightedTargets, rotation) {
    const rotatedCenteredWeightedSources = [];
    for (let l = 0; l < centeredWeightedSources.length; l++) {
      rotatedCenteredWeightedSources[l] = [];
      for (let k = 0; k < 3; k++) {
	rotatedCenteredWeightedSources[l][k] = 0;
	for (let i = 0; i < 3; i++) {
	  rotatedCenteredWeightedSources[l][k] += rotation[k][i] * centeredWeightedSources[l][i];
	}
      }
    }
    let numerator = 0;
    for (let l = 0; l < rotatedCenteredWeightedSources.length; l++) {
      for (let k = 0; k < 3; k++) {
	numerator += rotatedCenteredWeightedSources[l][k] * weightedTargets[l][k];
      }
    }
    let denominator = 0;
    for (let l = 0; l < centeredWeightedSources.length; l++) {
      for (let k = 0; k < 3; k++) {
	denominator += centeredWeightedSources[l][k] * weightedSources[l][k];
      }
    }
    const scale = numerator / denominator;
    return scale;
  }

  _projectToScreen(landmarks) {
    const ret = [];

    const xScale = this.right - this.left;
    const yScale = this.top - this.bottom;
    const xTranslation = this.left;
    const yTranslation = this.bottom;

    for (let i = 0; i < landmarks.length; i++) {
      ret.push([
	landmarks[i][0] * xScale + xTranslation,
	(1-landmarks[i][1]) * yScale + yTranslation,
	landmarks[i][2] * xScale
      ]);
    }
    return ret;
  }

  _cloneLandmarks(landmarks) {
    const ret = [];
    for (let i = 0; i < landmarks.length; i++) {
      ret[i] = [landmarks[i][0], landmarks[i][1], landmarks[i][2]];
    }
    return ret;
  }

  _changeHandedness(landmarks) {
    for (let i = 0; i < landmarks.length; i++) {
      landmarks[i][2] *= -1;
    }
  }

  _moveAndRescaleZ(depthOffset, scale, landmarks) {
    for (let k = 0; k < landmarks.length; k++) {
      landmarks[k][2] = (landmarks[k][2] - depthOffset + this.near) / scale;
    }
  }

  _unprojectScreen(landmarks) {
    for (let k = 0; k < landmarks.length; k++) {
      landmarks[k][0] = landmarks[k][0] * landmarks[k][2] / this.near;
      landmarks[k][1] = landmarks[k][1] * landmarks[k][2] / this.near;
    }
  }
}

export {
  Estimator
}
