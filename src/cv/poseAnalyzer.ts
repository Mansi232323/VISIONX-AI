import type { PoseLandmarkerResult } from '@mediapipe/tasks-vision';
import { NormalizedPoint, PoseAnalysis } from '../types/vision';

export function analyzePose(result: PoseLandmarkerResult): PoseAnalysis | null {
  const pose = result.landmarks?.[0];
  if (!pose || pose.length < 25) return null;

  const landmarks: NormalizedPoint[] = pose.map((pt) => ({
    x: pt.x,
    y: pt.y,
    z: pt.z,
  }));

  const nose = landmarks[0];
  const leftShoulder = landmarks[11];
  const rightShoulder = landmarks[12];
  const midShoulderX = (leftShoulder.x + rightShoulder.x) / 2;
  const midShoulderY = (leftShoulder.y + rightShoulder.y) / 2;

  const shoulderDx = Math.abs(leftShoulder.x - rightShoulder.x);
  const shoulderDy = leftShoulder.y - rightShoulder.y;
  const shoulderTiltDeg =
    Math.round(Math.atan2(shoulderDy, Math.max(0.02, shoulderDx)) * (180 / Math.PI) * 10) / 10;

  // Neck forward inclination estimated from nose-to-shoulder Z depth & X offset
  const midShoulderZ = ((leftShoulder.z ?? 0) + (rightShoulder.z ?? 0)) / 2;
  const dz = midShoulderZ - (nose.z ?? 0);
  const dy = Math.max(0.05, midShoulderY - nose.y);
  const neckLeanDeg = Math.round(Math.atan2(dz, dy) * (180 / Math.PI) * 10) / 10;

  let postureStatus: PoseAnalysis['postureStatus'] = 'Balanced Upright';
  if (Math.abs(shoulderTiltDeg) >= 7.5) {
    postureStatus = 'Shoulder Tilted';
  } else if (neckLeanDeg > 18) {
    postureStatus = 'Forward Lean';
  }

  let framingQuality: PoseAnalysis['framingQuality'] = 'Centered';
  if (midShoulderX < 0.25 || midShoulderX > 0.75 || midShoulderY > 0.92) {
    framingQuality = 'Off-Center';
  } else if (leftShoulder.y > 0.88 || rightShoulder.y > 0.88) {
    framingQuality = 'Upper-Body Partial';
  }

  return {
    landmarks,
    shoulderTiltDeg,
    neckLeanDeg,
    postureStatus,
    framingQuality,
  };
}
