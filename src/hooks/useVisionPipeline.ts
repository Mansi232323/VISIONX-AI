import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CustomObjectProfile,
  extractMobileNetEmbedding,
  getFocusRegion,
  loadStoredCustomObjects,
  runHybridFocusDetection,
  saveStoredCustomObjects,
} from '../cv/customObjectDetector';
import { analyzeFaces, getBlinkTotal, resetBlinkCounter } from '../cv/faceAnalyzer';
import {
  DEFAULT_GESTURE_MAPPINGS,
  SmartGestureEngine,
} from '../cv/gestureEngine';
import { analyzeHands, resetHandHistory } from '../cv/handGestureClassifier';
import { modelManager, ModelRuntimeInfo } from '../cv/modelManager';
import {
  computeObjectInteractions,
  MultiObjectTracker,
  SUGGESTED_COCO_CLASSES,
} from '../cv/objectTracker';
import { renderVisionOverlay } from '../cv/overlayRenderer';
import { analyzePose } from '../cv/poseAnalyzer';
import {
  loadStoredKnnClasses,
  saveStoredKnnClasses,
  visionLabEngine,
} from '../cv/visionLabEngine';
import {
  ActionLogItem,
  CameraDeviceOption,
  CvFrameAnalytics,
  DlFrameAnalytics,
  EnrolledFaceProfile,
  FaceAnalysis,
  GestureHistoryItem,
  GestureMapping,
  HandAnalysis,
  KnnSampleClass,
  ModelConfigState,
  ModuleToggles,
  ObjectDetectionLogEntry,
  ObjectInteraction,
  OperatingMode,
  OverlaySettings,
  PerformanceSample,
  PoseAnalysis,
  PrivacySettings,
  TrackedObject,
} from '../types/vision';

const PROFILES_STORAGE_KEY = 'visionx_enrolled_faces_v1';

export function useVisionPipeline(
  activeMode: OperatingMode,
  toggles: ModuleToggles,
  config: ModelConfigState,
  privacy: PrivacySettings,
  emergencyStopped: boolean,
  mappings: GestureMapping[],
  overlaySettings: OverlaySettings,
  onTriggeredAction?: (mapping: GestureMapping, hands: HandAnalysis[]) => void
) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sobelCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const motionCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const runningRef = useRef(false);
  const lastVideoTimeRef = useRef(-1);
  const frameCounterRef = useRef(0);
  const fpsWindowRef = useRef<{ count: number; lastReset: number }>({
    count: 0,
    lastReset: performance.now(),
  });

  const trackerRef = useRef(new MultiObjectTracker());
  const gestureEngineRef = useRef(new SmartGestureEngine());
  const cachedObjectsRef = useRef<TrackedObject[]>([]);
  const cachedInteractionsRef = useRef<ObjectInteraction[]>([]);
  const seenTrackIdsRef = useRef<Set<number>>(new Set());
  const blinkTimestampsRef = useRef<number[]>([]);
  const prevBlinkTotalRef = useRef(0);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraDevices, setCameraDevices] = useState<CameraDeviceOption[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [isFrozen, setIsFrozen] = useState(false);
  const [sessionStartMs, setSessionStartMs] = useState<number | null>(null);

  const [fps, setFps] = useState(0);
  const [faces, setFaces] = useState<FaceAnalysis[]>([]);
  const [blinkCount, setBlinkCount] = useState(0);
  const [blinkRatePerMin, setBlinkRatePerMin] = useState(0);
  const [objects, setObjects] = useState<TrackedObject[]>([]);
  const [objectInteractions, setObjectInteractions] = useState<ObjectInteraction[]>([]);
  const [objectLog, setObjectLog] = useState<ObjectDetectionLogEntry[]>([]);
  const [hands, setHands] = useState<HandAnalysis[]>([]);
  const [pose, setPose] = useState<PoseAnalysis | null>(null);
  const [cvAnalytics, setCvAnalytics] = useState<CvFrameAnalytics | null>(null);
  const [dlAnalytics, setDlAnalytics] = useState<DlFrameAnalytics | null>(null);
  const [perfHistory, setPerfHistory] = useState<PerformanceSample[]>([]);
  const [gestureHistory, setGestureHistory] = useState<GestureHistoryItem[]>([]);
  const [actionLogs, setActionLogs] = useState<ActionLogItem[]>([]);
  const [modelInfo, setModelInfo] = useState<ModelRuntimeInfo>(modelManager.info);

  const [customObjects, setCustomObjects] = useState<CustomObjectProfile[]>(() =>
    loadStoredCustomObjects()
  );
  const [knnClasses, setKnnClasses] = useState<KnnSampleClass[]>(() =>
    loadStoredKnnClasses()
  );

  const [enrolledProfiles, setEnrolledProfiles] = useState<EnrolledFaceProfile[]>(() => {
    try {
      const raw = localStorage.getItem(PROFILES_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const stateRef = useRef({
    activeMode,
    toggles,
    config,
    privacy,
    emergencyStopped,
    mappings,
    overlaySettings,
    isFrozen,
    enrolledProfiles,
    customObjects,
    knnClasses,
    hands,
    onTriggeredAction,
  });
  stateRef.current = {
    activeMode,
    toggles,
    config,
    privacy,
    emergencyStopped,
    mappings,
    overlaySettings,
    isFrozen,
    enrolledProfiles,
    customObjects,
    knnClasses,
    hands,
    onTriggeredAction,
  };

  useEffect(() => {
    return modelManager.subscribe(() => {
      setModelInfo({ ...modelManager.info });
    });
  }, []);

  const refreshCameraDevices = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices
        .filter((d) => d.kind === 'videoinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Camera ${idx + 1}`,
        }));
      setCameraDevices(videoInputs);
      if (videoInputs.length > 0 && !selectedDeviceId) {
        setSelectedDeviceId(videoInputs[0].deviceId);
      }
    } catch {
      // ignore enumeration failures
    }
  }, [selectedDeviceId]);

  useEffect(() => {
    void refreshCameraDevices();
  }, [refreshCameraDevices]);

  useEffect(() => {
    if (!cameraActive) return;
    if (toggles.facialAnalysis) {
      void modelManager.ensureFaceLandmarker(config.maxFaces);
    }
    if (toggles.handTracking) {
      void modelManager.ensureHandLandmarker(config.maxHands);
    }
    if (toggles.poseTracking) {
      void modelManager.ensurePoseLandmarker();
    }
    if (toggles.objectDetection) {
      void modelManager.ensureObjectDetector(config.objectModelBase);
    }
    void modelManager.ensureMobileNet();
  }, [
    cameraActive,
    toggles.facialAnalysis,
    toggles.handTracking,
    toggles.poseTracking,
    toggles.objectDetection,
    config.maxFaces,
    config.maxHands,
    config.objectModelBase,
  ]);

  const stopCamera = useCallback(() => {
    runningRef.current = false;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (overlayCanvasRef.current) {
      const ctx = overlayCanvasRef.current.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, overlayCanvasRef.current.width, overlayCanvasRef.current.height);
      }
    }
    trackerRef.current.reset();
    gestureEngineRef.current.reset();
    resetHandHistory();
    cachedObjectsRef.current = [];
    cachedInteractionsRef.current = [];
    seenTrackIdsRef.current.clear();
    blinkTimestampsRef.current = [];
    prevBlinkTotalRef.current = 0;
    setCameraActive(false);
    setCameraStarting(false);
    setIsFrozen(false);
    setSessionStartMs(null);
    setFps(0);
    setFaces([]);
    setObjects([]);
    setObjectInteractions([]);
    setHands([]);
    setPose(null);
    setCvAnalytics(null);
    setDlAnalytics(null);
    setBlinkRatePerMin(0);
  }, []);

  const processFrameLoop = useCallback(async () => {
    if (!runningRef.current) return;

    const video = videoRef.current;
    const canvas = overlayCanvasRef.current;
    const {
      activeMode: curMode,
      toggles: curToggles,
      config: curConfig,
      privacy: curPrivacy,
      emergencyStopped: isStopped,
      mappings: curMappings,
      overlaySettings: curOverlay,
      isFrozen: frozen,
      enrolledProfiles: profiles,
      customObjects: curCustomObjects,
      knnClasses: curKnnClasses,
      onTriggeredAction: actionCb,
    } = stateRef.current;

    if (
      !frozen &&
      video &&
      video.readyState >= 2 &&
      video.videoWidth > 0 &&
      video.videoHeight > 0
    ) {
      const nowMs = performance.now();
      if (video.currentTime !== lastVideoTimeRef.current) {
        lastVideoTimeRef.current = video.currentTime;
        frameCounterRef.current += 1;

        if (canvas && (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight)) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }

        let faceLatencyMs = 0;
        let objectLatencyMs = 0;
        let handLatencyMs = 0;
        const loopStart = performance.now();

        let nextFaces: FaceAnalysis[] = [];
        let nextHands: HandAnalysis[] = [];
        let nextPose: PoseAnalysis | null = null;
        let nextObjects: TrackedObject[] = cachedObjectsRef.current;
        let nextInteractions: ObjectInteraction[] = cachedInteractionsRef.current;

        // 1. Facial Analysis
        if (curToggles.facialAnalysis) {
          const fl = modelManager.getFaceLandmarker();
          if (fl) {
            const t0 = performance.now();
            try {
              const res = fl.detectForVideo(video, nowMs);
              nextFaces = analyzeFaces(
                res,
                nowMs,
                profiles,
                curPrivacy.biometricConsentGranted && curToggles.faceIdentityMatching
              );
            } catch {
              // ignore transient frame error
            }
            faceLatencyMs = Math.round((performance.now() - t0) * 10) / 10;
          }
        }

        // 2. Hand Tracking & Gesture Classification
        if (curToggles.handTracking) {
          const hl = modelManager.getHandLandmarker();
          if (hl) {
            const t0 = performance.now();
            try {
              const res = hl.detectForVideo(video, nowMs);
              nextHands = analyzeHands(
                res,
                nowMs,
                curConfig.gestureSensitivity,
                curConfig.mirrorCamera
              );
            } catch {
              // ignore transient frame error
            }
            handLatencyMs = Math.round((performance.now() - t0) * 10) / 10;
          }
        }

        // 2b. 33-Point Pose Landmarker
        if (curToggles.poseTracking && frameCounterRef.current % 2 === 0) {
          const pl = modelManager.getPoseLandmarker();
          if (pl) {
            try {
              const res = pl.detectForVideo(video, nowMs);
              nextPose = analyzePose(res);
              setPose(nextPose);
            } catch {
              // ignore
            }
          }
        } else if (!curToggles.poseTracking) {
          nextPose = null;
        }

        // 3. Hybrid Multi-Object Detection (COCO-SSD + MobileNet Focus Classifier)
        if (curToggles.objectDetection) {
          if (frameCounterRef.current % Math.max(1, curConfig.inferenceFrameSkip) === 0) {
            const od = modelManager.getObjectDetector();
            const mn = modelManager.getMobileNet();
            if (od || mn) {
              const t0 = performance.now();
              try {
                const cocoRaw = od
                  ? await od.detect(video, 25, Math.min(0.25, curConfig.objectConfidenceThreshold))
                  : [];

                const existingClasses = new Set(cocoRaw.map((d) => d.class.toLowerCase()));
                const hybridDetections = mn
                  ? await runHybridFocusDetection(
                      mn,
                      video,
                      nextHands,
                      existingClasses,
                      curCustomObjects,
                      curConfig.selectedObjectClasses
                    )
                  : [];

                const combinedRaw = [
                  ...cocoRaw,
                  ...hybridDetections.map((h) => ({
                    class: h.className,
                    score: h.score,
                    bbox: h.bbox,
                  })),
                ];

                nextObjects = trackerRef.current.update(
                  combinedRaw,
                  video.videoWidth,
                  video.videoHeight,
                  nowMs,
                  curConfig.objectConfidenceThreshold,
                  curConfig.selectedObjectClasses
                );
                cachedObjectsRef.current = nextObjects;
                nextInteractions = computeObjectInteractions(nextObjects);
                cachedInteractionsRef.current = nextInteractions;
                setObjectInteractions(nextInteractions);

                const newlyEntered: ObjectDetectionLogEntry[] = [];
                for (const obj of nextObjects) {
                  if (!seenTrackIdsRef.current.has(obj.trackId)) {
                    seenTrackIdsRef.current.add(obj.trackId);
                    newlyEntered.push({
                      id: `obj-${obj.trackId}-${Date.now()}`,
                      trackId: obj.trackId,
                      className: obj.className,
                      confidence: Math.round(obj.score * 100),
                      zone: obj.zone,
                      timestamp: Date.now(),
                    });
                  }
                }
                if (newlyEntered.length > 0) {
                  setObjectLog((prev) => [...newlyEntered, ...prev].slice(0, 60));
                }
              } catch {
                // ignore transient frame error
              }
              objectLatencyMs = Math.round((performance.now() - t0) * 10) / 10;
            }
          }
        } else {
          nextObjects = [];
          nextInteractions = [];
          cachedObjectsRef.current = [];
          cachedInteractionsRef.current = [];
        }

        // 3b. Classical CV & DL Vision Lab Engine (every 4 frames ~7-8Hz for zero FPS drop)
        let latestMotionCentroid = null;
        if (frameCounterRef.current % 4 === 0) {
          const cvRes = visionLabEngine.computeCvAnalytics(
            video,
            curConfig.mirrorCamera,
            sobelCanvasRef.current,
            motionCanvasRef.current
          );
          latestMotionCentroid = cvRes.motionCentroid;
          setCvAnalytics(cvRes);
        }

        if (frameCounterRef.current % 8 === 0) {
          const mn = modelManager.getMobileNet();
          if (mn) {
            void visionLabEngine
              .computeDlAnalytics(mn, video, curKnnClasses)
              .then((dlRes) => {
                if (dlRes && runningRef.current) {
                  setDlAnalytics(dlRes);
                }
              });
          }
        }

        // 4. Smart Gesture Control Engine Dispatch
        if (curToggles.handTracking) {
          const dispatch = gestureEngineRef.current.processFrame(
            nextHands,
            curMode,
            curMappings,
            curConfig.gestureStabilityFrames,
            isStopped,
            nowMs
          );
          if (dispatch.newHistoryItem) {
            setGestureHistory((prev) => [dispatch.newHistoryItem!, ...prev].slice(0, 25));
          }
          if (dispatch.newLogItem) {
            setActionLogs((prev) => [dispatch.newLogItem!, ...prev].slice(0, 40));
          }
          if (dispatch.triggeredAction && actionCb) {
            actionCb(dispatch.triggeredAction, nextHands);
          }
        }

        // 5. Render Overlays (including optional Face Blur, Pose, Motion Centroid)
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            renderVisionOverlay(
              ctx,
              canvas.width,
              canvas.height,
              nextFaces,
              nextObjects,
              nextHands,
              nextPose,
              latestMotionCentroid,
              video,
              curToggles,
              curConfig.mirrorCamera,
              curOverlay
            );
          }
        }

        // 6. Blink rate rolling window (60s)
        const currentBlinks = getBlinkTotal(0);
        if (currentBlinks > prevBlinkTotalRef.current) {
          const diff = currentBlinks - prevBlinkTotalRef.current;
          const nowWall = Date.now();
          for (let b = 0; b < diff; b++) {
            blinkTimestampsRef.current.push(nowWall);
          }
          prevBlinkTotalRef.current = currentBlinks;
        }
        const cutoff = Date.now() - 60000;
        blinkTimestampsRef.current = blinkTimestampsRef.current.filter((t) => t >= cutoff);
        setBlinkRatePerMin(blinkTimestampsRef.current.length);

        // 7. FPS & Performance Metrics
        fpsWindowRef.current.count += 1;
        const elapsed = nowMs - fpsWindowRef.current.lastReset;
        if (elapsed >= 500) {
          const computedFps = Math.round((fpsWindowRef.current.count * 1000) / elapsed);
          setFps(computedFps);
          fpsWindowRef.current.count = 0;
          fpsWindowRef.current.lastReset = nowMs;

          const totalLatencyMs = Math.round((performance.now() - loopStart) * 10) / 10;
          setPerfHistory((prev) =>
            [
              ...prev,
              {
                timestamp: Date.now(),
                fps: computedFps,
                faceLatencyMs,
                objectLatencyMs,
                handLatencyMs,
                totalLatencyMs,
              },
            ].slice(-60)
          );
        }

        setFaces(nextFaces);
        setBlinkCount(currentBlinks);
        setHands(nextHands);
        setObjects(nextObjects);
      }
    }

    if (runningRef.current) {
      rafRef.current = requestAnimationFrame(() => {
        void processFrameLoop();
      });
    }
  }, []);

  const startCamera = useCallback(
    async (overrideDeviceId?: string) => {
      if (cameraStarting) return;
      if (cameraActive) {
        stopCamera();
      }
      setCameraStarting(true);
      setCameraError(null);

      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Webcam API is unavailable in this browser context (HTTPS required).');
        }

        const [width, height] =
          stateRef.current.config.targetResolution === '1280x720' ? [1280, 720] : [640, 480];

        const targetDeviceId = overrideDeviceId ?? selectedDeviceId;
        const videoConstraint: MediaTrackConstraints = targetDeviceId
          ? { deviceId: { exact: targetDeviceId }, width: { ideal: width }, height: { ideal: height } }
          : { width: { ideal: width }, height: { ideal: height }, facingMode: 'user' };

        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraint,
          audio: false,
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        await refreshCameraDevices();

        runningRef.current = true;
        setCameraActive(true);
        setCameraStarting(false);
        setIsFrozen(false);
        setSessionStartMs(Date.now());

        if (stateRef.current.toggles.facialAnalysis) {
          void modelManager.ensureFaceLandmarker(stateRef.current.config.maxFaces);
        }
        if (stateRef.current.toggles.handTracking) {
          void modelManager.ensureHandLandmarker(stateRef.current.config.maxHands);
        }
        if (stateRef.current.toggles.poseTracking) {
          void modelManager.ensurePoseLandmarker();
        }
        if (stateRef.current.toggles.objectDetection) {
          void modelManager.ensureObjectDetector(stateRef.current.config.objectModelBase);
        }
        void modelManager.ensureMobileNet();

        rafRef.current = requestAnimationFrame(() => {
          void processFrameLoop();
        });
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Camera permission denied or webcam device unavailable.';
        setCameraError(msg);
        setCameraStarting(false);
        setCameraActive(false);
      }
    },
    [cameraActive, cameraStarting, processFrameLoop, refreshCameraDevices, selectedDeviceId, stopCamera]
  );

  const toggleFreeze = useCallback(() => {
    const video = videoRef.current;
    if (!cameraActive || !video) return;
    setIsFrozen((prev) => {
      const next = !prev;
      if (next) {
        video.pause();
      } else {
        void video.play();
      }
      return next;
    });
  }, [cameraActive]);

  const captureSnapshotPng = useCallback(() => {
    const video = videoRef.current;
    const overlay = overlayCanvasRef.current;
    if (!video || !cameraActive || video.videoWidth === 0) return;

    const temp = document.createElement('canvas');
    temp.width = video.videoWidth;
    temp.height = video.videoHeight;
    const ctx = temp.getContext('2d');
    if (!ctx) return;

    ctx.save();
    if (stateRef.current.config.mirrorCamera) {
      ctx.translate(temp.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, temp.width, temp.height);
    ctx.restore();

    if (overlay) {
      ctx.drawImage(overlay, 0, 0, temp.width, temp.height);
    }

    const link = document.createElement('a');
    link.href = temp.toDataURL('image/png');
    link.download = `visionx-snapshot-${Date.now()}.png`;
    link.click();
  }, [cameraActive]);

  const handleSelectCamera = useCallback(
    (deviceId: string) => {
      setSelectedDeviceId(deviceId);
      if (cameraActive) {
        void startCamera(deviceId);
      }
    },
    [cameraActive, startCamera]
  );

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const enrollCustomObject = useCallback(
    async (label: string): Promise<{ ok: boolean; error?: string }> => {
      const trimmed = label.trim().toLowerCase();
      if (!trimmed) {
        return { ok: false, error: 'Object name is required (e.g., earbuds).' };
      }
      const video = videoRef.current;
      if (!video || !cameraActive || video.videoWidth === 0) {
        return { ok: false, error: 'Start the camera first and hold the object in view.' };
      }
      const mn = await modelManager.ensureMobileNet();
      if (!mn) {
        return { ok: false, error: 'MobileNet model is still loading or failed to load.' };
      }

      const region = getFocusRegion(stateRef.current.hands);
      const embedding = await extractMobileNetEmbedding(mn, video, region);
      const profile: CustomObjectProfile = {
        id: `cobj-${Date.now()}`,
        label: trimmed,
        embedding,
        createdAt: Date.now(),
      };
      const next = [...customObjects, profile];
      setCustomObjects(next);
      saveStoredCustomObjects(next);
      return { ok: true };
    },
    [cameraActive, customObjects]
  );

  const deleteCustomObject = useCallback(
    (id: string) => {
      const next = customObjects.filter((c) => c.id !== id);
      setCustomObjects(next);
      saveStoredCustomObjects(next);
    },
    [customObjects]
  );

  const clearCustomObjects = useCallback(() => {
    setCustomObjects([]);
    saveStoredCustomObjects([]);
  }, []);

  // Interactive KNN Transfer Learning Trainer
  const captureKnnSample = useCallback(
    async (label: string): Promise<{ ok: boolean; error?: string }> => {
      const trimmed = label.trim();
      if (!trimmed) {
        return { ok: false, error: 'Enter a class label first (e.g., Mask On).' };
      }
      const video = videoRef.current;
      if (!video || !cameraActive || video.videoWidth === 0) {
        return { ok: false, error: 'Start the camera first to capture a live frame.' };
      }
      const mn = await modelManager.ensureMobileNet();
      if (!mn) {
        return { ok: false, error: 'MobileNet backbone is still loading.' };
      }
      const vec = await visionLabEngine.extractFullFrameEmbedding(mn, video);
      setKnnClasses((prev) => {
        const idx = prev.findIndex((c) => c.label.toLowerCase() === trimmed.toLowerCase());
        let next: KnnSampleClass[];
        if (idx >= 0) {
          next = prev.map((c, i) =>
            i === idx ? { ...c, samples: [...c.samples, vec].slice(-20) } : c
          );
        } else {
          next = [...prev, { label: trimmed, samples: [vec] }];
        }
        saveStoredKnnClasses(next);
        return next;
      });
      return { ok: true };
    },
    [cameraActive]
  );

  const deleteKnnClass = useCallback((label: string) => {
    setKnnClasses((prev) => {
      const next = prev.filter((c) => c.label !== label);
      saveStoredKnnClasses(next);
      return next;
    });
  }, []);

  const clearKnnModel = useCallback(() => {
    setKnnClasses([]);
    saveStoredKnnClasses([]);
  }, []);

  const enrollCurrentFace = useCallback(
    (name: string): { ok: boolean; error?: string } => {
      if (!stateRef.current.privacy.biometricConsentGranted) {
        return { ok: false, error: 'Explicit biometric consent must be enabled first.' };
      }
      const trimmed = name.trim();
      if (!trimmed) {
        return { ok: false, error: 'Profile name is required.' };
      }
      const primaryFace = faces[0];
      if (!primaryFace || primaryFace.embedding.length === 0) {
        return { ok: false, error: 'No face detected in frame. Center your face and retry.' };
      }

      const nextProfile: EnrolledFaceProfile = {
        id: `face-${Date.now()}`,
        name: trimmed,
        embedding: primaryFace.embedding,
        createdAt: Date.now(),
        sampleCount: 1,
      };
      const next = [...enrolledProfiles, nextProfile];
      setEnrolledProfiles(next);
      try {
        localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return { ok: true };
    },
    [faces, enrolledProfiles]
  );

  const deleteEnrolledProfile = useCallback(
    (id: string) => {
      const next = enrolledProfiles.filter((p) => p.id !== id);
      setEnrolledProfiles(next);
      try {
        localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
    },
    [enrolledProfiles]
  );

  const clearAllProfiles = useCallback(() => {
    setEnrolledProfiles([]);
    try {
      localStorage.removeItem(PROFILES_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  return {
    videoRef,
    overlayCanvasRef,
    sobelCanvasRef,
    motionCanvasRef,
    cameraActive,
    cameraStarting,
    cameraError,
    cameraDevices,
    selectedDeviceId,
    isFrozen,
    sessionStartMs,
    fps,
    faces,
    blinkCount,
    blinkRatePerMin,
    objects,
    objectInteractions,
    objectLog,
    hands,
    pose,
    cvAnalytics,
    dlAnalytics,
    perfHistory,
    gestureHistory,
    actionLogs,
    modelInfo,
    enrolledProfiles,
    customObjects,
    knnClasses,
    startCamera,
    stopCamera,
    toggleFreeze,
    captureSnapshotPng,
    handleSelectCamera,
    enrollCustomObject,
    deleteCustomObject,
    clearCustomObjects,
    captureKnnSample,
    deleteKnnClass,
    clearKnnModel,
    resetBlinkCounter: () => {
      resetBlinkCounter();
      blinkTimestampsRef.current = [];
      prevBlinkTotalRef.current = 0;
      setBlinkCount(0);
      setBlinkRatePerMin(0);
    },
    enrollCurrentFace,
    deleteEnrolledProfile,
    clearAllProfiles,
    clearObjectLog: () => setObjectLog([]),
    clearLogs: () => {
      setGestureHistory([]);
      setActionLogs([]);
    },
  };
}

export const INITIAL_CONFIG: ModelConfigState = {
  objectModelBase: 'mobilenet_v2',
  objectConfidenceThreshold: 0.3,
  selectedObjectClasses: [...SUGGESTED_COCO_CLASSES],
  maxFaces: 3,
  maxHands: 2,
  gestureSensitivity: 0.65,
  gestureStabilityFrames: 3,
  inferenceFrameSkip: 2,
  mirrorCamera: true,
  targetResolution: '640x480',
};

export const INITIAL_TOGGLES: ModuleToggles = {
  facialAnalysis: true,
  objectDetection: true,
  handTracking: true,
  poseTracking: true,
  airDrawing: true,
  faceMeshOverlay: true,
  faceIdentityMatching: false,
};

export const INITIAL_PRIVACY: PrivacySettings = {
  cameraConsentGranted: false,
  biometricConsentGranted: false,
  localRecordingDisabled: true,
  autoUploadDisabled: true,
};

export const INITIAL_OVERLAY_SETTINGS: OverlaySettings = {
  showGrid: false,
  showCoordinates: false,
  highContrast: false,
  privacyBlurFace: false,
};

export { DEFAULT_GESTURE_MAPPINGS };
