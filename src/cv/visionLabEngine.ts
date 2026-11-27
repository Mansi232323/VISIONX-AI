import * as tf from '@tensorflow/tfjs';
import type * as mobilenet from '@tensorflow-models/mobilenet';
import {
  CvFrameAnalytics,
  DlFrameAnalytics,
  DominantColorSwatch,
  KnnPrediction,
  KnnSampleClass,
  NormalizedPoint,
} from '../types/vision';

const KNN_STORAGE_KEY = 'visionx_knn_classifier_v1';
const SAMPLE_W = 80;
const SAMPLE_H = 60;

class VisionLabEngine {
  private workCanvas: HTMLCanvasElement | null = null;
  private workCtx: CanvasRenderingContext2D | null = null;
  private prevGray: Uint8Array | null = null;

  private ensureWorkCanvas() {
    if (!this.workCanvas) {
      this.workCanvas = document.createElement('canvas');
      this.workCanvas.width = SAMPLE_W;
      this.workCanvas.height = SAMPLE_H;
      this.workCtx = this.workCanvas.getContext('2d', { willReadFrequently: true });
    }
    return { canvas: this.workCanvas, ctx: this.workCtx };
  }

  public computeCvAnalytics(
    video: HTMLVideoElement,
    mirrored: boolean,
    sobelCanvas: HTMLCanvasElement | null,
    motionCanvas: HTMLCanvasElement | null
  ): CvFrameAnalytics {
    const { ctx } = this.ensureWorkCanvas();
    const fallback: CvFrameAnalytics = {
      meanLuminance: 0,
      exposureStatus: 'Balanced',
      histogram: new Array(16).fill(0),
      sharpnessVariance: 0,
      focusQuality: 'Moderate',
      motionEnergyPct: 0,
      motionCentroid: null,
      dominantColors: [],
      tfMemory: {
        numTensors: tf.memory().numTensors,
        numDataBuffers: tf.memory().numDataBuffers,
        numBytesMb: Math.round((tf.memory().numBytes / (1024 * 1024)) * 10) / 10,
        backend: tf.getBackend() || 'webgl',
      },
    };

    if (!ctx || video.videoWidth === 0 || video.videoHeight === 0) {
      return fallback;
    }

    ctx.save();
    ctx.clearRect(0, 0, SAMPLE_W, SAMPLE_H);
    if (mirrored) {
      ctx.translate(SAMPLE_W, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, SAMPLE_W, SAMPLE_H);
    ctx.restore();

    const img = ctx.getImageData(0, 0, SAMPLE_W, SAMPLE_H);
    const data = img.data;
    const totalPixels = SAMPLE_W * SAMPLE_H;

    // 1. Grayscale, Luminance Histogram (16 bins), and Pixel Pool for K-Means
    const gray = new Uint8Array(totalPixels);
    const hist = new Array<number>(16).fill(0);
    let lumSum = 0;

    // Subsample every 2nd pixel for K-Means color quantization
    const colorPoints: Array<[number, number, number]> = [];

    for (let i = 0; i < totalPixels; i++) {
      const idx = i * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      // Rec. 709 luminance
      const y = Math.min(255, Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b));
      gray[i] = y;
      lumSum += y;
      hist[Math.min(15, y >> 4)] += 1;

      if (i % 3 === 0) {
        colorPoints.push([r, g, b]);
      }
    }

    const meanLuminance = Math.round(lumSum / totalPixels);
    const exposureStatus: CvFrameAnalytics['exposureStatus'] =
      meanLuminance < 68 ? 'Underexposed' : meanLuminance > 192 ? 'Overexposed' : 'Balanced';
    const maxBin = Math.max(1, ...hist);
    const normalizedHist = hist.map((v) => Math.round((v / maxBin) * 100));

    // 2. Laplacian Focus / Sharpness Variance + Optical Sobel Magnitude
    let lapSum = 0;
    let lapSqSum = 0;
    let lapCount = 0;

    const sobelData = sobelCanvas ? new Uint8ClampedArray(totalPixels * 4) : null;

    for (let y = 1; y < SAMPLE_H - 1; y++) {
      for (let x = 1; x < SAMPLE_W - 1; x++) {
        const idx = y * SAMPLE_W + x;
        const c = gray[idx];
        const l = gray[idx - 1];
        const r = gray[idx + 1];
        const u = gray[idx - SAMPLE_W];
        const d = gray[idx + SAMPLE_W];

        const lap = l + r + u + d - 4 * c;
        lapSum += lap;
        lapSqSum += lap * lap;
        lapCount += 1;

        if (sobelData) {
          const tl = gray[(y - 1) * SAMPLE_W + (x - 1)];
          const tr = gray[(y - 1) * SAMPLE_W + (x + 1)];
          const bl = gray[(y + 1) * SAMPLE_W + (x - 1)];
          const br = gray[(y + 1) * SAMPLE_W + (x + 1)];

          const gx = -tl + tr - 2 * l + 2 * r - bl + br;
          const gy = -tl - 2 * u - tr + bl + 2 * d + br;
          const mag = Math.min(255, Math.round(Math.sqrt(gx * gx + gy * gy) * 0.75));
          const pIdx = idx * 4;
          sobelData[pIdx] = Math.min(255, Math.round(mag * 0.22));
          sobelData[pIdx + 1] = Math.min(255, Math.round(mag * 0.78));
          sobelData[pIdx + 2] = mag;
          sobelData[pIdx + 3] = 255;
        }
      }
    }

    const lapMean = lapCount > 0 ? lapSum / lapCount : 0;
    const sharpnessVariance = Math.round(
      Math.max(0, (lapCount > 0 ? lapSqSum / lapCount : 0) - lapMean * lapMean)
    );
    const focusQuality: CvFrameAnalytics['focusQuality'] =
      sharpnessVariance < 110 ? 'Soft / Blur' : sharpnessVariance < 320 ? 'Moderate' : 'Sharp';

    if (sobelCanvas && sobelData) {
      if (sobelCanvas.width !== SAMPLE_W || sobelCanvas.height !== SAMPLE_H) {
        sobelCanvas.width = SAMPLE_W;
        sobelCanvas.height = SAMPLE_H;
      }
      const sCtx = sobelCanvas.getContext('2d');
      if (sCtx) {
        sCtx.putImageData(new ImageData(sobelData, SAMPLE_W, SAMPLE_H), 0, 0);
      }
    }

    // 3. Temporal Optical Motion Energy & Centroid
    let motionPixels = 0;
    let sumMx = 0;
    let sumMy = 0;
    const motionData = motionCanvas ? new Uint8ClampedArray(totalPixels * 4) : null;

    if (this.prevGray && this.prevGray.length === gray.length) {
      for (let y = 0; y < SAMPLE_H; y++) {
        for (let x = 0; x < SAMPLE_W; x++) {
          const i = y * SAMPLE_W + x;
          const diff = Math.abs(gray[i] - this.prevGray[i]);
          const active = diff > 18;
          if (active) {
            motionPixels += 1;
            sumMx += x / SAMPLE_W;
            sumMy += y / SAMPLE_H;
          }
          if (motionData) {
            const pIdx = i * 4;
            const intensity = active ? Math.min(255, diff * 4) : 0;
            motionData[pIdx] = active ? 245 : 10;
            motionData[pIdx + 1] = active ? Math.min(255, Math.round(intensity * 0.65)) : 15;
            motionData[pIdx + 2] = active ? 40 : 24;
            motionData[pIdx + 3] = 255;
          }
        }
      }
    }
    this.prevGray = gray;

    if (motionCanvas && motionData) {
      if (motionCanvas.width !== SAMPLE_W || motionCanvas.height !== SAMPLE_H) {
        motionCanvas.width = SAMPLE_W;
        motionCanvas.height = SAMPLE_H;
      }
      const mCtx = motionCanvas.getContext('2d');
      if (mCtx) {
        mCtx.putImageData(new ImageData(motionData, SAMPLE_W, SAMPLE_H), 0, 0);
      }
    }

    const motionEnergyPct = Math.round((motionPixels / totalPixels) * 1000) / 10;
    const motionCentroid: NormalizedPoint | null =
      motionPixels > 12
        ? {
            x: mirrored ? 1 - sumMx / motionPixels : sumMx / motionPixels,
            y: sumMy / motionPixels,
          }
        : null;

    // 4. K-Means (k=5) Dominant Color Clustering
    const dominantColors = runKMeansColors(colorPoints, 5, 5);

    const mem = tf.memory();
    return {
      meanLuminance,
      exposureStatus,
      histogram: normalizedHist,
      sharpnessVariance,
      focusQuality,
      motionEnergyPct,
      motionCentroid,
      dominantColors,
      tfMemory: {
        numTensors: mem.numTensors,
        numDataBuffers: mem.numDataBuffers,
        numBytesMb: Math.round((mem.numBytes / (1024 * 1024)) * 10) / 10,
        backend: tf.getBackend() || 'webgl',
      },
    };
  }

  public async computeDlAnalytics(
    mn: mobilenet.MobileNet,
    video: HTMLVideoElement,
    knnClasses: KnnSampleClass[]
  ): Promise<DlFrameAnalytics | null> {
    if (video.videoWidth === 0 || video.videoHeight === 0) return null;

    let embeddingTensor: tf.Tensor | null = null;
    try {
      const topRaw = await mn.classify(video, 5);
      embeddingTensor = mn.infer(video, true);
      const rawData = await embeddingTensor.data();

      // Normalize 1024-D deep feature vector
      let sqSum = 0;
      let activeCount = 0;
      for (let i = 0; i < rawData.length; i++) {
        sqSum += rawData[i] * rawData[i];
        if (Math.abs(rawData[i]) > 0.08) activeCount += 1;
      }
      const featureNorm = Math.round(Math.sqrt(sqSum) * 100) / 100;
      const denom = Math.max(1e-6, Math.sqrt(sqSum));
      const fullVec = Array.from(rawData, (v) => v / denom);

      // Extract 48 evenly strided channels for visual barcode spectrum
      const stride = Math.max(1, Math.floor(fullVec.length / 48));
      const featurePreview: number[] = [];
      let maxPreview = 0.001;
      for (let i = 0; i < fullVec.length && featurePreview.length < 48; i += stride) {
        const absVal = Math.abs(fullVec[i]);
        featurePreview.push(absVal);
        if (absVal > maxPreview) maxPreview = absVal;
      }
      const scaledPreview = featurePreview.map((v) =>
        Math.min(100, Math.round((v / maxPreview) * 100))
      );

      const knnPrediction = predictKnnFromEmbedding(fullVec, knnClasses);

      return {
        topClasses: topRaw.map((c) => ({
          className: c.className.split(',')[0].trim(),
          probability: Math.round(c.probability * 100),
        })),
        featurePreview: scaledPreview,
        featureNorm,
        featureSparsityPct: Math.round((1 - activeCount / rawData.length) * 100),
        knnPrediction,
      };
    } catch {
      return null;
    } finally {
      if (embeddingTensor) {
        tf.dispose(embeddingTensor);
      }
    }
  }

  public async extractFullFrameEmbedding(
    mn: mobilenet.MobileNet,
    video: HTMLVideoElement
  ): Promise<number[]> {
    let tensor: tf.Tensor | null = null;
    try {
      tensor = mn.infer(video, true);
      const data = await tensor.data();
      let sq = 0;
      for (let i = 0; i < data.length; i++) sq += data[i] * data[i];
      const norm = Math.sqrt(sq) || 1;
      return Array.from(data, (v) => v / norm);
    } finally {
      if (tensor) tf.dispose(tensor);
    }
  }
}

function runKMeansColors(
  points: Array<[number, number, number]>,
  k: number,
  iterations: number
): DominantColorSwatch[] {
  if (points.length === 0) return [];
  const step = Math.max(1, Math.floor(points.length / k));
  const centroids: Array<[number, number, number]> = [];
  for (let c = 0; c < k; c++) {
    const p = points[Math.min(points.length - 1, c * step)];
    centroids.push([p[0], p[1], p[2]]);
  }

  const counts = new Array<number>(k).fill(0);
  const sums = Array.from({ length: k }, () => [0, 0, 0]);

  for (let it = 0; it < iterations; it++) {
    counts.fill(0);
    for (let c = 0; c < k; c++) {
      sums[c][0] = 0;
      sums[c][1] = 0;
      sums[c][2] = 0;
    }

    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let c = 0; c < k; c++) {
        const dr = p[0] - centroids[c][0];
        const dg = p[1] - centroids[c][1];
        const db = p[2] - centroids[c][2];
        const d = dr * dr + dg * dg + db * db;
        if (d < bestDist) {
          bestDist = d;
          bestIdx = c;
        }
      }
      counts[bestIdx] += 1;
      sums[bestIdx][0] += p[0];
      sums[bestIdx][1] += p[1];
      sums[bestIdx][2] += p[2];
    }

    for (let c = 0; c < k; c++) {
      if (counts[c] > 0) {
        centroids[c][0] = sums[c][0] / counts[c];
        centroids[c][1] = sums[c][1] / counts[c];
        centroids[c][2] = sums[c][2] / counts[c];
      }
    }
  }

  const total = Math.max(1, points.length);
  const swatches: DominantColorSwatch[] = centroids
    .map((c, idx) => {
      const toHex = (n: number) =>
        Math.max(0, Math.min(255, Math.round(n)))
          .toString(16)
          .padStart(2, '0');
      return {
        hex: `#${toHex(c[0])}${toHex(c[1])}${toHex(c[2])}`,
        pct: Math.round((counts[idx] / total) * 100),
      };
    })
    .filter((s) => s.pct > 0)
    .sort((a, b) => b.pct - a.pct);

  return swatches;
}

function predictKnnFromEmbedding(
  query: number[],
  classes: KnnSampleClass[]
): KnnPrediction | null {
  const validClasses = classes.filter((c) => c.samples.length > 0);
  if (validClasses.length === 0) return null;

  // Score every labeled sample via cosine similarity, then average Top-K (k=3) per class
  const rawScores = validClasses.map((cls) => {
    const sims = cls.samples
      .map((sample) => {
        let dot = 0;
        const len = Math.min(sample.length, query.length);
        for (let i = 0; i < len; i++) dot += sample[i] * query[i];
        return Math.max(0, dot);
      })
      .sort((a, b) => b - a);
    const k = Math.min(3, sims.length);
    const topMean = sims.slice(0, k).reduce((acc, v) => acc + v, 0) / k;
    return {
      label: cls.label,
      raw: topMean,
      sampleCount: cls.samples.length,
    };
  });

  // Temperature-scaled softmax for crisp human-readable probabilities
  const temp = 0.08;
  const maxRaw = Math.max(...rawScores.map((r) => r.raw));
  const exps = rawScores.map((r) => Math.exp((r.raw - maxRaw) / temp));
  const expSum = exps.reduce((acc, v) => acc + v, 0) || 1;

  const scores = rawScores
    .map((r, i) => ({
      label: r.label,
      score: Math.round((exps[i] / expSum) * 100),
      sampleCount: r.sampleCount,
    }))
    .sort((a, b) => b.score - a.score);

  return {
    topLabel: scores[0].label,
    confidence: scores[0].score,
    scores,
  };
}

export function loadStoredKnnClasses(): KnnSampleClass[] {
  try {
    const raw = localStorage.getItem(KNN_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredKnnClasses(classes: KnnSampleClass[]): void {
  try {
    localStorage.setItem(KNN_STORAGE_KEY, JSON.stringify(classes));
  } catch {
    // ignore storage quota errors
  }
}

export const visionLabEngine = new VisionLabEngine();
