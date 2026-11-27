import React, { useState } from 'react';
import {
  Activity,
  Brain,
  Cpu,
  EyeOff,
  Layers,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  CvFrameAnalytics,
  DlFrameAnalytics,
  FaceAnalysis,
  KnnSampleClass,
  ObjectInteraction,
  OverlaySettings,
  PoseAnalysis,
} from '../types/vision';

interface AiLabPanelProps {
  cameraActive: boolean;
  sobelCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  motionCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  cvAnalytics: CvFrameAnalytics | null;
  dlAnalytics: DlFrameAnalytics | null;
  pose: PoseAnalysis | null;
  faces: FaceAnalysis[];
  objectInteractions: ObjectInteraction[];
  knnClasses: KnnSampleClass[];
  onCaptureKnnSample: (label: string) => Promise<{ ok: boolean; error?: string }>;
  onDeleteKnnClass: (label: string) => void;
  onClearKnnModel: () => void;
  overlaySettings: OverlaySettings;
  onChangeOverlaySettings: (patch: Partial<OverlaySettings>) => void;
}

export const AiLabPanel: React.FC<AiLabPanelProps> = ({
  cameraActive,
  sobelCanvasRef,
  motionCanvasRef,
  cvAnalytics,
  dlAnalytics,
  pose,
  faces,
  objectInteractions,
  knnClasses,
  onCaptureKnnSample,
  onDeleteKnnClass,
  onClearKnnModel,
  overlaySettings,
  onChangeOverlaySettings,
}) => {
  const [newClassLabel, setNewClassLabel] = useState('Mask + Specs');
  const [knnStatus, setKnnStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const primaryFace = faces[0];

  const handleCaptureKnn = async (label: string) => {
    setBusy(true);
    const res = await onCaptureKnnSample(label);
    setBusy(false);
    if (res.ok) {
      setKnnStatus(`Added deep embedding sample to "${label.trim()}".`);
    } else {
      setKnnStatus(res.error || 'Could not capture sample.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Row 1: Privacy Face Blur + Live Computer Vision Filters (Sobel Edge & Optical Motion) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">
              Sobel Gradient Edge Map (CV)
            </h3>
            <span className="text-xs font-mono tabular-nums text-sky-400">
              Sharpness {cvAnalytics?.sharpnessVariance ?? 0}
            </span>
          </div>
          <div className="aspect-[4/3] bg-[#070A10] border border-slate-800 rounded-lg overflow-hidden flex items-center justify-center relative">
            <canvas
              ref={sobelCanvasRef}
              className="w-full h-full object-contain"
            />
            {!cameraActive && (
              <span className="absolute text-xs text-slate-500">
                Start camera for live edge map
              </span>
            )}
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Focus Quality: {cvAnalytics?.focusQuality ?? 'Standby'}</span>
            <span className="font-mono tabular-nums">
              Lum {cvAnalytics?.meanLuminance ?? 0}/255 ({cvAnalytics?.exposureStatus ?? 'N/A'})
            </span>
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">
              Optical Motion Energy Diff (CV)
            </h3>
            <span className="text-xs font-mono tabular-nums text-amber-400">
              {cvAnalytics?.motionEnergyPct ?? 0}% active
            </span>
          </div>
          <div className="aspect-[4/3] bg-[#070A10] border border-slate-800 rounded-lg overflow-hidden flex items-center justify-center relative">
            <canvas
              ref={motionCanvasRef}
              className="w-full h-full object-contain"
            />
            {!cameraActive && (
              <span className="absolute text-xs text-slate-500">
                Start camera for motion heatmap
              </span>
            )}
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>
              Centroid:{' '}
              <span className="font-mono tabular-nums text-slate-300">
                {cvAnalytics?.motionCentroid
                  ? `(${cvAnalytics.motionCentroid.x.toFixed(2)}, ${cvAnalytics.motionCentroid.y.toFixed(2)})`
                  : 'Static'}
              </span>
            </span>
            <button
              type="button"
              onClick={() =>
                onChangeOverlaySettings({
                  privacyBlurFace: !overlaySettings.privacyBlurFace,
                })
              }
              className={`px-2.5 py-1 rounded border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                overlaySettings.privacyBlurFace
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-[#0B0F17] border-slate-700 text-slate-300 hover:border-slate-600'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" />
              {overlaySettings.privacyBlurFace ? 'Face Blur On' : 'Blur Face'}
            </button>
          </div>
        </div>

        {/* Pose Landmarker Ergonomics + Exposure Histogram + K-Means Colors */}
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">
              33-Joint Pose & Color Clustering
            </h3>
            <Layers className="w-4 h-4 text-sky-400" />
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-2.5">
              <span className="text-[11px] text-slate-400 block">Posture Status</span>
              <span className="font-semibold text-slate-100 truncate block mt-0.5">
                {pose?.postureStatus ?? 'Awaiting Pose'}
              </span>
            </div>
            <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-2.5">
              <span className="text-[11px] text-slate-400 block">Shoulder / Neck</span>
              <span className="font-mono tabular-nums text-sky-400 font-semibold block mt-0.5">
                {pose ? `${pose.shoulderTiltDeg}° / ${pose.neckLeanDeg}°` : '0° / 0°'}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>16-Bin Luminance Histogram</span>
              <span>Framing: {pose?.framingQuality ?? 'Standby'}</span>
            </div>
            <div className="h-12 flex items-end gap-0.5 bg-[#0B0F17] border border-slate-800 rounded-lg p-1.5">
              {(cvAnalytics?.histogram ?? new Array(16).fill(0)).map((val, idx) => (
                <div
                  key={idx}
                  className="flex-1 bg-sky-400/75 rounded-t-sm transition-all duration-150"
                  style={{ height: `${Math.max(4, val)}%` }}
                  title={`Bin ${idx}: ${val}%`}
                />
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] text-slate-400 block">
              K-Means (k=5) Dominant Scene Palette
            </span>
            <div className="flex items-center gap-1.5">
              {cvAnalytics && cvAnalytics.dominantColors.length > 0 ? (
                cvAnalytics.dominantColors.map((swatch, idx) => (
                  <div
                    key={`${swatch.hex}-${idx}`}
                    className="flex-1 bg-[#0B0F17] border border-slate-800 rounded-md p-1.5 text-center"
                  >
                    <div
                      className="h-3 w-full rounded-sm mb-1 border border-white/10"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <span className="text-[10px] font-mono tabular-nums text-slate-300 block">
                      {swatch.pct}%
                    </span>
                  </div>
                ))
              ) : (
                <span className="text-[11px] text-slate-500">
                  Start camera to cluster dominant scene colors.
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Browser Transfer Learning KNN Classifier + MobileNet 1024-D Feature Spectrum + Top-5 ImageNet */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Interactive Few-Shot KNN Transfer Learning (ML / DL)
              </h3>
              <p className="text-xs text-slate-400">
                Train custom vision classes on MobileNet v2 1024-D embeddings directly in your browser.
              </p>
            </div>
            {knnClasses.length > 0 && (
              <button
                type="button"
                onClick={onClearKnnModel}
                className="text-xs text-rose-400 hover:text-rose-300 whitespace-nowrap"
              >
                Reset Model
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newClassLabel}
              onChange={(e) => setNewClassLabel(e.target.value)}
              placeholder="Class label (e.g., Focused, Wave)"
              className="flex-1 min-w-[180px] px-3 py-2 text-xs bg-[#0B0F17] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
            <button
              type="button"
              disabled={!cameraActive || busy}
              onClick={() => void handleCaptureKnn(newClassLabel)}
              className="px-3.5 py-2 text-xs font-semibold bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              {busy ? 'Extracting...' : 'Capture Sample'}
            </button>
          </div>

          {knnStatus && <p className="text-xs text-emerald-400">{knnStatus}</p>}

          {knnClasses.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-lg">
              Create 2+ classes (e.g., "Normal" and "Holding Prop"), capture 3–5 frames each, and watch real-time cosine KNN classification.
            </div>
          ) : (
            <div className="space-y-3">
              {dlAnalytics?.knnPrediction && (
                <div className="bg-[#0B0F17] border border-sky-500/30 rounded-lg p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Brain className="w-4 h-4 text-sky-400" />
                    <span className="text-xs text-slate-300">Predicted Class:</span>
                    <span className="text-sm font-semibold text-slate-100">
                      {dlAnalytics.knnPrediction.topLabel}
                    </span>
                  </div>
                  <span className="text-sm font-mono tabular-nums text-sky-400 font-semibold">
                    {dlAnalytics.knnPrediction.confidence}%
                  </span>
                </div>
              )}

              <div className="space-y-2">
                {knnClasses.map((cls) => {
                  const pred = dlAnalytics?.knnPrediction?.scores.find(
                    (s) => s.label === cls.label
                  );
                  const pct = pred?.score ?? 0;
                  return (
                    <div
                      key={cls.label}
                      className="bg-[#0B0F17] border border-slate-800 rounded-lg p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-medium text-slate-200 truncate">
                          {cls.label}{' '}
                          <span className="text-slate-500 font-mono">
                            ({cls.samples.length} samples)
                          </span>
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono tabular-nums text-sky-400">
                            {pct}%
                          </span>
                          <button
                            type="button"
                            disabled={!cameraActive || busy}
                            onClick={() => void handleCaptureKnn(cls.label)}
                            className="px-2 py-0.5 text-[11px] bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 rounded"
                          >
                            +Sample
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteKnnClass(cls.label)}
                            className="text-slate-500 hover:text-rose-400"
                            aria-label={`Delete ${cls.label}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-sky-400 transition-all duration-150"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* MobileNet 1024-D Feature Spectrum + ImageNet Top-5 + Subject/Object Telemetry */}
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Deep Feature Vector & ImageNet Softmax (DL)
              </h3>
              <p className="text-xs text-slate-400">
                MobileNet v2 penultimate activation tensor (1024 dimensions · 48 strided channels shown)
              </p>
            </div>
            <Cpu className="w-4 h-4 text-sky-400 shrink-0" />
          </div>

          {/* 48-Channel Convolutional Feature Barcode */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>1024-D Feature Spectrum</span>
              <span className="font-mono tabular-nums">
                L2 Norm: {dlAnalytics?.featureNorm ?? 0} · Sparsity:{' '}
                {dlAnalytics?.featureSparsityPct ?? 0}%
              </span>
            </div>
            <div className="h-12 flex items-end gap-[2px] bg-[#0B0F17] border border-slate-800 rounded-lg p-1.5">
              {(dlAnalytics?.featurePreview ?? new Array(48).fill(8)).map((v, i) => (
                <div
                  key={i}
                  className="flex-1 bg-emerald-400/80 rounded-t-[1px] transition-all duration-150"
                  style={{ height: `${Math.max(6, v)}%` }}
                />
              ))}
            </div>
          </div>

          {/* Zero-Shot Top-5 ImageNet Softmax */}
          <div className="space-y-2">
            <span className="text-xs font-medium text-slate-300 block">
              Zero-Shot ImageNet Top-5 Predictions
            </span>
            {dlAnalytics && dlAnalytics.topClasses.length > 0 ? (
              <div className="space-y-1.5">
                {dlAnalytics.topClasses.map((item) => (
                  <div key={item.className} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="capitalize text-slate-200 truncate">
                        {item.className}
                      </span>
                      <span className="font-mono tabular-nums text-sky-400">
                        {item.probability}%
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-sky-400 transition-all duration-150"
                        style={{ width: `${item.probability}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Start camera to inspect live 1000-class ImageNet activations.
              </p>
            )}
          </div>

          {/* TFJS WebGL Tensor Memory + Spatial Interaction AI */}
          <div className="pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-slate-300 font-medium">
                <Activity className="w-3.5 h-3.5 text-sky-400" />
                TF.js GPU Memory
              </div>
              <p className="font-mono tabular-nums text-slate-400 text-[11px]">
                Backend: {cvAnalytics?.tfMemory.backend ?? 'webgl'} ·{' '}
                {cvAnalytics?.tfMemory.numTensors ?? 0} tensors (
                {cvAnalytics?.tfMemory.numBytesMb ?? 0} MB)
              </p>
            </div>

            <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-slate-300 font-medium">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                Biometric Distance & Gaze
              </div>
              <p className="font-mono tabular-nums text-slate-400 text-[11px]">
                {primaryFace
                  ? `~${primaryFace.estimatedDistanceCm} cm · Gaze ${primaryFace.gazeDirection} · PERCLOS ${primaryFace.perclosPct}%`
                  : objectInteractions.length > 0
                  ? `${objectInteractions[0].subjectLabel} ↔ ${objectInteractions[0].objectLabel}`
                  : 'No active subject in frame'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
