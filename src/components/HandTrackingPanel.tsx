import React from 'react';
import { GestureHistoryItem, HandAnalysis, ModelConfigState } from '../types/vision';

interface HandTrackingPanelProps {
  hands: HandAnalysis[];
  gestureHistory: GestureHistoryItem[];
  config: ModelConfigState;
  onChangeConfig: (patch: Partial<ModelConfigState>) => void;
}

const FINGER_NAMES = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'] as const;

export const HandTrackingPanel: React.FC<HandTrackingPanelProps> = ({
  hands,
  gestureHistory,
  config,
  onChangeConfig,
}) => {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Hand Telemetry */}
        <div className="lg:col-span-2 bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                21-Landmark Hand Tracking & Kinematics
              </h3>
              <p className="text-xs text-slate-400">
                Normalized phalanx angles, palm normal orientation & temporal velocity
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-sky-400">
              {hands.length} hand(s)
            </span>
          </div>

          {hands.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-lg">
              Show one or both hands in front of the camera to inspect 21-point landmarks and gestures.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {hands.map((hand) => (
                <div
                  key={`${hand.handedness}-${hand.id}`}
                  className="bg-[#0B0F17] border border-slate-800 rounded-lg p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-100">
                      {hand.handedness} Hand
                    </span>
                    <span className="text-xs font-mono tabular-nums text-emerald-400">
                      {hand.gesture} ({Math.round(hand.gestureConfidence * 100)}%)
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2 rounded bg-[#111827] border border-slate-800/80">
                      <span className="text-slate-400 block text-[11px]">Finger Count</span>
                      <span className="font-mono tabular-nums text-slate-100 font-semibold">
                        {hand.fingerCount} / 5
                      </span>
                    </div>
                    <div className="p-2 rounded bg-[#111827] border border-slate-800/80">
                      <span className="text-slate-400 block text-[11px]">Palm Orientation</span>
                      <span className="font-mono text-slate-100 font-semibold">
                        {hand.palmOrientation}
                      </span>
                    </div>
                    <div className="p-2 rounded bg-[#111827] border border-slate-800/80">
                      <span className="text-slate-400 block text-[11px]">Pinch Distance</span>
                      <span className="font-mono tabular-nums text-slate-100 font-semibold">
                        {hand.pinchDistance.toFixed(3)} {hand.isPinching ? '(Active)' : ''}
                      </span>
                    </div>
                    <div className="p-2 rounded bg-[#111827] border border-slate-800/80">
                      <span className="text-slate-400 block text-[11px]">Velocity (vx, vy)</span>
                      <span className="font-mono tabular-nums text-slate-100 font-semibold">
                        {hand.velocity.vx.toFixed(2)}, {hand.velocity.vy.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <span className="text-[11px] text-slate-400 block">
                      Finger Extension & Joint Articulation Angle
                    </span>
                    <div className="grid grid-cols-5 gap-1.5">
                      {FINGER_NAMES.map((fname, idx) => {
                        const up = hand.fingersExtended[idx];
                        const deg = hand.fingerFlexionDeg[idx];
                        return (
                          <div
                            key={fname}
                            className={`text-center py-1.5 rounded text-[11px] border ${
                              up
                                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                                : 'bg-slate-900 border-slate-800 text-slate-500'
                            }`}
                          >
                            <span className="block">{fname}</span>
                            <span className="font-mono tabular-nums text-[10px] opacity-80">
                              {deg}°
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Sensitivity & Stability Controls */}
          <div className="pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex justify-between text-xs mb-1">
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
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Temporal Stability Window</span>
                <span className="font-mono tabular-nums text-sky-400">
                  {config.gestureStabilityFrames} frames
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={8}
                step={1}
                value={config.gestureStabilityFrames}
                onChange={(e) =>
                  onChangeConfig({
                    gestureStabilityFrames: parseInt(e.target.value, 10),
                  })
                }
                className="w-full accent-sky-500"
              />
            </div>
          </div>
        </div>

        {/* Recent Gesture History */}
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">Gesture History</h3>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              Last {gestureHistory.length}
            </span>
          </div>
          {gestureHistory.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              Stable recognized gestures appear here in real time.
            </p>
          ) : (
            <div className="divide-y divide-slate-800/80 max-h-[380px] overflow-y-auto pr-1">
              {gestureHistory.map((item) => (
                <div
                  key={item.id}
                  className="py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-200 truncate">
                      {item.gesture}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {item.handedness} · {item.mode}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono tabular-nums text-sky-400">
                      {Math.round(item.confidence * 100)}%
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-slate-500">
                      {new Date(item.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
