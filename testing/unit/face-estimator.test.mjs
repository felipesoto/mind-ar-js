// Unit test of the face geometry estimator (src/face-target/face-geometry/estimator.js):  npm run test:unit
//
// Before v1.3.0 the estimator used OpenCV (4x4 inverse, SVDecomp, solvePnP, Rodrigues). It is plain javascript
// now, and has to keep producing the same result: fixtures/face-estimator.json has the output of the OpenCV
// implementation for several sets of landmarks.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Estimator} from '../../src/face-target/face-geometry/estimator.js';

const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/face-estimator.json', import.meta.url), 'utf-8'));

// The measured difference with OpenCV is below 1e-12 (it is limited by how far solvePnP converged)
const TOLERANCE = 1e-9;

const norm = (v) => Math.sqrt(v.reduce((a, x) => a + x * x, 0));
const determinant = (m) => (
  m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])
  - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
  + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0])
);
const assertRotation = (r, tolerance = 1e-12) => {
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const dot = r[0][i] * r[0][j] + r[1][i] * r[1][j] + r[2][i] * r[2][j];
      assert.ok(Math.abs(dot - (i === j ? 1 : 0)) < tolerance, `columns ${i} and ${j} are not orthonormal: ${dot}`);
    }
  }
  assert.ok(Math.abs(determinant(r) - 1) < tolerance, `determinant is ${determinant(r)}`);
};

for (const set of fixture.sets) {
  test(`same result as OpenCV: ${set.name}`, () => {
    const estimator = new Estimator({width: set.width, height: set.height});
    const {faceMatrix, faceScale, metricLandmarks} = estimator.estimate(set.landmarks);
    const expected = set.expected;

    assert.equal(metricLandmarks.length, 468);
    assert.equal(faceMatrix.length, 16);
    assert.deepEqual(faceMatrix.slice(12), [0, 0, 0, 1]);

    // rotation
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const difference = Math.abs(faceMatrix[r * 4 + c] - expected.faceMatrix[r * 4 + c]);
        assert.ok(difference < TOLERANCE, `rotation [${r}][${c}] differs by ${difference}`);
      }
    }
    assertRotation([0, 1, 2].map((r) => [0, 1, 2].map((c) => faceMatrix[r * 4 + c])));

    // translation (relative error)
    const translation = [3, 7, 11].map((i) => faceMatrix[i]);
    const expectedTranslation = [3, 7, 11].map((i) => expected.faceMatrix[i]);
    const translationError = norm(translation.map((v, i) => v - expectedTranslation[i])) / norm(expectedTranslation);
    assert.ok(translationError < TOLERANCE, `translation differs by ${translationError} (relative)`);

    const faceScaleError = Math.abs(faceScale - expected.faceScale) / expected.faceScale;
    assert.ok(faceScaleError < TOLERANCE, `faceScale differs by ${faceScaleError} (relative)`);

    fixture.landmarkIndexes.forEach((landmarkIndex, i) => {
      for (let k = 0; k < 3; k++) {
        const difference = Math.abs(metricLandmarks[landmarkIndex][k] - expected.metricLandmarks[i][k]);
        assert.ok(difference < TOLERANCE, `metric landmark ${landmarkIndex} [${k}] differs by ${difference}`);
      }
    });
  });

  // What solvePnP was minimizing: the face matrix places the metric landmarks in front of a camera with
  // focal length = frame width, where they have to project onto the detected landmarks
  test(`no reprojection error: ${set.name}`, () => {
    const estimator = new Estimator({width: set.width, height: set.height});
    const {faceMatrix: m, metricLandmarks} = estimator.estimate(set.landmarks);
    const focalLength = set.width;

    set.landmarks.forEach((landmark, i) => {
      const p = metricLandmarks[i];
      const x = m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3];
      const y = m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7];
      const z = m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11];
      assert.ok(z < 0, `landmark ${i} is behind the camera`);
      // the camera looks down the negative z axis, and y points up
      const u = focalLength * x / -z + set.width / 2;
      const v = -focalLength * y / -z + set.height / 2;
      const error = Math.hypot(u - landmark[0] * set.width, v - landmark[1] * set.height);
      assert.ok(error < 1e-6, `landmark ${i} is reprojected ${error} pixels away`);
    });
  });
}

test('optimal rotation: closest rotation to the design matrix', () => {
  const estimator = new Estimator({width: 640, height: 480});
  let seed = 12345;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296 * 2 - 1;
  };

  for (let n = 0; n < 200; n++) {
    const scale = 10 ** (n % 7 - 3);
    const design = [0, 1, 2].map(() => [0, 1, 2].map(() => random() * scale));
    const rotation = estimator._computeOptimalRotation(design);
    assertRotation(rotation);

    // polar decomposition: rotation^T * design is symmetric. It is also positive semi-definite, unless the
    // closest orthogonal matrix is a reflection (negative determinant), which is not allowed
    const p = [0, 1, 2].map((i) => [0, 1, 2].map((j) => rotation[0][i] * design[0][j] + rotation[1][i] * design[1][j] + rotation[2][i] * design[2][j]));
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 3; j++) {
        assert.ok(Math.abs(p[i][j] - p[j][i]) < 1e-10 * scale, `not symmetric: ${p[i][j]} / ${p[j][i]}`);
      }
    }
    const trace = p[0][0] + p[1][1] + p[2][2];
    assert.ok(trace > 0, `trace is ${trace}`);
    if (determinant(design) > 0) {
      const minor = p[0][0] * p[1][1] - p[0][1] * p[1][0] + p[0][0] * p[2][2] - p[0][2] * p[2][0] + p[1][1] * p[2][2] - p[1][2] * p[2][1];
      assert.ok(minor > 0 && determinant(p) > 0, 'not positive definite');
    }
  }
});

test('optimal rotation: known and degenerate design matrices', () => {
  const estimator = new Estimator({width: 640, height: 480});
  const assertClose = (actual, expected) => {
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        assert.ok(Math.abs(actual[i][j] - expected[i][j]) < 1e-12, `[${i}][${j}]: ${actual[i][j]} instead of ${expected[i][j]}`);
      }
    }
  };

  // a scaled rotation (90 degrees around z)
  const rotationZ = [[0, -1, 0], [1, 0, 0], [0, 0, 1]];
  assertClose(estimator._computeOptimalRotation(rotationZ.map((row) => row.map((v) => v * 42))), rotationZ);

  // a reflection: the result is still a rotation
  assertRotation(estimator._computeOptimalRotation([[1, 0, 0], [0, 1, 0], [0, 0, -1]]));
  assertClose(estimator._computeOptimalRotation([[3, 0, 0], [0, 2, 0], [0, 0, -1]]), [[1, 0, 0], [0, 1, 0], [0, 0, 1]]);

  // rank 2 (coplanar points): the third axis follows from the other two
  assertClose(estimator._computeOptimalRotation([[0, -5, 0], [2, 0, 0], [0, 0, 0]]), rotationZ);
});
