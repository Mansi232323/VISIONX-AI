export type DashboardSection =
  | 'overview'
  | 'ai_lab'
  | 'face'
  | 'objects'
  | 'hands'
  | 'gestures'
  | 'drawing'
  | 'youtube'
  | 'search'
  | 'models'
  | 'performance'
  | 'settings';

export type OperatingMode =
  | 'detection'
  | 'face'
  | 'hand'
  | 'drawing'
  | 'youtube'
  | 'search'
  | 'combined';

export type ModelStatus = 'idle' | 'loading' | 'ready' | 'error';

export type ExpressionCategory =
  | 'Happy'
  | 'Sad'
  | 'Angry'
  | 'Surprised'
  | 'Neutral'
  | 'Fearful'
  | 'Disgusted';

export interface NormalizedPoint {
  x: number;
  y: number;
  z?: number;
}

export interface BoundingBox {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  width: number; // normalized 0..1
  height: number; // normalized 0..1
}

export interface HeadPose {
  pitch: number; // degrees
  yaw: number;   // degrees
  roll: number;  // degrees
}

export type FatigueRiskLevel = 'Alert' | 'Mild Fatigue' | 'Drowsy Risk';

export interface FaceAnalysis {
  id: number;
  landmarks: NormalizedPoint[];
  bbox: BoundingBox;
  leftEar: number;
  rightEar: number;
  avgEar: number;
  isBlinking: boolean;
  eyeClosureMs: number;
  perclosPct: number;
  fatigueLevel: FatigueRiskLevel;
  gazeDirection: string;
  gazeRatioX: number;
  estimatedDistanceCm: number;
  mar: number;
  isMouthOpen: boolean;
  smileScore: number;
  symmetryScore: number;
  headAttentionZone: string;
  headPose: HeadPose;
  expression: ExpressionCategory;
  expressionConfidence: number;
  expressionScores: Record<ExpressionCategory, number>;
  embedding: number[];
  matchedProfile: {
    id: string;
    name: string;
    similarity: number;
  } | null;
}

export interface EnrolledFaceProfile {
  id: string;
  name: string;
  embedding: number[];
  createdAt: number;
  sampleCount: number;
}

export interface TrackedObject {
  trackId: number;
  className: string;
  category: string;
  score: number;
  bbox: BoundingBox;
  framesSeen: number;
  firstSeenMs: number;
  lastSeenMs: number;
  dwellMs: number;
  areaPct: number;
  zone: string;
}

export interface ObjectInteraction {
  id: string;
  subjectLabel: string;
  objectLabel: string;
  distance: number;
  relation: 'Holding / Adjacent' | 'Nearby';
}

export interface ObjectDetectionLogEntry {
  id: string;
  trackId: number;
  className: string;
  confidence: number;
  zone: string;
  timestamp: number;
}

export interface CameraDeviceOption {
  deviceId: string;
  label: string;
}

export interface OverlaySettings {
  showGrid: boolean;
  showCoordinates: boolean;
  highContrast: boolean;
  privacyBlurFace: boolean;
}

export type GestureName =
  | 'None'
  | 'Open Palm'
  | 'Closed Fist'
  | 'Pinch'
  | 'Thumbs Up'
  | 'Thumbs Down'
  | 'Peace Sign'
  | 'OK Sign'
  | 'Pointing'
  | 'Rock Sign'
  | 'Swipe Left'
  | 'Swipe Right'
  | 'Two-Hand Spread'
  | 'Two-Hand Pause';

export type PalmOrientation = 'Front' | 'Back' | 'Side';

export interface HandAnalysis {
  id: number;
  handedness: 'Left' | 'Right';
  confidence: number;
  landmarks: NormalizedPoint[];
  fingersExtended: [boolean, boolean, boolean, boolean, boolean]; // thumb, index, middle, ring, pinky
  fingerFlexionDeg: [number, number, number, number, number]; // curl angle 0..180 deg
  fingerCount: number;
  palmOrientation: PalmOrientation;
  pinchDistance: number;
  isPinching: boolean;
  indexTip: NormalizedPoint;
  palmCenter: NormalizedPoint;
  velocity: { vx: number; vy: number };
  gesture: GestureName;
  gestureConfidence: number;
}

export interface PoseAnalysis {
  landmarks: NormalizedPoint[];
  shoulderTiltDeg: number;
  neckLeanDeg: number;
  postureStatus: 'Balanced Upright' | 'Forward Lean' | 'Shoulder Tilted';
  framingQuality: 'Centered' | 'Off-Center' | 'Upper-Body Partial';
}

export interface DominantColorSwatch {
  hex: string;
  pct: number;
}

export interface CvFrameAnalytics {
  meanLuminance: number; // 0..255
  exposureStatus: 'Underexposed' | 'Balanced' | 'Overexposed';
  histogram: number[]; // 16 normalized bins (0..100%)
  sharpnessVariance: number;
  focusQuality: 'Soft / Blur' | 'Moderate' | 'Sharp';
  motionEnergyPct: number;
  motionCentroid: NormalizedPoint | null;
  dominantColors: DominantColorSwatch[];
  tfMemory: {
    numTensors: number;
    numDataBuffers: number;
    numBytesMb: number;
    backend: string;
  };
}

export interface KnnSampleClass {
  label: string;
  samples: number[][];
}

export interface KnnPrediction {
  topLabel: string;
  confidence: number;
  scores: Array<{ label: string; score: number; sampleCount: number }>;
}

export interface DlFrameAnalytics {
  topClasses: Array<{ className: string; probability: number }>;
  featurePreview: number[]; // 48 strided activations from 1024-D MobileNet vector
  featureNorm: number;
  featureSparsityPct: number;
  knnPrediction: KnnPrediction | null;
}

export interface GestureHistoryItem {
  id: string;
  timestamp: number;
  gesture: GestureName;
  handedness: string;
  confidence: number;
  mode: OperatingMode;
}

export interface ActionLogItem {
  id: string;
  timestamp: number;
  gesture: GestureName;
  action: string;
  targetModule: OperatingMode;
  status: 'executed' | 'blocked_emergency' | 'debounced';
}

export interface GestureMapping {
  id: string;
  gesture: GestureName;
  mode: OperatingMode;
  actionId: string;
  actionLabel: string;
  enabled: boolean;
  cooldownMs: number;
}

export type RecognizedShapeName =
  | 'Straight Line'
  | 'Circle'
  | 'Oval'
  | 'Triangle'
  | 'Square'
  | 'Rectangle'
  | 'Pentagon'
  | 'Hexagon'
  | 'Star'
  | 'Heart'
  | 'Arrow'
  | 'Spiral'
  | 'Freeform';

export interface ShapeRecognitionResult {
  shape: RecognizedShapeName;
  confidence: number;
  vertexCount: number;
  circularity: number;
  aspectRatio: number;
  cleanPoints?: { x: number; y: number }[];
}

export interface ModuleToggles {
  facialAnalysis: boolean;
  objectDetection: boolean;
  handTracking: boolean;
  poseTracking: boolean;
  airDrawing: boolean;
  faceMeshOverlay: boolean;
  faceIdentityMatching: boolean;
}

export interface ModelConfigState {
  objectModelBase: 'lite_mobilenet_v2' | 'mobilenet_v2';
  objectConfidenceThreshold: number;
  selectedObjectClasses: string[];
  maxFaces: number;
  maxHands: number;
  gestureSensitivity: number; // 0.4..0.95
  gestureStabilityFrames: number; // 1..8
  inferenceFrameSkip: number; // 1..4 (for object detection)
  mirrorCamera: boolean;
  targetResolution: '640x480' | '1280x720';
}

export interface PerformanceSample {
  timestamp: number;
  fps: number;
  faceLatencyMs: number;
  objectLatencyMs: number;
  handLatencyMs: number;
  totalLatencyMs: number;
}

export interface PrivacySettings {
  cameraConsentGranted: boolean;
  biometricConsentGranted: boolean;
  localRecordingDisabled: boolean; // always true by default
  autoUploadDisabled: boolean; // always true
}
