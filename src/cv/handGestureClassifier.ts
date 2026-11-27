import type { HandLandmarkerResult } from '@mediapipe/tasks-vision';
import {
  GestureName,
  HandAnalysis,
  NormalizedPoint,
  PalmOrientation,
} from '../types/vision';

interface WristSample {
  x: number;
  y: number;
  t: number;
}

const wristHistories = new Map<string, WristSample[]>();
const lastSwipeTriggerMs = new Map<string, number>();

function dist(a: NormalizedPoint, b: NormalizedPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));
}

function dist2D(a: NormalizedPoint, b: NormalizedPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function angleBetween(a: NormalizedPoint, b: NormalizedPoint, c: NormalizedPoint): number {
  // Angle at vertex b formed by ba and bc in degrees
  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v1z = (a.z ?? 0) - (b.z ?? 0);
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const v2z = (c.z ?? 0) - (b.z ?? 0);

  const dot = v1x * v2x + v1y * v2y + v1z * v2z;
  const m1 = Math.hypot(v1x, v1y, v1z);
  const m2 = Math.hypot(v2x, v2y, v2z);
  if (m1 < 1e-5 || m2 < 1e-5) return 0;
  const cos = Math.max(-1, Math.min(1, dot / (m1 * m2)));
  return (Math.acos(cos) * 180) / Math.PI;
}

function estimatePalmOrientation(
  landmarks: NormalizedPoint[],
  handedness: 'Left' | 'Right'
): PalmOrientation {
  const wrist = landmarks[0];
  const indexMcp = landmarks[5];
  const pinkyMcp = landmarks[17];

  const v1x = indexMcp.x - wrist.x;
  const v1y = indexMcp.y - wrist.y;
  const v2x = pinkyMcp.x - wrist.x;
  const v2y = pinkyMcp.y - wrist.y;

  // 2D cross product z-component indicates whether palm faces camera or away
  const crossZ = v1x * v2y - v1y * v2x;
  const palmSize = Math.max(1e-4, dist2D(wrist, landmarks[9]));
  const normCross = crossZ / (palmSize * palmSize);

  if (Math.abs(normCross) < 0.14) return 'Side';
  if (handedness === 'Right') {
    return normCross > 0 ? 'Front' : 'Back';
  }
  return normCross < 0 ? 'Front' : 'Back';
}

function isFingerExtended(
  landmarks: NormalizedPoint[],
  mcpIdx: number,
  pipIdx: number,
  dipIdx: number,
  tipIdx: number
): boolean {
  const wrist = landmarks[0];
  const mcp = landmarks[mcpIdx];
  const pip = landmarks[pipIdx];
  const dip = landmarks[dipIdx];
  const tip = landmarks[tipIdx];

  const pipAngle = angleBetween(mcp, pip, dip);
  const dipAngle = angleBetween(pip, dip, tip);
  const tipDist = dist2D(wrist, tip);
  const pipDist = dist2D(wrist, pip);

  return pipAngle > 142 && dipAngle > 142 && tipDist > pipDist * 1.05;
}

function isThumbExtended(landmarks: NormalizedPoint[]): boolean {
  const cmc = landmarks[1];
  const mcp = landmarks[2];
  const ip = landmarks[3];
  const tip = landmarks[4];
  const pinkyMcp = landmarks[17];
  const indexMcp = landmarks[5];

  const palmWidth = Math.max(1e-4, dist2D(indexMcp, pinkyMcp));
  const thumbAngle = angleBetween(cmc, mcp, ip);
  const tipAngle = angleBetween(mcp, ip, tip);
  const thumbSpan = dist2D(tip, pinkyMcp) / palmWidth;

  return thumbAngle > 135 && tipAngle > 135 && thumbSpan > 0.95;
}

export function resetHandHistory() {
  wristHistories.clear();
  lastSwipeTriggerMs.clear();
}

export function analyzeHands(
  result: HandLandmarkerResult,
  nowMs: number,
  sensitivity: number,
  mirrored: boolean
): HandAnalysis[] {
  const hands: HandAnalysis[] = [];

  for (let i = 0; i < result.landmarks.length; i++) {
    const lm = result.landmarks[i];
    if (!lm || lm.length < 21) continue;

    const rawHandedness = result.handedness?.[i]?.[0]?.categoryName ?? 'Right';
    const handedness: 'Left' | 'Right' =
      rawHandedness === 'Left' ? 'Left' : 'Right';
    const confidence = result.handedness?.[i]?.[0]?.score ?? 0.9;

    const palmScale = Math.max(1e-4, dist2D(lm[0], lm[9]));
    const thumbExt = isThumbExtended(lm);
    const indexExt = isFingerExtended(lm, 5, 6, 7, 8);
    const middleExt = isFingerExtended(lm, 9, 10, 11, 12);
    const ringExt = isFingerExtended(lm, 13, 14, 15, 16);
    const pinkyExt = isFingerExtended(lm, 17, 18, 19, 20);

    const fingersExtended: [boolean, boolean, boolean, boolean, boolean] = [
      thumbExt,
      indexExt,
      middleExt,
      ringExt,
      pinkyExt,
    ];
    const fingerFlexionDeg: [number, number, number, number, number] = [
      Math.round(angleBetween(lm[1], lm[2], lm[4])),
      Math.round(angleBetween(lm[5], lm[6], lm[8])),
      Math.round(angleBetween(lm[9], lm[10], lm[12])),
      Math.round(angleBetween(lm[13], lm[14], lm[16])),
      Math.round(angleBetween(lm[17], lm[18], lm[20])),
    ];
    const fingerCount = fingersExtended.filter(Boolean).length;

    const pinchDistance = dist(lm[4], lm[8]) / palmScale;
    const pinchThreshold = 0.42 - (sensitivity - 0.5) * 0.16; // higher sensitivity = slightly wider pinch catch
    const isPinching = pinchDistance < Math.max(0.24, Math.min(0.48, pinchThreshold));

    const palmOrientation = estimatePalmOrientation(lm, handedness);

    const palmCenter: NormalizedPoint = {
      x: (lm[0].x + lm[5].x + lm[9].x + lm[13].x + lm[17].x) / 5,
      y: (lm[0].y + lm[5].y + lm[9].y + lm[13].y + lm[17].y) / 5,
      z: ((lm[0].z ?? 0) + (lm[9].z ?? 0)) / 2,
    };

    // Velocity & swipe detection over 260ms window
    const histKey = `${handedness}-${i}`;
    const hist = wristHistories.get(histKey) ?? [];
    hist.push({ x: palmCenter.x, y: palmCenter.y, t: nowMs });
    while (hist.length > 0 && nowMs - hist[0].t > 280) {
      hist.shift();
    }
    wristHistories.set(histKey, hist);

    let vx = 0;
    let vy = 0;
    if (hist.length >= 2) {
      const oldest = hist[0];
      const dt = Math.max(0.016, (nowMs - oldest.t) / 1000);
      vx = (palmCenter.x - oldest.x) / dt;
      vy = (palmCenter.y - oldest.y) / dt;
    }

    // Visual x direction if mirrored
    const effectiveVx = mirrored ? -vx : vx;

    let gesture: GestureName = 'None';
    let gestureConfidence = 0;

    // 1. Temporal swipe detection (requires active horizontal velocity + open/semi-open hand)
    const lastSwipe = lastSwipeTriggerMs.get(histKey) ?? 0;
    const swipeSpeedThreshold = 1.15 - (sensitivity - 0.5) * 0.4;
    if (
      nowMs - lastSwipe > 700 &&
      Math.abs(effectiveVx) > swipeSpeedThreshold &&
      Math.abs(effectiveVx) > Math.abs(vy) * 1.6 &&
      fingerCount >= 2
    ) {
      gesture = effectiveVx > 0 ? 'Swipe Right' : 'Swipe Left';
      gestureConfidence = Math.min(0.98, 0.72 + Math.abs(effectiveVx) * 0.12);
      lastSwipeTriggerMs.set(histKey, nowMs);
    } else if (isPinching && middleExt && ringExt && pinkyExt) {
      // OK Sign: thumb + index circle, middle/ring/pinky extended
      gesture = 'OK Sign';
      gestureConfidence = 0.91;
    } else if (isPinching) {
      gesture = 'Pinch';
      gestureConfidence = Math.min(0.98, Math.max(0.7, 1 - pinchDistance * 1.4));
    } else if (indexExt && middleExt && ringExt && pinkyExt && thumbExt) {
      gesture = 'Open Palm';
      gestureConfidence = 0.95;
    } else if (!indexExt && !middleExt && !ringExt && !pinkyExt && !thumbExt) {
      gesture = 'Closed Fist';
      gestureConfidence = 0.94;
    } else if (thumbExt && !indexExt && !middleExt && !ringExt && !pinkyExt) {
      // Check vertical orientation of thumb tip relative to thumb MCP
      const dyThumb = lm[4].y - lm[2].y;
      if (dyThumb < -0.04) {
        gesture = 'Thumbs Up';
        gestureConfidence = 0.92;
      } else if (dyThumb > 0.04) {
        gesture = 'Thumbs Down';
        gestureConfidence = 0.9;
      } else {
        gesture = 'Closed Fist';
        gestureConfidence = 0.75;
      }
    } else if (indexExt && middleExt && !ringExt && !pinkyExt) {
      gesture = 'Peace Sign';
      gestureConfidence = 0.93;
    } else if (indexExt && !middleExt && !ringExt && !pinkyExt) {
      gesture = 'Pointing';
      gestureConfidence = 0.92;
    } else if (indexExt && !middleExt && !ringExt && pinkyExt) {
      gesture = 'Rock Sign';
      gestureConfidence = 0.89;
    } else if (indexExt && middleExt && ringExt && pinkyExt) {
      gesture = 'Open Palm';
      gestureConfidence = 0.84;
    }

    hands.push({
      id: i,
      handedness,
      confidence,
      landmarks: lm,
      fingersExtended,
      fingerFlexionDeg,
      fingerCount,
      palmOrientation,
      pinchDistance: Math.round(pinchDistance * 1000) / 1000,
      isPinching,
      indexTip: lm[8],
      palmCenter,
      velocity: {
        vx: Math.round(effectiveVx * 100) / 100,
        vy: Math.round(vy * 100) / 100,
      },
      gesture,
      gestureConfidence: Math.round(gestureConfidence * 100) / 100,
    });
  }

  // Two-hand composite gesture check
  if (hands.length === 2) {
    const [h1, h2] = hands;
    if (h1.gesture === 'Open Palm' && h2.gesture === 'Open Palm') {
      const span = dist2D(h1.palmCenter, h2.palmCenter);
      if (span > 0.48) {
        h1.gesture = 'Two-Hand Spread';
        h2.gesture = 'Two-Hand Spread';
        h1.gestureConfidence = 0.92;
        h2.gestureConfidence = 0.92;
      } else {
        h1.gesture = 'Two-Hand Pause';
        h2.gesture = 'Two-Hand Pause';
        h1.gestureConfidence = 0.94;
        h2.gestureConfidence = 0.94;
      }
    }
  }

  return hands;
}
