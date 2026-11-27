import type { FaceLandmarkerResult } from '@mediapipe/tasks-vision';
import {
  EnrolledFaceProfile,
  ExpressionCategory,
  FaceAnalysis,
  FatigueRiskLevel,
  HeadPose,
  NormalizedPoint,
} from '../types/vision';

// MediaPipe 478 Face Mesh eye landmark indices
const LEFT_EYE = [362, 385, 387, 263, 373, 380] as const;
const RIGHT_EYE = [33, 160, 158, 133, 153, 144] as const;

// Key facial geometry anchors for local consent-based embedding
const EMBEDDING_PAIRS: ReadonlyArray<[number, number]> = [
  [33, 133],   // right eye width
  [362, 263],  // left eye width
  [133, 362],  // inner-canthus distance
  [33, 263],   // outer-canthus span
  [1, 168],    // nose bridge length
  [98, 327],   // nostril width
  [61, 291],   // mouth corner width
  [0, 17],     // lip thickness
  [1, 152],    // nose tip to chin
  [10, 152],   // forehead to chin height
  [234, 454],  // bizygomatic face width
  [172, 397],  // jaw width
  [70, 63],    // right brow inner-outer
  [300, 293],  // left brow inner-outer
  [105, 159],  // right brow-to-eye height
  [334, 386],  // left brow-to-eye height
  [168, 61],   // bridge to right mouth corner
  [168, 291],  // bridge to left mouth corner
  [1, 61],     // nose tip to right mouth corner
  [1, 291],    // nose tip to left mouth corner
  [33, 172],   // right eye to jaw
  [263, 397],  // left eye to jaw
  [10, 168],   // upper forehead to nose bridge
  [1, 13],     // philtrum length
];

interface BlinkTrackerState {
  blinkCount: number;
  closedStartMs: number | null;
  wasClosed: boolean;
  rollingSamples: Array<{ t: number; closed: boolean }>;
}

const blinkStates = new Map<number, BlinkTrackerState>();
const EAR_BLINK_THRESHOLD = 0.21;

function dist2D(a: NormalizedPoint, b: NormalizedPoint): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function dist3D(a: NormalizedPoint, b: NormalizedPoint): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = (a.z ?? 0) - (b.z ?? 0);
  return Math.hypot(dx, dy, dz);
}

function computeEar(landmarks: NormalizedPoint[], indices: readonly [number, number, number, number, number, number]): number {
  const p1 = landmarks[indices[0]];
  const p2 = landmarks[indices[1]];
  const p3 = landmarks[indices[2]];
  const p4 = landmarks[indices[3]];
  const p5 = landmarks[indices[4]];
  const p6 = landmarks[indices[5]];
  if (!p1 || !p2 || !p3 || !p4 || !p5 || !p6) return 0.3;

  const v1 = dist2D(p2, p6);
  const v2 = dist2D(p3, p5);
  const h = dist2D(p1, p4);
  if (h < 1e-5) return 0.3;
  return (v1 + v2) / (2 * h);
}

function extractHeadPose(matrixData?: number[]): HeadPose {
  if (!matrixData || matrixData.length < 16) {
    return { pitch: 0, yaw: 0, roll: 0 };
  }
  // Row-major 4x4 transformation matrix from MediaPipe
  const r00 = matrixData[0];
  const r10 = matrixData[4];
  const r20 = matrixData[8];
  const r21 = matrixData[9];
  const r22 = matrixData[10];

  const sy = Math.sqrt(r00 * r00 + r10 * r10);
  const singular = sy < 1e-6;

  let pitch: number;
  let yaw: number;
  let roll: number;

  if (!singular) {
    pitch = Math.atan2(r21, r22);
    yaw = Math.atan2(-r20, sy);
    roll = Math.atan2(r10, r00);
  } else {
    pitch = Math.atan2(-matrixData[6], matrixData[5]);
    yaw = Math.atan2(-r20, sy);
    roll = 0;
  }

  const rad2deg = 180 / Math.PI;
  return {
    pitch: Math.round(pitch * rad2deg * 10) / 10,
    yaw: Math.round(yaw * rad2deg * 10) / 10,
    roll: Math.round(roll * rad2deg * 10) / 10,
  };
}

function classifyExpressionFromBlendshapes(
  categories: Array<{ categoryName: string; score: number }> | undefined
): {
  expression: ExpressionCategory;
  confidence: number;
  scores: Record<ExpressionCategory, number>;
} {
  const map = new Map<string, number>();
  if (categories) {
    for (const c of categories) {
      map.set(c.categoryName, c.score);
    }
  }
  const g = (name: string) => map.get(name) ?? 0;

  const smile = (g('mouthSmileLeft') + g('mouthSmileRight')) / 2;
  const cheekSquint = (g('cheekSquintLeft') + g('cheekSquintRight')) / 2;
  const frown = (g('mouthFrownLeft') + g('mouthFrownRight')) / 2;
  const browInnerUp = g('browInnerUp');
  const browDown = (g('browDownLeft') + g('browDownRight')) / 2;
  const browOuterUp = (g('browOuterUpLeft') + g('browOuterUpRight')) / 2;
  const eyeWide = (g('eyeWideLeft') + g('eyeWideRight')) / 2;
  const jawOpen = g('jawOpen');
  const noseSneer = (g('noseSneerLeft') + g('noseSneerRight')) / 2;
  const mouthUpperUp = (g('mouthUpperUpLeft') + g('mouthUpperUpRight')) / 2;
  const mouthStretch = (g('mouthStretchLeft') + g('mouthStretchRight')) / 2;
  const mouthPress = (g('mouthPressLeft') + g('mouthPressRight')) / 2;

  const raw: Record<ExpressionCategory, number> = {
    Happy: Math.min(1, smile * 1.15 + cheekSquint * 0.35),
    Sad: Math.min(1, frown * 1.15 + browInnerUp * 0.55 - smile * 0.4),
    Angry: Math.min(1, browDown * 1.2 + mouthPress * 0.45 + noseSneer * 0.25 - smile * 0.3),
    Surprised: Math.min(1, (eyeWide * 0.75 + browOuterUp * 0.65 + jawOpen * 0.75) * 0.85),
    Fearful: Math.min(1, eyeWide * 0.75 + browInnerUp * 0.65 + mouthStretch * 0.7 - smile * 0.3),
    Disgusted: Math.min(1, noseSneer * 1.25 + mouthUpperUp * 0.55 - smile * 0.3),
    Neutral: 0.32,
  };

  // Suppress neutral if strong facial action units are active
  const maxActive = Math.max(
    raw.Happy,
    raw.Sad,
    raw.Angry,
    raw.Surprised,
    raw.Fearful,
    raw.Disgusted
  );
  raw.Neutral = Math.max(0.05, 0.45 - maxActive * 0.65);

  const clamped: Record<ExpressionCategory, number> = {
    Happy: Math.max(0, raw.Happy),
    Sad: Math.max(0, raw.Sad),
    Angry: Math.max(0, raw.Angry),
    Surprised: Math.max(0, raw.Surprised),
    Fearful: Math.max(0, raw.Fearful),
    Disgusted: Math.max(0, raw.Disgusted),
    Neutral: Math.max(0, raw.Neutral),
  };

  let best: ExpressionCategory = 'Neutral';
  let bestVal = -1;
  let sum = 0;

  (Object.keys(clamped) as ExpressionCategory[]).forEach((k) => {
    sum += clamped[k];
    if (clamped[k] > bestVal) {
      bestVal = clamped[k];
      best = k;
    }
  });

  const scores = {} as Record<ExpressionCategory, number>;
  (Object.keys(clamped) as ExpressionCategory[]).forEach((k) => {
    scores[k] = sum > 0 ? clamped[k] / sum : 0;
  });

  return {
    expression: best,
    confidence: Math.min(0.99, Math.max(0.25, scores[best])),
    scores,
  };
}

export function computeFaceEmbedding(landmarks: NormalizedPoint[]): number[] {
  if (landmarks.length < 460) return [];
  // Inter-ocular reference distance for scale invariance
  const leftEyeCenter = landmarks[468] ?? landmarks[362];
  const rightEyeCenter = landmarks[473] ?? landmarks[33];
  const scale = Math.max(1e-4, dist3D(leftEyeCenter, rightEyeCenter));

  const rawVec = EMBEDDING_PAIRS.map(([i, j]) => {
    const a = landmarks[i];
    const b = landmarks[j];
    if (!a || !b) return 0;
    return dist3D(a, b) / scale;
  });

  // L2 normalize
  const norm = Math.sqrt(rawVec.reduce((acc, v) => acc + v * v, 0)) || 1;
  return rawVec.map((v) => v / norm);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

export function getBlinkTotal(faceIndex = 0): number {
  return blinkStates.get(faceIndex)?.blinkCount ?? 0;
}

export function resetBlinkCounter(): void {
  blinkStates.clear();
}

export function analyzeFaces(
  result: FaceLandmarkerResult,
  nowMs: number,
  enrolledProfiles: EnrolledFaceProfile[],
  enableIdentityMatching: boolean
): FaceAnalysis[] {
  const faces: FaceAnalysis[] = [];

  for (let i = 0; i < result.faceLandmarks.length; i++) {
    const landmarks = result.faceLandmarks[i];
    if (!landmarks || landmarks.length < 400) continue;

    let minX = 1;
    let minY = 1;
    let maxX = 0;
    let maxY = 0;
    for (const pt of landmarks) {
      if (pt.x < minX) minX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y > maxY) maxY = pt.y;
    }

    const leftEar = computeEar(landmarks, LEFT_EYE);
    const rightEar = computeEar(landmarks, RIGHT_EYE);
    const avgEar = (leftEar + rightEar) / 2;

    // Blink & PERCLOS state machine (30s sliding window)
    let blinkState = blinkStates.get(i);
    if (!blinkState) {
      blinkState = {
        blinkCount: 0,
        closedStartMs: null,
        wasClosed: false,
        rollingSamples: [],
      };
      blinkStates.set(i, blinkState);
    }

    const isClosed = avgEar < EAR_BLINK_THRESHOLD;
    let eyeClosureMs = 0;
    if (isClosed) {
      if (blinkState.closedStartMs === null) {
        blinkState.closedStartMs = nowMs;
      }
      eyeClosureMs = Math.round(nowMs - blinkState.closedStartMs);
      blinkState.wasClosed = true;
    } else {
      if (blinkState.wasClosed) {
        blinkState.blinkCount += 1;
      }
      blinkState.closedStartMs = null;
      blinkState.wasClosed = false;
    }

    blinkState.rollingSamples.push({ t: nowMs, closed: isClosed });
    while (
      blinkState.rollingSamples.length > 0 &&
      nowMs - blinkState.rollingSamples[0].t > 30000
    ) {
      blinkState.rollingSamples.shift();
    }
    const closedSampleCount = blinkState.rollingSamples.filter((s) => s.closed).length;
    const perclosPct =
      blinkState.rollingSamples.length > 0
        ? Math.round((closedSampleCount / blinkState.rollingSamples.length) * 1000) / 10
        : 0;
    const fatigueLevel: FatigueRiskLevel =
      eyeClosureMs >= 1400 || perclosPct >= 22
        ? 'Drowsy Risk'
        : eyeClosureMs >= 650 || perclosPct >= 10
        ? 'Mild Fatigue'
        : 'Alert';

    // Iris gaze direction & pinhole 3D subject distance (6.3cm IPD reference)
    const leftIris = landmarks[468] ?? landmarks[362];
    const rightIris = landmarks[473] ?? landmarks[33];
    const leftInner = landmarks[362];
    const leftOuter = landmarks[263];
    const rightOuter = landmarks[33];
    const rightInner = landmarks[133];

    let gazeRatioX = 0.5;
    if (leftIris && leftInner && leftOuter && rightIris && rightInner && rightOuter) {
      const lSpan = Math.max(1e-4, Math.abs(leftOuter.x - leftInner.x));
      const lPos = (leftIris.x - Math.min(leftInner.x, leftOuter.x)) / lSpan;
      const rSpan = Math.max(1e-4, Math.abs(rightInner.x - rightOuter.x));
      const rPos = (rightIris.x - Math.min(rightOuter.x, rightInner.x)) / rSpan;
      gazeRatioX = Math.max(0, Math.min(1, (lPos + rPos) / 2));
    }
    const gazeDirection =
      gazeRatioX < 0.39
        ? 'Right'
        : gazeRatioX > 0.61
        ? 'Left'
        : 'Center';

    const ipdNorm = Math.max(0.015, dist2D(leftIris, rightIris));
    const estimatedDistanceCm = Math.max(
      22,
      Math.min(220, Math.round((6.3 * 0.85) / ipdNorm))
    );

    // Mouth Aspect Ratio
    const upperLip = landmarks[13];
    const lowerLip = landmarks[14];
    const mouthLeft = landmarks[78];
    const mouthRight = landmarks[308];
    const mouthV = dist2D(upperLip, lowerLip);
    const mouthH = Math.max(1e-4, dist2D(mouthLeft, mouthRight));
    const mar = mouthV / mouthH;
    const isMouthOpen = mar > 0.22;

    const blendshapeCats = result.faceBlendshapes?.[i]?.categories;
    const exprResult = classifyExpressionFromBlendshapes(blendshapeCats);
    const smileBlend =
      blendshapeCats
        ? ((blendshapeCats.find((c) => c.categoryName === 'mouthSmileLeft')?.score ?? 0) +
            (blendshapeCats.find((c) => c.categoryName === 'mouthSmileRight')?.score ?? 0)) /
          2
        : Math.max(0, Math.min(1, (mouthH / Math.max(1e-4, maxX - minX) - 0.34) * 4));

    const headPose = extractHeadPose(result.facialTransformationMatrixes?.[i]?.data);

    // Facial symmetry index comparing left/right eye & mouth distances relative to nose bridge (168)
    const noseBridge = landmarks[168];
    const leftEyeOuter = landmarks[263];
    const rightEyeOuter = landmarks[33];
    const mouthL = landmarks[291];
    const mouthR = landmarks[61];
    let symmetryScore = 95;
    if (noseBridge && leftEyeOuter && rightEyeOuter && mouthL && mouthR) {
      const eyeDiff = Math.abs(
        dist2D(noseBridge, leftEyeOuter) - dist2D(noseBridge, rightEyeOuter)
      );
      const eyeMean =
        (dist2D(noseBridge, leftEyeOuter) + dist2D(noseBridge, rightEyeOuter)) / 2;
      const mouthDiff = Math.abs(
        dist2D(noseBridge, mouthL) - dist2D(noseBridge, mouthR)
      );
      const mouthMean =
        (dist2D(noseBridge, mouthL) + dist2D(noseBridge, mouthR)) / 2;
      const asym =
        (eyeDiff / Math.max(1e-4, eyeMean) +
          mouthDiff / Math.max(1e-4, mouthMean)) /
        2;
      symmetryScore = Math.max(50, Math.min(100, Math.round((1 - asym * 0.85) * 100)));
    }

    // Head attention zone from pitch & yaw
    let headAttentionZone = 'Centered';
    if (headPose.yaw > 14) headAttentionZone = 'Looking Right';
    else if (headPose.yaw < -14) headAttentionZone = 'Looking Left';
    else if (headPose.pitch > 12) headAttentionZone = 'Looking Down';
    else if (headPose.pitch < -12) headAttentionZone = 'Looking Up';

    const embedding = computeFaceEmbedding(landmarks);

    let matchedProfile: FaceAnalysis['matchedProfile'] = null;
    if (enableIdentityMatching && enrolledProfiles.length > 0 && embedding.length > 0) {
      let bestMatch: { id: string; name: string; similarity: number } | null = null;
      for (const profile of enrolledProfiles) {
        const sim = cosineSimilarity(embedding, profile.embedding);
        if (sim >= 0.965 && (!bestMatch || sim > bestMatch.similarity)) {
          bestMatch = { id: profile.id, name: profile.name, similarity: sim };
        }
      }
      matchedProfile = bestMatch;
    }

    faces.push({
      id: i,
      landmarks,
      bbox: {
        x: Math.max(0, minX),
        y: Math.max(0, minY),
        width: Math.min(1, maxX - minX),
        height: Math.min(1, maxY - minY),
      },
      leftEar: Math.round(leftEar * 1000) / 1000,
      rightEar: Math.round(rightEar * 1000) / 1000,
      avgEar: Math.round(avgEar * 1000) / 1000,
      isBlinking: isClosed,
      eyeClosureMs,
      perclosPct,
      fatigueLevel,
      gazeDirection,
      gazeRatioX: Math.round(gazeRatioX * 100) / 100,
      estimatedDistanceCm,
      mar: Math.round(mar * 1000) / 1000,
      isMouthOpen,
      smileScore: Math.round(smileBlend * 100),
      symmetryScore,
      headAttentionZone,
      headPose,
      expression: exprResult.expression,
      expressionConfidence: exprResult.confidence,
      expressionScores: exprResult.scores,
      embedding,
      matchedProfile,
    });
  }

  return faces;
}
