import React from 'react';
import { RefreshCw } from 'lucide-react';
import { modelManager, ModelRuntimeInfo } from '../cv/modelManager';
import { ModelConfigState } from '../types/vision';

interface ModelConfigPanelProps {
  modelInfo: ModelRuntimeInfo;
  config: ModelConfigState;
  onChangeConfig: (patch: Partial<ModelConfigState>) => void;
}

export const ModelConfigPanel: React.FC<ModelConfigPanelProps> = ({
  modelInfo,
  config,
  onChangeConfig,
}) => {
  const models = [
    {
      key: 'face' as const,
      title: modelInfo.face.modelName,
      status: modelInfo.face.status,
      runtime: `MediaPipe WASM · ${modelInfo.face.delegate}`,
      loadTime: modelInfo.face.loadTimeMs,
      error: modelInfo.face.error,
      onLoad: () => void modelManager.ensureFaceLandmarker(config.maxFaces),
      onReload: () => void modelManager.reloadModel('face'),
    },
    {
      key: 'hand' as const,
      title: modelInfo.hand.modelName,
      status: modelInfo.hand.status,
      runtime: `MediaPipe WASM · ${modelInfo.hand.delegate}`,
      loadTime: modelInfo.hand.loadTimeMs,
      error: modelInfo.hand.error,
      onLoad: () => void modelManager.ensureHandLandmarker(config.maxHands),
      onReload: () => void modelManager.reloadModel('hand'),
    },
    {
      key: 'pose' as const,
      title: modelInfo.pose.modelName,
      status: modelInfo.pose.status,
      runtime: `MediaPipe WASM · ${modelInfo.pose.delegate}`,
      loadTime: modelInfo.pose.loadTimeMs,
      error: modelInfo.pose.error,
      onLoad: () => void modelManager.ensurePoseLandmarker(),
      onReload: () => void modelManager.reloadModel('pose'),
    },
    {
      key: 'object' as const,
      title: modelInfo.object.modelName,
      status: modelInfo.object.status,
      runtime: `TensorFlow.js · ${modelInfo.object.backend.toUpperCase()}`,
      loadTime: modelInfo.object.loadTimeMs,
      error: modelInfo.object.error,
      onLoad: () => void modelManager.ensureObjectDetector(config.objectModelBase),
      onReload: () => void modelManager.reloadModel('object', config.objectModelBase),
    },
    {
      key: 'mobilenet' as const,
      title: modelInfo.mobilenet.modelName,
      status: modelInfo.mobilenet.status,
      runtime: 'TensorFlow.js · WebGL / CPU',
      loadTime: modelInfo.mobilenet.loadTimeMs,
      error: modelInfo.mobilenet.error,
      onLoad: () => void modelManager.ensureMobileNet(),
      onReload: () => void modelManager.reloadModel('mobilenet'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Model Registry Cards */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">
            Model Manager & Weight Availability
          </h3>
          <p className="text-xs text-slate-400">
            Models initialize once, cache in memory, and support CPU/WebGL fallback.
          </p>
        </div>

        <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg overflow-hidden">
          {models.map((m) => (
            <div
              key={m.key}
              className="p-4 bg-[#0B0F17] flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-semibold text-slate-100">{m.title}</p>
                <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                  {m.runtime} · Status: {m.status}
                  {m.loadTime !== null ? ` · Loaded in ${m.loadTime} ms` : ''}
                </p>
                {m.error && <p className="text-[11px] text-rose-400">{m.error}</p>}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {m.status === 'idle' || m.status === 'error' ? (
                  <button
                    type="button"
                    onClick={m.onLoad}
                    className="px-3 py-1.5 text-xs font-medium bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-md transition-colors"
                  >
                    Preload Model
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={m.status === 'loading'}
                    onClick={m.onReload}
                    className="px-3 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 disabled:opacity-50 border border-slate-700 text-slate-200 rounded-md inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {m.status === 'loading' ? 'Loading...' : 'Reload'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Pipeline Parameters */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-5">
        <h3 className="text-sm font-semibold text-slate-100">
          Pipeline & Optimization Parameters
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-300 block">
              COCO-SSD Detection Backbone
            </label>
            <select
              value={config.objectModelBase}
              onChange={(e) =>
                onChangeConfig({
                  objectModelBase: e.target.value as
                    | 'lite_mobilenet_v2'
                    | 'mobilenet_v2',
                })
              }
              className="w-full px-3 py-2 text-xs bg-[#0B0F17] border border-slate-800 rounded-lg text-slate-100"
            >
              <option value="lite_mobilenet_v2">
                Lite MobileNet v2 (Lowest latency, recommended for CPU)
              </option>
              <option value="mobilenet_v2">
                Full MobileNet v2 (Higher precision, heavier compute)
              </option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-300 block">
              Target Camera Capture Resolution
            </label>
            <select
              value={config.targetResolution}
              onChange={(e) =>
                onChangeConfig({
                  targetResolution: e.target.value as '640x480' | '1280x720',
                })
              }
              className="w-full px-3 py-2 text-xs bg-[#0B0F17] border border-slate-800 rounded-lg text-slate-100"
            >
              <option value="640x480">640 × 480 (Optimal real-time FPS)</option>
              <option value="1280x720">1280 × 720 (HD, restart camera to apply)</option>
            </select>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Object Inference Frame Skip</span>
              <span className="font-mono tabular-nums text-sky-400">
                Every {config.inferenceFrameSkip} frame(s)
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={5}
              step={1}
              value={config.inferenceFrameSkip}
              onChange={(e) =>
                onChangeConfig({ inferenceFrameSkip: parseInt(e.target.value, 10) })
              }
              className="w-full accent-sky-500"
            />
            <p className="text-[11px] text-slate-500">
              Throttles heavy object detection while keeping facial & hand tracking at full frame rate.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Max Tracked Faces / Hands</span>
              <span className="font-mono tabular-nums text-sky-400">
                {config.maxFaces} Faces · {config.maxHands} Hands
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min={1}
                max={5}
                value={config.maxFaces}
                onChange={(e) =>
                  onChangeConfig({
                    maxFaces: Math.max(1, Math.min(5, parseInt(e.target.value, 10) || 1)),
                  })
                }
                className="px-3 py-1.5 text-xs font-mono bg-[#0B0F17] border border-slate-800 rounded-lg text-slate-200"
              />
              <input
                type="number"
                min={1}
                max={2}
                value={config.maxHands}
                onChange={(e) =>
                  onChangeConfig({
                    maxHands: Math.max(1, Math.min(2, parseInt(e.target.value, 10) || 1)),
                  })
                }
                className="px-3 py-1.5 text-xs font-mono bg-[#0B0F17] border border-slate-800 rounded-lg text-slate-200"
              />
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-800">
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={config.mirrorCamera}
              onChange={(e) => onChangeConfig({ mirrorCamera: e.target.checked })}
              className="accent-sky-500 rounded"
            />
            Mirror horizontal webcam feed (recommended for natural air drawing & UI pointing)
          </label>
        </div>
      </div>
    </div>
  );
};
