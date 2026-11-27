import React from 'react';
import {
  Activity,
  Box,
  Cpu,
  Eye,
  Hand,
  ShieldAlert,
  Sliders,
} from 'lucide-react';
import { ModelRuntimeInfo } from '../cv/modelManager';
import {
  DashboardSection,
  FaceAnalysis,
  HandAnalysis,
  ModelConfigState,
  ModuleToggles,
  OperatingMode,
  TrackedObject,
} from '../types/vision';

interface OverviewPanelProps {
  cameraActive: boolean;
  fps: number;
  faces: FaceAnalysis[];
  objects: TrackedObject[];
  hands: HandAnalysis[];
  activeMode: OperatingMode;
  emergencyStopped: boolean;
  toggles: ModuleToggles;
  config: ModelConfigState;
  modelInfo: ModelRuntimeInfo;
  onToggleModule: (key: keyof ModuleToggles) => void;
  onChangeMode: (mode: OperatingMode) => void;
  onNavigate: (section: DashboardSection) => void;
  onChangeConfig: (patch: Partial<ModelConfigState>) => void;
}

const MODE_LABELS: Record<OperatingMode, string> = {
  detection: 'Detection Mode',
  face: 'Face Analysis Mode',
  hand: 'Hand Tracking Mode',
  drawing: 'Air Drawing Mode',
  youtube: 'YouTube Control Mode',
  search: 'Google Search Mode',
  combined: 'Combined AI Mode',
};

export const OverviewPanel: React.FC<OverviewPanelProps> = ({
  cameraActive,
  fps,
  faces,
  objects,
  hands,
  activeMode,
  emergencyStopped,
  toggles,
  config,
  modelInfo,
  onToggleModule,
  onChangeMode,
  onNavigate,
  onChangeConfig,
}) => {
  const primaryFace = faces[0];
  const primaryHand = hands[0];
  const readyCount = [
    modelInfo.face.status,
    modelInfo.hand.status,
    modelInfo.pose.status,
    modelInfo.object.status,
    modelInfo.mobilenet.status,
  ].filter((s) => s === 'ready').length;

  return (
    <div className="space-y-6">
      {/* Primary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Webcam & Throughput</span>
            <Activity className="w-4 h-4 text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-100">
              {cameraActive ? `${fps} FPS` : 'Idle'}
            </span>
            <span className="text-xs text-slate-500">
              {cameraActive ? config.targetResolution : 'No stream'}
            </span>
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Faces & Expression Cue</span>
            <Eye className="w-4 h-4 text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-100">
              {faces.length}
            </span>
            <span className="text-xs text-slate-400 truncate">
              {primaryFace
                ? `${primaryFace.expression} (${Math.round(
                    primaryFace.expressionConfidence * 100
                  )}%)`
                : 'No face'}
            </span>
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Tracked Objects</span>
            <Box className="w-4 h-4 text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-100">
              {objects.length}
            </span>
            <span className="text-xs text-slate-400 truncate">
              {objects.length > 0
                ? objects
                    .slice(0, 2)
                    .map((o) => o.className)
                    .join(', ')
                : 'Awaiting frames'}
            </span>
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Hands & Gesture</span>
            <Hand className="w-4 h-4 text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-100">
              {hands.length}
            </span>
            <span className="text-xs text-slate-400 truncate">
              {primaryHand ? primaryHand.gesture : 'None'}
            </span>
          </div>
        </div>
      </div>

      {/* Control Matrix: Operating Mode + Module Switches + Quick Thresholds */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">Operating Mode</h3>
            <span className="text-xs text-slate-400">
              {emergencyStopped ? 'Automation Locked' : 'Active'}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {(Object.keys(MODE_LABELS) as OperatingMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeMode(mode)}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-between ${
                  activeMode === mode
                    ? 'bg-sky-500/15 text-sky-300 border border-sky-500/40'
                    : 'bg-slate-900/60 text-slate-300 border border-transparent hover:bg-slate-800/70'
                }`}
              >
                <span>{MODE_LABELS[mode]}</span>
                {activeMode === mode && (
                  <span className="text-[11px] font-mono text-sky-400">Selected</span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">Pipeline Modules</h3>
            <Cpu className="w-4 h-4 text-slate-400" />
          </div>
          <div className="divide-y divide-slate-800/80">
            {[
              {
                key: 'facialAnalysis' as const,
                label: 'Facial Landmarks',
                status: modelInfo.face.status,
              },
              {
                key: 'objectDetection' as const,
                label: 'Object Hybrid AI',
                status: modelInfo.object.status,
              },
              {
                key: 'handTracking' as const,
                label: 'Hand Tracking',
                status: modelInfo.hand.status,
              },
              {
                key: 'poseTracking' as const,
                label: '33-Pt Pose Network',
                status: modelInfo.pose.status,
              },
              {
                key: 'faceMeshOverlay' as const,
                label: '478-Pt Face Mesh',
                status: toggles.faceMeshOverlay ? 'ready' : 'idle',
              },
            ].map((item) => (
              <div
                key={item.key}
                className="py-2 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-200 truncate">
                    {item.label}
                  </p>
                  <p className="text-[11px] text-slate-500 capitalize">
                    Model: {item.status}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleModule(item.key)}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    toggles[item.key]
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                      : 'bg-slate-900 text-slate-400 border border-slate-700'
                  }`}
                >
                  {toggles[item.key] ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>
          <div className="pt-1 flex items-center justify-between text-xs text-slate-400">
            <span>Models loaded: {readyCount} / 5</span>
            <button
              type="button"
              onClick={() => onNavigate('models')}
              className="text-sky-400 hover:text-sky-300 font-medium"
            >
              Configure Models
            </button>
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">Inference Controls</h3>
            <Sliders className="w-4 h-4 text-slate-400" />
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-300">Object Confidence Threshold</span>
                <span className="font-mono tabular-nums text-sky-400">
                  {Math.round(config.objectConfidenceThreshold * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.25}
                max={0.9}
                step={0.05}
                value={config.objectConfidenceThreshold}
                onChange={(e) =>
                  onChangeConfig({
                    objectConfidenceThreshold: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-sky-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-300">Object Model Backbone</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig({ objectModelBase: 'lite_mobilenet_v2' })
                  }
                  className={`px-2.5 py-1.5 text-xs rounded-md border transition-colors ${
                    config.objectModelBase === 'lite_mobilenet_v2'
                      ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  Lite MobileNet
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig({ objectModelBase: 'mobilenet_v2' })
                  }
                  className={`px-2.5 py-1.5 text-xs rounded-md border transition-colors ${
                    config.objectModelBase === 'mobilenet_v2'
                      ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  Full MobileNet
                </button>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-300">Gesture Sensitivity</span>
                <span className="font-mono tabular-nums text-sky-400">
                  {Math.round(config.gestureSensitivity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.4}
                max={0.95}
                step={0.05}
                value={config.gestureSensitivity}
                onChange={(e) =>
                  onChangeConfig({
                    gestureSensitivity: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-sky-500"
              />
            </div>

            <div className="pt-2 border-t border-slate-800 flex items-center gap-2 text-xs text-slate-400">
              <ShieldAlert className="w-4 h-4 text-slate-500 shrink-0" />
              <span>
                Hands-free actions run only inside the active module mode.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
