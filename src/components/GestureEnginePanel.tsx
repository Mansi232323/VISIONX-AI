import React from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  ActionLogItem,
  GestureMapping,
  GestureName,
  OperatingMode,
} from '../types/vision';

interface GestureEnginePanelProps {
  activeMode: OperatingMode;
  emergencyStopped: boolean;
  onToggleEmergencyStop: () => void;
  mappings: GestureMapping[];
  onUpdateMapping: (id: string, patch: Partial<GestureMapping>) => void;
  actionLogs: ActionLogItem[];
  onClearLogs: () => void;
}

const GESTURE_OPTIONS: GestureName[] = [
  'Open Palm',
  'Closed Fist',
  'Pinch',
  'Thumbs Up',
  'Thumbs Down',
  'Peace Sign',
  'OK Sign',
  'Pointing',
  'Rock Sign',
  'Swipe Left',
  'Swipe Right',
  'Two-Hand Spread',
  'Two-Hand Pause',
];

export const GestureEnginePanel: React.FC<GestureEnginePanelProps> = ({
  activeMode,
  emergencyStopped,
  onToggleEmergencyStop,
  mappings,
  onUpdateMapping,
  actionLogs,
  onClearLogs,
}) => {
  return (
    <div className="space-y-6">
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">
            Centralized Smart Gesture Control Engine
          </h3>
          <p className="text-xs text-slate-400">
            Mode-isolated registry · Active mode:{' '}
            <span className="text-sky-400 font-medium capitalize">{activeMode}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleEmergencyStop}
          className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors inline-flex items-center gap-2 whitespace-nowrap ${
            emergencyStopped
              ? 'bg-rose-500/20 border-rose-500/50 text-rose-200 hover:bg-rose-500/30'
              : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-rose-500/50'
          }`}
        >
          {emergencyStopped ? (
            <>
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              Emergency Stop Active — Resume Actions
            </>
          ) : (
            <>
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Automation Armed (Click to Emergency Stop)
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">
              Gesture-to-Action Registry
            </h3>
            <span className="text-xs text-slate-400">
              Only active mode mappings execute
            </span>
          </div>

          <div className="overflow-x-auto border border-slate-800 rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0B0F17] text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-3 font-medium">Mode</th>
                  <th className="py-2.5 px-3 font-medium">Gesture</th>
                  <th className="py-2.5 px-3 font-medium">Action</th>
                  <th className="py-2.5 px-3 font-medium text-right">Cooldown (ms)</th>
                  <th className="py-2.5 px-3 font-medium text-right">State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {mappings.map((m) => {
                  const inActiveMode =
                    m.mode === activeMode ||
                    (activeMode === 'combined' &&
                      (m.mode === 'drawing' || m.mode === 'youtube'));
                  return (
                    <tr
                      key={m.id}
                      className={
                        inActiveMode ? 'bg-sky-500/5' : 'opacity-65 hover:opacity-100'
                      }
                    >
                      <td className="py-2 px-3 capitalize font-medium text-slate-300">
                        {m.mode}
                      </td>
                      <td className="py-2 px-3">
                        <select
                          value={m.gesture}
                          onChange={(e) =>
                            onUpdateMapping(m.id, {
                              gesture: e.target.value as GestureName,
                            })
                          }
                          className="bg-[#0B0F17] border border-slate-800 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
                        >
                          {GESTURE_OPTIONS.map((g) => (
                            <option key={g} value={g}>
                              {g}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 px-3 text-slate-200">{m.actionLabel}</td>
                      <td className="py-2 px-3 text-right">
                        <input
                          type="number"
                          min={0}
                          max={5000}
                          step={100}
                          value={m.cooldownMs}
                          onChange={(e) =>
                            onUpdateMapping(m.id, {
                              cooldownMs: Math.max(0, parseInt(e.target.value, 10) || 0),
                            })
                          }
                          className="w-20 text-right font-mono tabular-nums bg-[#0B0F17] border border-slate-800 rounded px-2 py-1 text-xs text-slate-200"
                        />
                      </td>
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateMapping(m.id, { enabled: !m.enabled })
                          }
                          className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors ${
                            m.enabled
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                              : 'bg-slate-900 border-slate-700 text-slate-400'
                          }`}
                        >
                          {m.enabled ? 'Enabled' : 'Disabled'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Action Execution Logs */}
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">Action Execution Log</h3>
            {actionLogs.length > 0 && (
              <button
                type="button"
                onClick={onClearLogs}
                className="text-xs text-slate-400 hover:text-slate-200"
              >
                Clear
              </button>
            )}
          </div>

          {actionLogs.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              Triggered gesture actions and debounced/emergency events are recorded here.
            </p>
          ) : (
            <div className="divide-y divide-slate-800/80 max-h-[460px] overflow-y-auto pr-1">
              {actionLogs.map((log) => (
                <div key={log.id} className="py-2.5 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-200">{log.action}</span>
                    <span
                      className={`font-mono text-[11px] ${
                        log.status === 'executed'
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {log.status === 'executed' ? 'Executed' : 'Blocked'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      {log.gesture} · {log.targetModule}
                    </span>
                    <span className="font-mono tabular-nums">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </span>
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
