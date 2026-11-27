import { RecognizedShapeName, ShapeRecognitionResult } from '../types/vision';

export interface Point2D {
  x: number;
  y: number;
}

function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function perpendicularDistance(pt: Point2D, lineStart: Point2D, lineEnd: Point2D): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const mag = Math.hypot(dx, dy);
  if (mag < 1e-6) return dist(pt, lineStart);
  return Math.abs(dy * pt.x - dx * pt.y + lineEnd.x * lineStart.y - lineEnd.y * lineStart.x) / mag;
}

export function douglasPeucker(points: Point2D[], epsilon: number): Point2D[] {
  if (points.length <= 2) return points;
  let maxDist = 0;
  let index = 0;
  const end = points.length - 1;

  for (let i = 1; i < end; i++) {
    const d = perpendicularDistance(points[i], points[0], points[end]);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }

  if (maxDist > epsilon) {
    const left = douglasPeucker(points.slice(0, index + 1), epsilon);
    const right = douglasPeucker(points.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [points[0], points[end]];
}

export function smoothTrajectory(points: Point2D[], passes = 2): Point2D[] {
  if (points.length < 3) return points;
  let current = points;
  for (let p = 0; p < passes; p++) {
    const next: Point2D[] = [current[0]];
    for (let i = 1; i < current.length - 1; i++) {
      next.push({
        x: (current[i - 1].x + current[i].x * 2 + current[i + 1].x) / 4,
        y: (current[i - 1].y + current[i].y * 2 + current[i + 1].y) / 4,
      });
    }
    next.push(current[current.length - 1]);
    current = next;
  }
  return current;
}

function polygonArea(pts: Point2D[]): number {
  if (pts.length < 3) return 0;
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    area += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return Math.abs(area) / 2;
}

function pathLength(pts: Point2D[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += dist(pts[i - 1], pts[i]);
  }
  return total;
}

function generateCleanShape(
  shape: RecognizedShapeName,
  minX: number,
  minY: number,
  width: number,
  height: number,
  startPt: Point2D,
  endPt: Point2D
): Point2D[] | undefined {
  const cx = minX + width / 2;
  const cy = minY + height / 2;
  const rx = width / 2;
  const ry = height / 2;

  if (shape === 'Straight Line') {
    return [startPt, endPt];
  }
  if (shape === 'Circle') {
    const r = (rx + ry) / 2;
    return Array.from({ length: 65 }, (_, i) => {
      const a = (i / 64) * Math.PI * 2;
      return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
    });
  }
  if (shape === 'Oval') {
    return Array.from({ length: 65 }, (_, i) => {
      const a = (i / 64) * Math.PI * 2;
      return { x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry };
    });
  }
  if (shape === 'Square') {
    const half = Math.max(rx, ry);
    return [
      { x: cx - half, y: cy - half },
      { x: cx + half, y: cy - half },
      { x: cx + half, y: cy + half },
      { x: cx - half, y: cy + half },
      { x: cx - half, y: cy - half },
    ];
  }
  if (shape === 'Rectangle') {
    return [
      { x: minX, y: minY },
      { x: minX + width, y: minY },
      { x: minX + width, y: minY + height },
      { x: minX, y: minY + height },
      { x: minX, y: minY },
    ];
  }
  if (shape === 'Triangle') {
    return [
      { x: cx, y: minY },
      { x: minX + width, y: minY + height },
      { x: minX, y: minY + height },
      { x: cx, y: minY },
    ];
  }
  if (shape === 'Pentagon' || shape === 'Hexagon') {
    const sides = shape === 'Pentagon' ? 5 : 6;
    const r = Math.min(rx, ry);
    const pts: Point2D[] = [];
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
    return pts;
  }
  if (shape === 'Star') {
    const outerR = Math.min(rx, ry);
    const innerR = outerR * 0.42;
    const pts: Point2D[] = [];
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? outerR : innerR;
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
    return pts;
  }
  if (shape === 'Heart') {
    const pts: Point2D[] = [];
    const scale = Math.min(width, height) / 34;
    for (let i = 0; i <= 72; i++) {
      const t = (i / 72) * Math.PI * 2;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      pts.push({ x: cx + hx * scale, y: cy + hy * scale });
    }
    return pts;
  }
  if (shape === 'Arrow') {
    const angle = Math.atan2(endPt.y - startPt.y, endPt.x - startPt.x);
    const headLen = Math.min(36, Math.max(18, dist(startPt, endPt) * 0.25));
    return [
      startPt,
      endPt,
      {
        x: endPt.x - headLen * Math.cos(angle - Math.PI / 6),
        y: endPt.y - headLen * Math.sin(angle - Math.PI / 6),
      },
      endPt,
      {
        x: endPt.x - headLen * Math.cos(angle + Math.PI / 6),
        y: endPt.y - headLen * Math.sin(angle + Math.PI / 6),
      },
    ];
  }
  if (shape === 'Spiral') {
    const maxR = Math.min(rx, ry);
    const pts: Point2D[] = [];
    const turns = 2.5;
    for (let i = 0; i <= 80; i++) {
      const t = i / 80;
      const a = t * turns * Math.PI * 2;
      const r = t * maxR;
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
    return pts;
  }
  return undefined;
}

export function recognizeShape(rawPoints: Point2D[]): ShapeRecognitionResult {
  if (rawPoints.length < 4) {
    return {
      shape: 'Freeform',
      confidence: 0,
      vertexCount: rawPoints.length,
      circularity: 0,
      aspectRatio: 1,
    };
  }

  const pts = rawPoints.length >= 24 ? smoothTrajectory(rawPoints, 1) : rawPoints;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let sumX = 0;
  let sumY = 0;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
    sumX += p.x;
    sumY += p.y;
  }

  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);
  const diag = Math.hypot(width, height);
  const aspectRatio = Math.round((width / height) * 100) / 100;

  const startPt = pts[0];
  const endPt = pts[pts.length - 1];
  const endGap = dist(startPt, endPt);
  const isClosed = endGap < diag * 0.34;
  const totalLen = pathLength(pts);

  // 1. Straight line check
  const directDist = dist(startPt, endPt);
  if (directDist > 25 && totalLen / Math.max(1, directDist) < 1.14) {
    return {
      shape: 'Straight Line',
      confidence: Math.min(0.98, 1 - (totalLen / directDist - 1) * 2),
      vertexCount: 2,
      circularity: 0,
      aspectRatio,
      cleanPoints: generateCleanShape('Straight Line', minX, minY, width, height, startPt, endPt),
    };
  }

  // 2. Open-path Spiral vs Arrow detection
  const cx = sumX / pts.length;
  const cy = sumY / pts.length;

  if (!isClosed) {
    // Check total angular winding around centroid for spiral
    let totalAngle = 0;
    const radii: number[] = [];
    for (let i = 1; i < pts.length; i++) {
      const a1 = Math.atan2(pts[i - 1].y - cy, pts[i - 1].x - cx);
      const a2 = Math.atan2(pts[i].y - cy, pts[i].x - cx);
      let da = a2 - a1;
      if (da > Math.PI) da -= Math.PI * 2;
      if (da < -Math.PI) da += Math.PI * 2;
      totalAngle += da;
      radii.push(dist(pts[i], { x: cx, y: cy }));
    }

    const turns = Math.abs(totalAngle) / (Math.PI * 2);
    const firstThirdR = radii.slice(0, Math.floor(radii.length / 3));
    const lastThirdR = radii.slice(Math.floor((radii.length * 2) / 3));
    const avgFirstR = firstThirdR.reduce((a, b) => a + b, 0) / Math.max(1, firstThirdR.length);
    const avgLastR = lastThirdR.reduce((a, b) => a + b, 0) / Math.max(1, lastThirdR.length);

    if (turns >= 1.35 && (avgLastR > avgFirstR * 1.35 || avgFirstR > avgLastR * 1.35)) {
      return {
        shape: 'Spiral',
        confidence: Math.min(0.95, 0.72 + Math.min(0.23, (turns - 1.3) * 0.15)),
        vertexCount: pts.length,
        circularity: 0.4,
        aspectRatio,
        cleanPoints: generateCleanShape('Spiral', minX, minY, width, height, startPt, endPt),
      };
    }

    // Check Arrow: simplified vertices 3..6 with a sharp reversal near one end
    const approxOpen = douglasPeucker(pts, diag * 0.045);
    if (approxOpen.length >= 3 && approxOpen.length <= 7) {
      const lastSeg = dist(approxOpen[approxOpen.length - 2], approxOpen[approxOpen.length - 1]);
      const mainSeg = dist(approxOpen[0], approxOpen[approxOpen.length - 2]);
      if (lastSeg < mainSeg * 0.65 && directDist > diag * 0.45) {
        return {
          shape: 'Arrow',
          confidence: 0.86,
          vertexCount: approxOpen.length,
          circularity: 0.2,
          aspectRatio,
          cleanPoints: generateCleanShape('Arrow', minX, minY, width, height, startPt, approxOpen[1]),
        };
      }
    }
  }

  // 3. Closed polygon / curve geometry analysis
  const closedPts =
    dist(pts[0], pts[pts.length - 1]) < diag * 0.04 ? pts : [...pts, pts[0]];
  const area = polygonArea(closedPts);
  const perim = pathLength(closedPts);
  const circularity = perim > 0 ? (4 * Math.PI * area) / (perim * perim) : 0;

  const approx = douglasPeucker(closedPts, diag * 0.042);
  // Remove duplicate closing vertex
  const vertices =
    approx.length > 1 && dist(approx[0], approx[approx.length - 1]) < diag * 0.08
      ? approx.slice(0, -1)
      : approx;

  const vCount = vertices.length;

  // Radial variance check (useful for Circle vs Star vs Heart)
  const radii = pts.map((p) => dist(p, { x: cx, y: cy }));
  const meanR = radii.reduce((a, b) => a + b, 0) / radii.length;
  const stdR = Math.sqrt(
    radii.reduce((acc, r) => acc + Math.pow(r - meanR, 2), 0) / radii.length
  );
  const radialCoeffVar = meanR > 0 ? stdR / meanR : 1;

  // Heart detection: upper cleft (dip near top-center) and pointed bottom
  const boxCx = (minX + maxX) / 2;
  const boxCy = (minY + maxY) / 2;
  const topMidPts = pts.filter((p) => Math.abs(p.x - boxCx) < width * 0.08 && p.y < boxCy);
  const topLeftRightPts = pts.filter((p) => Math.abs(p.x - boxCx) > width * 0.14 && p.y < boxCy);
  const minTopMidY = topMidPts.length > 0 ? Math.min(...topMidPts.map((p) => p.y)) : minY;
  const minSideY = topLeftRightPts.length > 0 ? Math.min(...topLeftRightPts.map((p) => p.y)) : minY;
  const hasTopCleft = minTopMidY - minSideY > height * 0.06;
  const bottomPts = pts.filter((p) => p.y > minY + height * 0.84);
  const bottomSpread =
    bottomPts.length > 0
      ? Math.max(...bottomPts.map((p) => p.x)) - Math.min(...bottomPts.map((p) => p.x))
      : width;

  if (hasTopCleft && bottomSpread < width * 0.45 && vCount >= 6) {
    return {
      shape: 'Heart',
      confidence: 0.87,
      vertexCount: vCount,
      circularity: Math.round(circularity * 100) / 100,
      aspectRatio,
      cleanPoints: generateCleanShape('Heart', minX, minY, width, height, startPt, endPt),
    };
  }

  // Star detection: alternating radial peaks/valleys (>= 8 vertices and low circularity)
  if (vCount >= 8 && vCount <= 13 && radialCoeffVar > 0.2 && circularity < 0.56) {
    return {
      shape: 'Star',
      confidence: 0.88,
      vertexCount: vCount,
      circularity: Math.round(circularity * 100) / 100,
      aspectRatio,
      cleanPoints: generateCleanShape('Star', minX, minY, width, height, startPt, endPt),
    };
  }

  if (vCount === 3) {
    return {
      shape: 'Triangle',
      confidence: 0.92,
      vertexCount: 3,
      circularity: Math.round(circularity * 100) / 100,
      aspectRatio,
      cleanPoints: generateCleanShape('Triangle', minX, minY, width, height, startPt, endPt),
    };
  }

  if (vCount === 4) {
    const isSquare = aspectRatio >= 0.8 && aspectRatio <= 1.25;
    const shape: RecognizedShapeName = isSquare ? 'Square' : 'Rectangle';
    return {
      shape,
      confidence: 0.91,
      vertexCount: 4,
      circularity: Math.round(circularity * 100) / 100,
      aspectRatio,
      cleanPoints: generateCleanShape(shape, minX, minY, width, height, startPt, endPt),
    };
  }

  if (vCount === 5 && circularity < 0.91) {
    return {
      shape: 'Pentagon',
      confidence: 0.86,
      vertexCount: 5,
      circularity: Math.round(circularity * 100) / 100,
      aspectRatio,
      cleanPoints: generateCleanShape('Pentagon', minX, minY, width, height, startPt, endPt),
    };
  }

  if (vCount === 6 && circularity < 0.94) {
    return {
      shape: 'Hexagon',
      confidence: 0.85,
      vertexCount: 6,
      circularity: Math.round(circularity * 100) / 100,
      aspectRatio,
      cleanPoints: generateCleanShape('Hexagon', minX, minY, width, height, startPt, endPt),
    };
  }

  if (circularity >= 0.68 || (vCount >= 7 && radialCoeffVar < 0.18)) {
    const isCircle = aspectRatio >= 0.78 && aspectRatio <= 1.28;
    const shape: RecognizedShapeName = isCircle ? 'Circle' : 'Oval';
    return {
      shape,
      confidence: Math.min(0.96, 0.74 + circularity * 0.22),
      vertexCount: vCount,
      circularity: Math.round(circularity * 100) / 100,
      aspectRatio,
      cleanPoints: generateCleanShape(shape, minX, minY, width, height, startPt, endPt),
    };
  }

  return {
    shape: 'Freeform',
    confidence: 0.55,
    vertexCount: vCount,
    circularity: Math.round(circularity * 100) / 100,
    aspectRatio,
  };
}
