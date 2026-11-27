import type { DetectedObject } from '@tensorflow-models/coco-ssd';
import { BoundingBox, ObjectInteraction, TrackedObject } from '../types/vision';

// Original 16 classes + 20 newly added named COCO object classes = 36 core named objects
export const CORE_16_CLASSES = [
  'person',
  'car',
  'bus',
  'bicycle',
  'motorcycle',
  'bottle',
  'chair',
  'laptop',
  'cell phone',
  'book',
  'dog',
  'cat',
  'bird',
  'cup',
  'keyboard',
  'mouse',
] as const;

export const ADDED_20_CLASSES = [
  'backpack',
  'umbrella',
  'handbag',
  'suitcase',
  'tie',
  'wine glass',
  'fork',
  'knife',
  'spoon',
  'bowl',
  'banana',
  'apple',
  'orange',
  'couch',
  'potted plant',
  'bed',
  'dining table',
  'tv',
  'remote',
  'clock',
  'earbuds',
  'glasses',
  'watch',
  'pen',
] as const;

export const SUGGESTED_COCO_CLASSES = [
  ...CORE_16_CLASSES,
  ...ADDED_20_CLASSES,
] as const;

export const ALL_COCO_CLASSES = [
  'person', 'bicycle', 'car', 'motorcycle', 'airplane', 'bus', 'train', 'truck', 'boat',
  'traffic light', 'fire hydrant', 'stop sign', 'parking meter', 'bench', 'bird', 'cat',
  'dog', 'horse', 'sheep', 'cow', 'elephant', 'bear', 'zebra', 'giraffe', 'backpack',
  'umbrella', 'handbag', 'tie', 'suitcase', 'frisbee', 'skis', 'snowboard', 'sports ball',
  'kite', 'baseball bat', 'baseball glove', 'skateboard', 'surfboard', 'tennis racket',
  'bottle', 'wine glass', 'cup', 'fork', 'knife', 'spoon', 'bowl', 'banana', 'apple',
  'sandwich', 'orange', 'broccoli', 'carrot', 'hot dog', 'pizza', 'donut', 'cake',
  'chair', 'couch', 'potted plant', 'bed', 'dining table', 'toilet', 'tv', 'laptop',
  'mouse', 'remote', 'keyboard', 'cell phone', 'microwave', 'oven', 'toaster', 'sink',
  'refrigerator', 'book', 'clock', 'vase', 'scissors', 'teddy bear', 'hair drier', 'toothbrush',
  'earbuds', 'glasses', 'watch', 'pen',
] as const;

export type ObjectCategoryGroup =
  | 'People & Animals'
  | 'Electronics'
  | 'Everyday & Carry'
  | 'Kitchen & Dining'
  | 'Furniture & Home'
  | 'Vehicles & Street';

const CATEGORY_MAP: Record<string, ObjectCategoryGroup> = {
  person: 'People & Animals',
  bird: 'People & Animals',
  cat: 'People & Animals',
  dog: 'People & Animals',
  horse: 'People & Animals',
  sheep: 'People & Animals',
  cow: 'People & Animals',
  elephant: 'People & Animals',
  bear: 'People & Animals',
  zebra: 'People & Animals',
  giraffe: 'People & Animals',

  laptop: 'Electronics',
  'cell phone': 'Electronics',
  keyboard: 'Electronics',
  mouse: 'Electronics',
  tv: 'Electronics',
  remote: 'Electronics',
  earbuds: 'Electronics',
  microwave: 'Electronics',
  oven: 'Electronics',
  toaster: 'Electronics',
  refrigerator: 'Electronics',
  'hair drier': 'Electronics',

  backpack: 'Everyday & Carry',
  umbrella: 'Everyday & Carry',
  handbag: 'Everyday & Carry',
  tie: 'Everyday & Carry',
  suitcase: 'Everyday & Carry',
  book: 'Everyday & Carry',
  clock: 'Everyday & Carry',
  glasses: 'Everyday & Carry',
  watch: 'Everyday & Carry',
  pen: 'Everyday & Carry',
  vase: 'Everyday & Carry',
  scissors: 'Everyday & Carry',
  'teddy bear': 'Everyday & Carry',
  toothbrush: 'Everyday & Carry',
  frisbee: 'Everyday & Carry',
  skis: 'Everyday & Carry',
  snowboard: 'Everyday & Carry',
  'sports ball': 'Everyday & Carry',
  kite: 'Everyday & Carry',
  'baseball bat': 'Everyday & Carry',
  'baseball glove': 'Everyday & Carry',
  skateboard: 'Everyday & Carry',
  surfboard: 'Everyday & Carry',
  'tennis racket': 'Everyday & Carry',

  bottle: 'Kitchen & Dining',
  'wine glass': 'Kitchen & Dining',
  cup: 'Kitchen & Dining',
  fork: 'Kitchen & Dining',
  knife: 'Kitchen & Dining',
  spoon: 'Kitchen & Dining',
  bowl: 'Kitchen & Dining',
  banana: 'Kitchen & Dining',
  apple: 'Kitchen & Dining',
  sandwich: 'Kitchen & Dining',
  orange: 'Kitchen & Dining',
  broccoli: 'Kitchen & Dining',
  carrot: 'Kitchen & Dining',
  'hot dog': 'Kitchen & Dining',
  pizza: 'Kitchen & Dining',
  donut: 'Kitchen & Dining',
  cake: 'Kitchen & Dining',

  chair: 'Furniture & Home',
  couch: 'Furniture & Home',
  'potted plant': 'Furniture & Home',
  bed: 'Furniture & Home',
  'dining table': 'Furniture & Home',
  toilet: 'Furniture & Home',
  sink: 'Furniture & Home',
  bench: 'Furniture & Home',

  bicycle: 'Vehicles & Street',
  car: 'Vehicles & Street',
  motorcycle: 'Vehicles & Street',
  airplane: 'Vehicles & Street',
  bus: 'Vehicles & Street',
  train: 'Vehicles & Street',
  truck: 'Vehicles & Street',
  boat: 'Vehicles & Street',
  'traffic light': 'Vehicles & Street',
  'fire hydrant': 'Vehicles & Street',
  'stop sign': 'Vehicles & Street',
  'parking meter': 'Vehicles & Street',
};

export function getObjectCategory(className: string): ObjectCategoryGroup {
  return CATEGORY_MAP[className.toLowerCase()] ?? 'Everyday & Carry';
}

function computeZone(bbox: BoundingBox): string {
  const cx = bbox.x + bbox.width / 2;
  const cy = bbox.y + bbox.height / 2;
  const vZone = cy < 0.33 ? 'Top' : cy > 0.67 ? 'Bottom' : 'Mid';
  const hZone = cx < 0.33 ? 'Left' : cx > 0.67 ? 'Right' : 'Center';
  return `${vZone}-${hZone}`;
}

function computeIoU(a: BoundingBox, b: BoundingBox): number {
  const xA = Math.max(a.x, b.x);
  const yA = Math.max(a.y, b.y);
  const xB = Math.min(a.x + a.width, b.x + b.width);
  const yB = Math.min(a.y + a.height, b.y + b.height);

  const interW = Math.max(0, xB - xA);
  const interH = Math.max(0, yB - yA);
  const interArea = interW * interH;
  if (interArea <= 0) return 0;

  const unionArea = a.width * a.height + b.width * b.height - interArea;
  return unionArea > 0 ? interArea / unionArea : 0;
}

export class MultiObjectTracker {
  private nextTrackId = 1;
  private activeTracks: TrackedObject[] = [];
  private readonly maxMissedMs = 900;

  public reset() {
    this.activeTracks = [];
    this.nextTrackId = 1;
  }

  public update(
    detections: DetectedObject[],
    frameWidth: number,
    frameHeight: number,
    nowMs: number,
    confidenceThreshold: number,
    allowedClasses: string[]
  ): TrackedObject[] {
    if (frameWidth <= 0 || frameHeight <= 0) return [];

    const allowSet = new Set(allowedClasses.map((c) => c.toLowerCase()));
    const filtered = detections.filter((d) => {
      if (d.score < confidenceThreshold) return false;
      if (allowSet.size > 0 && !allowSet.has(d.class.toLowerCase())) return false;
      return true;
    });

    const normalizedDetections = filtered.map((d) => {
      const [bx, by, bw, bh] = d.bbox;
      return {
        className: d.class,
        score: d.score,
        bbox: {
          x: Math.max(0, bx / frameWidth),
          y: Math.max(0, by / frameHeight),
          width: Math.min(1, bw / frameWidth),
          height: Math.min(1, bh / frameHeight),
        },
      };
    });

    const matchedTrackIndices = new Set<number>();
    const updatedTracks: TrackedObject[] = [];

    for (const det of normalizedDetections) {
      let bestTrackIdx = -1;
      let bestScore = 0;

      for (let i = 0; i < this.activeTracks.length; i++) {
        if (matchedTrackIndices.has(i)) continue;
        const track = this.activeTracks[i];
        if (track.className !== det.className) continue;

        const iou = computeIoU(track.bbox, det.bbox);
        const cx1 = track.bbox.x + track.bbox.width / 2;
        const cy1 = track.bbox.y + track.bbox.height / 2;
        const cx2 = det.bbox.x + det.bbox.width / 2;
        const cy2 = det.bbox.y + det.bbox.height / 2;
        const dist = Math.hypot(cx1 - cx2, cy1 - cy2);

        const matchScore = iou > 0.15 ? iou : dist < 0.14 ? 0.15 - dist : 0;
        if (matchScore > bestScore) {
          bestScore = matchScore;
          bestTrackIdx = i;
        }
      }

      if (bestTrackIdx !== -1) {
        matchedTrackIndices.add(bestTrackIdx);
        const prev = this.activeTracks[bestTrackIdx];
        const alpha = 0.65;
        const smoothedBox: BoundingBox = {
          x: prev.bbox.x * (1 - alpha) + det.bbox.x * alpha,
          y: prev.bbox.y * (1 - alpha) + det.bbox.y * alpha,
          width: prev.bbox.width * (1 - alpha) + det.bbox.width * alpha,
          height: prev.bbox.height * (1 - alpha) + det.bbox.height * alpha,
        };
        updatedTracks.push({
          trackId: prev.trackId,
          className: det.className,
          category: getObjectCategory(det.className),
          score: det.score,
          bbox: smoothedBox,
          framesSeen: prev.framesSeen + 1,
          firstSeenMs: prev.firstSeenMs,
          lastSeenMs: nowMs,
          dwellMs: Math.round(nowMs - prev.firstSeenMs),
          areaPct: Math.round(smoothedBox.width * smoothedBox.height * 1000) / 10,
          zone: computeZone(smoothedBox),
        });
      } else {
        updatedTracks.push({
          trackId: this.nextTrackId++,
          className: det.className,
          category: getObjectCategory(det.className),
          score: det.score,
          bbox: det.bbox,
          framesSeen: 1,
          firstSeenMs: nowMs,
          lastSeenMs: nowMs,
          dwellMs: 0,
          areaPct: Math.round(det.bbox.width * det.bbox.height * 1000) / 10,
          zone: computeZone(det.bbox),
        });
      }
    }

    const retained = this.activeTracks.filter(
      (t, idx) => !matchedTrackIndices.has(idx) && nowMs - t.lastSeenMs < this.maxMissedMs
    );

    this.activeTracks = [...updatedTracks, ...retained];
    return updatedTracks;
  }
}

export function countObjectsByClass(objects: TrackedObject[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const obj of objects) {
    counts[obj.className] = (counts[obj.className] || 0) + 1;
  }
  return counts;
}

export function computeObjectInteractions(objects: TrackedObject[]): ObjectInteraction[] {
  if (objects.length < 2) return [];
  const interactions: ObjectInteraction[] = [];
  for (let i = 0; i < objects.length; i++) {
    for (let j = i + 1; j < objects.length; j++) {
      const a = objects[i];
      const b = objects[j];
      const ax = a.bbox.x + a.bbox.width / 2;
      const ay = a.bbox.y + a.bbox.height / 2;
      const bx = b.bbox.x + b.bbox.width / 2;
      const by = b.bbox.y + b.bbox.height / 2;
      const dist = Math.hypot(ax - bx, ay - by);
      const iou = computeIoU(a.bbox, b.bbox);

      if (iou > 0.05 || dist < 0.38) {
        const subject = a.className === 'person' ? a : b.className === 'person' ? b : a;
        const target = subject === a ? b : a;
        interactions.push({
          id: `${subject.trackId}-${target.trackId}`,
          subjectLabel: `#${subject.trackId} ${subject.className}`,
          objectLabel: `#${target.trackId} ${target.className}`,
          distance: Math.round(dist * 100) / 100,
          relation: iou > 0.08 || dist < 0.22 ? 'Holding / Adjacent' : 'Nearby',
        });
      }
    }
  }
  return interactions.slice(0, 8);
}
