import * as tf from '@tensorflow/tfjs';
import type { MobileNet } from '@tensorflow-models/mobilenet';
import { BoundingBox, HandAnalysis } from '../types/vision';

export interface CustomObjectProfile {
  id: string;
  label: string;
  embedding: number[];
  createdAt: number;
}

export interface HybridDetection {
  className: string;
  score: number;
  bbox: [number, number, number, number]; // pixel [x, y, w, h]
}

const CUSTOM_OBJECTS_STORAGE_KEY = 'visionx_custom_objects_v1';

// ImageNet -> Friendly Everyday Object Names (covers non-COCO items like earbuds & close-up books)
const IMAGENET_SYNONYM_MAP: Array<{ match: string[]; label: string; minProb: number }> = [
  {
    match: ['book jacket', 'dust cover', 'comic book', 'ring-binder', 'binder'],
    label: 'book',
    minProb: 0.16,
  },
  {
    match: ['ipod', 'stethoscope', 'microphone', 'loudspeaker', 'earpiece', 'hearing aid'],
    label: 'earbuds',
    minProb: 0.18,
  },
  {
    match: ['sunglasses', 'sunglass'],
    label: 'glasses',
    minProb: 0.22,
  },
  {
    match: ['digital watch', 'stopwatch', 'analog clock'],
    label: 'watch',
    minProb: 0.22,
  },
  {
    match: ['ballpoint', 'fountain pen', 'quill'],
    label: 'pen',
    minProb: 0.22,
  },
  {
    match: ['water bottle', 'pop bottle', 'beer bottle', 'pill bottle'],
    label: 'bottle',
    minProb: 0.22,
  },
  {
    match: ['cellular telephone', 'cellphone', 'hand-held computer'],
    label: 'cell phone',
    minProb: 0.22,
  },
];

let offscreenCanvas: HTMLCanvasElement | null = null;

function getCropCanvas(): HTMLCanvasElement {
  if (!offscreenCanvas) {
    offscreenCanvas = document.createElement('canvas');
    offscreenCanvas.width = 224;
    offscreenCanvas.height = 224;
  }
  return offscreenCanvas;
}

export function getFocusRegion(hands: HandAnalysis[]): BoundingBox {
  if (hands.length > 0 && hands[0].landmarks.length >= 21) {
    const lm = hands[0].landmarks;
    let minX = 1;
    let minY = 1;
    let maxX = 0;
    let maxY = 0;
    for (const p of lm) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    const padX = 0.08;
    const padY = 0.08;
    const x = Math.max(0, minX - padX);
    const y = Math.max(0, minY - padY);
    const w = Math.min(1 - x, maxX - minX + padX * 2);
    const h = Math.min(1 - y, maxY - minY + padY * 2);
    if (w > 0.12 && h > 0.12) {
      return { x, y, width: w, height: h };
    }
  }
  // Default center focus zone
  return { x: 0.25, y: 0.18, width: 0.5, height: 0.64 };
}

function drawRegionToCropCanvas(
  video: HTMLVideoElement,
  region: BoundingBox
): HTMLCanvasElement {
  const canvas = getCropCanvas();
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const sx = Math.max(0, Math.floor(region.x * video.videoWidth));
  const sy = Math.max(0, Math.floor(region.y * video.videoHeight));
  const sw = Math.max(16, Math.floor(region.width * video.videoWidth));
  const sh = Math.max(16, Math.floor(region.height * video.videoHeight));

  ctx.clearRect(0, 0, 224, 224);
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, 224, 224);
  return canvas;
}

function cosineSim(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom > 0 ? dot / denom : 0;
}

export async function extractMobileNetEmbedding(
  model: MobileNet,
  video: HTMLVideoElement,
  region: BoundingBox
): Promise<number[]> {
  const crop = drawRegionToCropCanvas(video, region);
  const tensor = model.infer(crop, true);
  try {
    const data = await tensor.data();
    const arr = Array.from(data);
    const norm = Math.sqrt(arr.reduce((acc, v) => acc + v * v, 0)) || 1;
    return arr.map((v) => v / norm);
  } finally {
    tf.dispose(tensor);
  }
}

export async function runHybridFocusDetection(
  model: MobileNet,
  video: HTMLVideoElement,
  hands: HandAnalysis[],
  existingClasses: Set<string>,
  customProfiles: CustomObjectProfile[],
  allowedClasses: string[]
): Promise<HybridDetection[]> {
  const region = getFocusRegion(hands);
  const crop = drawRegionToCropCanvas(video, region);
  const results: HybridDetection[] = [];

  const allowSet =
    allowedClasses.length > 0
      ? new Set(allowedClasses.map((c) => c.toLowerCase()))
      : null;

  const pxBox: [number, number, number, number] = [
    region.x * video.videoWidth,
    region.y * video.videoHeight,
    region.width * video.videoWidth,
    region.height * video.videoHeight,
  ];

  // 1. Check Custom Few-Shot Enrolled Objects (e.g. Earbuds, AirPods, etc.)
  if (customProfiles.length > 0) {
    const tensor = model.infer(crop, true);
    let embedding: number[] = [];
    try {
      const raw = await tensor.data();
      const arr = Array.from(raw);
      const norm = Math.sqrt(arr.reduce((acc, v) => acc + v * v, 0)) || 1;
      embedding = arr.map((v) => v / norm);
    } finally {
      tf.dispose(tensor);
    }

    let bestProfile: CustomObjectProfile | null = null;
    let bestSim = 0;
    for (const profile of customProfiles) {
      const sim = cosineSim(embedding, profile.embedding);
      if (sim > bestSim) {
        bestSim = sim;
        bestProfile = profile;
      }
    }

    if (bestProfile && bestSim >= 0.78) {
      results.push({
        className: bestProfile.label.toLowerCase(),
        score: Math.min(0.99, bestSim),
        bbox: pxBox,
      });
    }
  }

  // 2. Check MobileNet ImageNet classification for book / earbuds / accessories
  try {
    const predictions = await model.classify(crop, 5);
    for (const pred of predictions) {
      const lower = pred.className.toLowerCase();
      for (const mapping of IMAGENET_SYNONYM_MAP) {
        if (pred.probability < mapping.minProb) continue;
        if (!mapping.match.some((kw) => lower.includes(kw))) continue;
        if (existingClasses.has(mapping.label)) continue;
        if (allowSet && !allowSet.has(mapping.label)) continue;
        if (results.some((r) => r.className === mapping.label)) continue;

        results.push({
          className: mapping.label,
          score: Math.min(0.95, Math.max(0.45, pred.probability * 1.45)),
          bbox: pxBox,
        });
      }
    }
  } catch {
    // ignore transient classification error
  }

  return results;
}

export function loadStoredCustomObjects(): CustomObjectProfile[] {
  try {
    const raw = localStorage.getItem(CUSTOM_OBJECTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredCustomObjects(items: CustomObjectProfile[]): void {
  try {
    localStorage.setItem(CUSTOM_OBJECTS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}
