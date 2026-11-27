import {
  FaceAnalysis,
  HandAnalysis,
  ModuleToggles,
  NormalizedPoint,
  OverlaySettings,
  PoseAnalysis,
  TrackedObject,
} from '../types/vision';

const HAND_CONNECTIONS: ReadonlyArray<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const POSE_CONNECTIONS: ReadonlyArray<[number, number]> = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24],
  [0, 11], [0, 12],
];

const FACE_CONTOUR_LOOPS: ReadonlyArray<readonly number[]> = [
  [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10],
  [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398, 362],
  [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246, 33],
  [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185, 61],
  [276, 283, 282, 295, 285],
  [46, 53, 52, 65, 55],
];

export function renderVisionOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  faces: FaceAnalysis[],
  objects: TrackedObject[],
  hands: HandAnalysis[],
  pose: PoseAnalysis | null,
  motionCentroid: NormalizedPoint | null,
  video: HTMLVideoElement | null,
  toggles: ModuleToggles,
  mirrored: boolean,
  overlaySettings: OverlaySettings = {
    showGrid: false,
    showCoordinates: false,
    highContrast: false,
    privacyBlurFace: false,
  }
) {
  ctx.clearRect(0, 0, width, height);

  const mapX = (nx: number) => (mirrored ? (1 - nx) * width : nx * width);
  const mapY = (ny: number) => ny * height;

  const boxPrimary = overlaySettings.highContrast ? '#facc15' : '#38bdf8';
  const handStroke = overlaySettings.highContrast ? '#ffffff' : '#10b981';

  // 0. Optional Privacy Face Blur Mask over detected facial regions
  if (
    overlaySettings.privacyBlurFace &&
    video &&
    video.readyState >= 2 &&
    faces.length > 0
  ) {
    for (const face of faces) {
      const rx = mirrored
        ? (1 - (face.bbox.x + face.bbox.width)) * width
        : face.bbox.x * width;
      const ry = face.bbox.y * height;
      const rw = face.bbox.width * width;
      const rh = face.bbox.height * height;

      const padX = rw * 0.14;
      const padY = rh * 0.16;
      const bx = Math.max(0, rx - padX);
      const by = Math.max(0, ry - padY);
      const bw = Math.min(width - bx, rw + padX * 2);
      const bh = Math.min(height - by, rh + padY * 2);

      if (bw > 4 && bh > 4) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 12);
        ctx.clip();
        ctx.filter = 'blur(20px)';
        if (mirrored) {
          ctx.translate(width, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(video, 0, 0, width, height);
        } else {
          ctx.drawImage(video, 0, 0, width, height);
        }
        ctx.restore();
      }
    }
  }

  // Optional Rule-of-Thirds Spatial Grid Overlay
  if (overlaySettings.showGrid) {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    [1 / 3, 2 / 3].forEach((ratio) => {
      ctx.beginPath();
      ctx.moveTo(width * ratio, 0);
      ctx.lineTo(width * ratio, height);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, height * ratio);
      ctx.lineTo(width, height * ratio);
      ctx.stroke();
    });
    ctx.setLineDash([]);
  }

  // Optical Motion Centroid Crosshair
  if (motionCentroid) {
    const mx = motionCentroid.x * width;
    const my = motionCentroid.y * height;
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mx, my, 12, 0, Math.PI * 2);
    ctx.moveTo(mx - 18, my);
    ctx.lineTo(mx + 18, my);
    ctx.moveTo(mx, my - 18);
    ctx.lineTo(mx, my + 18);
    ctx.stroke();
    ctx.restore();
  }

  // 33-Point Deep Pose Skeleton Overlay
  if (toggles.poseTracking && pose && pose.landmarks.length >= 25) {
    ctx.save();
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.85)';
    ctx.lineWidth = 2.5;
    for (const [a, b] of POSE_CONNECTIONS) {
      const p1 = pose.landmarks[a];
      const p2 = pose.landmarks[b];
      if (!p1 || !p2) continue;
      ctx.beginPath();
      ctx.moveTo(mapX(p1.x), mapY(p1.y));
      ctx.lineTo(mapX(p2.x), mapY(p2.y));
      ctx.stroke();
    }
    ctx.fillStyle = '#c084fc';
    for (const idx of [0, 11, 12, 13, 14, 15, 16, 23, 24]) {
      const pt = pose.landmarks[idx];
      if (!pt) continue;
      ctx.beginPath();
      ctx.arc(mapX(pt.x), mapY(pt.y), 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 1. Object Detection Boxes + Track IDs + Centroid
  if (toggles.objectDetection) {
    ctx.lineWidth = overlaySettings.highContrast ? 2.5 : 2;
    ctx.font = '600 12px "JetBrains Mono", monospace';

    for (const obj of objects) {
      const rx = mirrored
        ? (1 - (obj.bbox.x + obj.bbox.width)) * width
        : obj.bbox.x * width;
      const ry = obj.bbox.y * height;
      const rw = obj.bbox.width * width;
      const rh = obj.bbox.height * height;

      ctx.strokeStyle = boxPrimary;
      ctx.strokeRect(rx, ry, rw, rh);

      const cx = rx + rw / 2;
      const cy = ry + rh / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fillStyle = boxPrimary;
      ctx.fill();

      const label = `#${obj.trackId} ${obj.className} ${Math.round(obj.score * 100)}%`;
      const textWidth = ctx.measureText(label).width;
      const tagY = ry > 22 ? ry - 20 : ry;

      ctx.fillStyle = 'rgba(11, 15, 23, 0.88)';
      ctx.fillRect(rx, tagY, textWidth + 12, 20);
      ctx.fillStyle = boxPrimary;
      ctx.fillText(label, rx + 6, tagY + 14);

      if (overlaySettings.showCoordinates) {
        const coordText = `(${(cx / width).toFixed(2)}, ${(cy / height).toFixed(2)})`;
        ctx.font = '500 10px "JetBrains Mono", monospace';
        ctx.fillStyle = 'rgba(11, 15, 23, 0.82)';
        ctx.fillRect(cx + 6, cy - 8, 86, 15);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(coordText, cx + 9, cy + 3);
        ctx.font = '600 12px "JetBrains Mono", monospace';
      }
    }
  }

  // 2. Facial Analysis Landmarks & HUD
  if (toggles.facialAnalysis) {
    for (const face of faces) {
      const rx = mirrored
        ? (1 - (face.bbox.x + face.bbox.width)) * width
        : face.bbox.x * width;
      const ry = face.bbox.y * height;
      const rw = face.bbox.width * width;
      const rh = face.bbox.height * height;

      ctx.strokeStyle = overlaySettings.highContrast ? '#facc15' : 'rgba(56, 189, 248, 0.75)';
      ctx.lineWidth = overlaySettings.highContrast ? 2 : 1.5;
      ctx.strokeRect(rx, ry, rw, rh);

      if (toggles.faceMeshOverlay) {
        ctx.strokeStyle = overlaySettings.highContrast
          ? 'rgba(255, 255, 255, 0.65)'
          : 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1;
        for (const loop of FACE_CONTOUR_LOOPS) {
          ctx.beginPath();
          for (let i = 0; i < loop.length; i++) {
            const pt = face.landmarks[loop[i]];
            if (!pt) continue;
            const px = mapX(pt.x);
            const py = mapY(pt.y);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }

        ctx.fillStyle = overlaySettings.highContrast
          ? 'rgba(250, 204, 21, 0.65)'
          : 'rgba(56, 189, 248, 0.45)';
        for (let i = 0; i < face.landmarks.length; i += 4) {
          const pt = face.landmarks[i];
          ctx.fillRect(mapX(pt.x) - 1, mapY(pt.y) - 1, 2, 2);
        }
      }

      if (overlaySettings.showCoordinates && face.landmarks[1]) {
        const nose = face.landmarks[1];
        const nx = mapX(nose.x);
        const ny = mapY(nose.y);
        ctx.font = '500 10px "JetBrains Mono", monospace';
        ctx.fillStyle = 'rgba(11, 15, 23, 0.85)';
        ctx.fillRect(nx + 6, ny - 8, 92, 15);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(`Nose (${nose.x.toFixed(2)},${nose.y.toFixed(2)})`, nx + 8, ny + 3);
      }

      const idStr =
        toggles.faceIdentityMatching && face.matchedProfile
          ? `${face.matchedProfile.name} · `
          : toggles.faceIdentityMatching
          ? 'Unknown · '
          : '';
      const label = `${idStr}${face.expression} (${Math.round(face.expressionConfidence * 100)}%) · ${face.estimatedDistanceCm}cm`;
      ctx.font = '500 11px "JetBrains Mono", monospace';
      const tw = ctx.measureText(label).width;
      const ly = ry > 22 ? ry - 20 : ry;

      ctx.fillStyle = 'rgba(11, 15, 23, 0.88)';
      ctx.fillRect(rx, ly, tw + 12, 20);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(label, rx + 6, ly + 14);
    }
  }

  // 3. Hand Landmarks & Skeleton
  if (toggles.handTracking) {
    for (const hand of hands) {
      ctx.strokeStyle = hand.isPinching ? '#f59e0b' : handStroke;
      ctx.lineWidth = overlaySettings.highContrast ? 2.5 : 2;

      for (const [a, b] of HAND_CONNECTIONS) {
        const p1 = hand.landmarks[a];
        const p2 = hand.landmarks[b];
        if (!p1 || !p2) continue;
        ctx.beginPath();
        ctx.moveTo(mapX(p1.x), mapY(p1.y));
        ctx.lineTo(mapX(p2.x), mapY(p2.y));
        ctx.stroke();
      }

      for (let i = 0; i < hand.landmarks.length; i++) {
        const pt = hand.landmarks[i];
        const px = mapX(pt.x);
        const py = mapY(pt.y);
        const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
        ctx.beginPath();
        ctx.arc(px, py, isTip ? 4.5 : 2.5, 0, Math.PI * 2);
        ctx.fillStyle = i === 8 ? boxPrimary : hand.isPinching ? '#f59e0b' : '#f8fafc';
        ctx.fill();
      }

      if (overlaySettings.showCoordinates) {
        const ix = mapX(hand.indexTip.x);
        const iy = mapY(hand.indexTip.y);
        ctx.font = '500 10px "JetBrains Mono", monospace';
        ctx.fillStyle = 'rgba(11, 15, 23, 0.88)';
        ctx.fillRect(ix + 8, iy - 8, 92, 15);
        ctx.fillStyle = '#38bdf8';
        ctx.fillText(
          `Tip (${hand.indexTip.x.toFixed(2)},${hand.indexTip.y.toFixed(2)})`,
          ix + 10,
          iy + 3
        );
      }

      if (hand.isPinching) {
        const mx = (mapX(hand.landmarks[4].x) + mapX(hand.landmarks[8].x)) / 2;
        const my = (mapY(hand.landmarks[4].y) + mapY(hand.landmarks[8].y)) / 2;
        ctx.beginPath();
        ctx.arc(mx, my, 10, 0, Math.PI * 2);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      const wrist = hand.landmarks[0];
      const wx = mapX(wrist.x);
      const wy = Math.min(height - 10, mapY(wrist.y) + 20);
      const label = `${hand.handedness} · ${hand.gesture} (${hand.fingerCount}f)`;
      ctx.font = '600 11px "JetBrains Mono", monospace';
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(11, 15, 23, 0.88)';
      ctx.fillRect(wx - 4, wy - 14, tw + 10, 18);
      ctx.fillStyle = handStroke;
      ctx.fillText(label, wx + 1, wy - 1);
    }
  }
}
