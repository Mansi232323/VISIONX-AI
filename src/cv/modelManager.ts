import {
  FaceLandmarker,
  FilesetResolver,
  HandLandmarker,
  PoseLandmarker,
} from '@mediapipe/tasks-vision';
import * as tf from '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import * as mobilenet from '@tensorflow-models/mobilenet';
import { ModelStatus } from '../types/vision';

export interface ModelRuntimeInfo {
  face: {
    status: ModelStatus;
    loadTimeMs: number | null;
    delegate: 'GPU' | 'CPU';
    error: string | null;
    modelName: string;
  };
  hand: {
    status: ModelStatus;
    loadTimeMs: number | null;
    delegate: 'GPU' | 'CPU';
    error: string | null;
    modelName: string;
  };
  pose: {
    status: ModelStatus;
    loadTimeMs: number | null;
    delegate: 'GPU' | 'CPU';
    error: string | null;
    modelName: string;
  };
  object: {
    status: ModelStatus;
    loadTimeMs: number | null;
    backend: string;
    base: 'lite_mobilenet_v2' | 'mobilenet_v2';
    error: string | null;
    modelName: string;
  };
  mobilenet: {
    status: ModelStatus;
    loadTimeMs: number | null;
    error: string | null;
    modelName: string;
  };
}

const FACE_LANDMARKER_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const HAND_LANDMARKER_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const POSE_LANDMARKER_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const CDN_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm';

class VisionModelManager {
  private fileset: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>> | null = null;
  private faceLandmarker: FaceLandmarker | null = null;
  private handLandmarker: HandLandmarker | null = null;
  private poseLandmarker: PoseLandmarker | null = null;
  private objectModel: cocoSsd.ObjectDetection | null = null;
  private mobileNetModel: mobilenet.MobileNet | null = null;
  private loadedObjectBase: 'lite_mobilenet_v2' | 'mobilenet_v2' | null = null;

  private faceLoadingPromise: Promise<FaceLandmarker | null> | null = null;
  private handLoadingPromise: Promise<HandLandmarker | null> | null = null;
  private poseLoadingPromise: Promise<PoseLandmarker | null> | null = null;
  private objectLoadingPromise: Promise<cocoSsd.ObjectDetection | null> | null = null;
  private mobileNetLoadingPromise: Promise<mobilenet.MobileNet | null> | null = null;

  private listeners = new Set<() => void>();

  public info: ModelRuntimeInfo = {
    face: {
      status: 'idle',
      loadTimeMs: null,
      delegate: 'GPU',
      error: null,
      modelName: 'MediaPipe Face Landmarker v2 (478 pts + Blendshapes)',
    },
    hand: {
      status: 'idle',
      loadTimeMs: null,
      delegate: 'GPU',
      error: null,
      modelName: 'MediaPipe Hand Landmarker (21 pts x 2)',
    },
    pose: {
      status: 'idle',
      loadTimeMs: null,
      delegate: 'GPU',
      error: null,
      modelName: 'MediaPipe Pose Landmarker Lite (33 Body Joints)',
    },
    object: {
      status: 'idle',
      loadTimeMs: null,
      backend: 'webgl',
      base: 'mobilenet_v2',
      error: null,
      modelName: 'COCO-SSD MobileNet v2 (80 COCO Classes)',
    },
    mobilenet: {
      status: 'idle',
      loadTimeMs: null,
      error: null,
      modelName: 'MobileNet v2 Deep Feature Extractor (1024-D + 1000 ImageNet)',
    },
  };

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  private supportsWebGL2(): boolean {
    try {
      const canvas = document.createElement('canvas');
      return Boolean(canvas.getContext('webgl2'));
    } catch {
      return false;
    }
  }

  private async getFileset() {
    if (this.fileset) return this.fileset;
    const base = import.meta.env.BASE_URL || './';
    const wasmPath = `${base.endsWith('/') ? base : `${base}/`}wasm`;
    try {
      this.fileset = await FilesetResolver.forVisionTasks(wasmPath);
      return this.fileset;
    } catch {
      this.fileset = await FilesetResolver.forVisionTasks(CDN_WASM_URL);
      return this.fileset;
    }
  }

  public async ensureFaceLandmarker(maxFaces = 3): Promise<FaceLandmarker | null> {
    if (this.faceLandmarker) return this.faceLandmarker;
    if (this.faceLoadingPromise) return this.faceLoadingPromise;

    this.info.face = { ...this.info.face, status: 'loading', error: null };
    this.emit();

    this.faceLoadingPromise = (async () => {
      const start = performance.now();
      try {
        const fileset = await this.getFileset();
        let delegate: 'GPU' | 'CPU' = this.supportsWebGL2() ? 'GPU' : 'CPU';
        let instance: FaceLandmarker;
        try {
          instance = await FaceLandmarker.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath: FACE_LANDMARKER_URL,
              delegate,
            },
            runningMode: 'VIDEO',
            numFaces: maxFaces,
            outputFaceBlendshapes: true,
            outputFacialTransformationMatrixes: true,
          });
        } catch {
          delegate = 'CPU';
          instance = await FaceLandmarker.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath: FACE_LANDMARKER_URL,
              delegate: 'CPU',
            },
            runningMode: 'VIDEO',
            numFaces: maxFaces,
            outputFaceBlendshapes: true,
            outputFacialTransformationMatrixes: true,
          });
        }

        this.faceLandmarker = instance;
        this.info.face = {
          ...this.info.face,
          status: 'ready',
          delegate,
          loadTimeMs: Math.round(performance.now() - start),
          error: null,
        };
        this.emit();
        return instance;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to load Face Landmarker';
        this.info.face = {
          ...this.info.face,
          status: 'error',
          error: message,
        };
        this.emit();
        return null;
      } finally {
        this.faceLoadingPromise = null;
      }
    })();

    return this.faceLoadingPromise;
  }

  public async ensureHandLandmarker(maxHands = 2): Promise<HandLandmarker | null> {
    if (this.handLandmarker) return this.handLandmarker;
    if (this.handLoadingPromise) return this.handLoadingPromise;

    this.info.hand = { ...this.info.hand, status: 'loading', error: null };
    this.emit();

    this.handLoadingPromise = (async () => {
      const start = performance.now();
      try {
        const fileset = await this.getFileset();
        let delegate: 'GPU' | 'CPU' = this.supportsWebGL2() ? 'GPU' : 'CPU';
        let instance: HandLandmarker;
        try {
          instance = await HandLandmarker.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath: HAND_LANDMARKER_URL,
              delegate,
            },
            runningMode: 'VIDEO',
            numHands: maxHands,
          });
        } catch {
          delegate = 'CPU';
          instance = await HandLandmarker.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath: HAND_LANDMARKER_URL,
              delegate: 'CPU',
            },
            runningMode: 'VIDEO',
            numHands: maxHands,
          });
        }

        this.handLandmarker = instance;
        this.info.hand = {
          ...this.info.hand,
          status: 'ready',
          delegate,
          loadTimeMs: Math.round(performance.now() - start),
          error: null,
        };
        this.emit();
        return instance;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to load Hand Landmarker';
        this.info.hand = {
          ...this.info.hand,
          status: 'error',
          error: message,
        };
        this.emit();
        return null;
      } finally {
        this.handLoadingPromise = null;
      }
    })();

    return this.handLoadingPromise;
  }

  public async ensurePoseLandmarker(): Promise<PoseLandmarker | null> {
    if (this.poseLandmarker) return this.poseLandmarker;
    if (this.poseLoadingPromise) return this.poseLoadingPromise;

    this.info.pose = { ...this.info.pose, status: 'loading', error: null };
    this.emit();

    this.poseLoadingPromise = (async () => {
      const start = performance.now();
      try {
        const fileset = await this.getFileset();
        let delegate: 'GPU' | 'CPU' = this.supportsWebGL2() ? 'GPU' : 'CPU';
        let instance: PoseLandmarker;
        try {
          instance = await PoseLandmarker.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath: POSE_LANDMARKER_URL,
              delegate,
            },
            runningMode: 'VIDEO',
            numPoses: 1,
          });
        } catch {
          delegate = 'CPU';
          instance = await PoseLandmarker.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath: POSE_LANDMARKER_URL,
              delegate: 'CPU',
            },
            runningMode: 'VIDEO',
            numPoses: 1,
          });
        }

        this.poseLandmarker = instance;
        this.info.pose = {
          ...this.info.pose,
          status: 'ready',
          delegate,
          loadTimeMs: Math.round(performance.now() - start),
          error: null,
        };
        this.emit();
        return instance;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to load Pose Landmarker';
        this.info.pose = {
          ...this.info.pose,
          status: 'error',
          error: message,
        };
        this.emit();
        return null;
      } finally {
        this.poseLoadingPromise = null;
      }
    })();

    return this.poseLoadingPromise;
  }

  public async ensureObjectDetector(
    base: 'lite_mobilenet_v2' | 'mobilenet_v2' = 'mobilenet_v2'
  ): Promise<cocoSsd.ObjectDetection | null> {
    if (this.objectModel && this.loadedObjectBase === base) {
      return this.objectModel;
    }
    if (this.objectLoadingPromise && this.info.object.base === base) {
      return this.objectLoadingPromise;
    }

    this.info.object = {
      ...this.info.object,
      status: 'loading',
      base,
      error: null,
      modelName:
        base === 'lite_mobilenet_v2'
          ? 'COCO-SSD Lite MobileNet v2 (Fast)'
          : 'COCO-SSD MobileNet v2 (High Accuracy)',
    };
    this.emit();

    this.objectLoadingPromise = (async () => {
      const start = performance.now();
      try {
        await tf.ready();
        try {
          await tf.setBackend('webgl');
        } catch {
          await tf.setBackend('cpu');
        }
        await tf.ready();

        const loaded = await cocoSsd.load({ base });
        this.objectModel = loaded;
        this.loadedObjectBase = base;
        this.info.object = {
          ...this.info.object,
          status: 'ready',
          backend: tf.getBackend() || 'cpu',
          base,
          loadTimeMs: Math.round(performance.now() - start),
          error: null,
        };
        this.emit();
        return loaded;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to load COCO-SSD model';
        this.info.object = {
          ...this.info.object,
          status: 'error',
          error: message,
        };
        this.emit();
        return null;
      } finally {
        this.objectLoadingPromise = null;
      }
    })();

    return this.objectLoadingPromise;
  }

  public async ensureMobileNet(): Promise<mobilenet.MobileNet | null> {
    if (this.mobileNetModel) return this.mobileNetModel;
    if (this.mobileNetLoadingPromise) return this.mobileNetLoadingPromise;

    this.info.mobilenet = { ...this.info.mobilenet, status: 'loading', error: null };
    this.emit();

    this.mobileNetLoadingPromise = (async () => {
      const start = performance.now();
      try {
        await tf.ready();
        const loaded = await mobilenet.load({ version: 2, alpha: 1.0 });
        this.mobileNetModel = loaded;
        this.info.mobilenet = {
          ...this.info.mobilenet,
          status: 'ready',
          loadTimeMs: Math.round(performance.now() - start),
          error: null,
        };
        this.emit();
        return loaded;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to load MobileNet v2';
        this.info.mobilenet = {
          ...this.info.mobilenet,
          status: 'error',
          error: message,
        };
        this.emit();
        return null;
      } finally {
        this.mobileNetLoadingPromise = null;
      }
    })();

    return this.mobileNetLoadingPromise;
  }

  public getFaceLandmarker() {
    return this.faceLandmarker;
  }

  public getHandLandmarker() {
    return this.handLandmarker;
  }

  public getPoseLandmarker() {
    return this.poseLandmarker;
  }

  public getObjectDetector() {
    return this.objectModel;
  }

  public getMobileNet() {
    return this.mobileNetModel;
  }

  public async reloadModel(
    target: 'face' | 'hand' | 'pose' | 'object' | 'mobilenet',
    objectBase?: 'lite_mobilenet_v2' | 'mobilenet_v2'
  ) {
    if (target === 'face') {
      this.faceLandmarker?.close();
      this.faceLandmarker = null;
      return this.ensureFaceLandmarker();
    }
    if (target === 'hand') {
      this.handLandmarker?.close();
      this.handLandmarker = null;
      return this.ensureHandLandmarker();
    }
    if (target === 'pose') {
      this.poseLandmarker?.close();
      this.poseLandmarker = null;
      return this.ensurePoseLandmarker();
    }
    if (target === 'mobilenet') {
      this.mobileNetModel = null;
      return this.ensureMobileNet();
    }
    this.objectModel = null;
    this.loadedObjectBase = null;
    return this.ensureObjectDetector(objectBase ?? this.info.object.base);
  }
}

export const modelManager = new VisionModelManager();
