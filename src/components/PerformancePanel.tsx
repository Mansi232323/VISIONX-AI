import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { CvFrameAnalytics, PerformanceSample } from '../types/vision';

interface PerformancePanelProps {
  perfHistory: PerformanceSample[];
  fps: number;
  cameraActive: boolean;
  sessionStartMs: number | null;
  tfMemory?: CvFrameAnalytics['tfMemory'] | null;
}

export const PerformancePanel: React.FC<PerformancePanelProps> = ({
  perfHistory,
  fps,
  cameraActive,
  sessionStartMs,
  tfMemory,
}) => {
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    if (!cameraActive || !sessionStartMs) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [cameraActive, sessionStartMs]);

  const uptimeSec =
    cameraActive && sessionStartMs
      ? Math.max(0, Math.floor((nowMs - sessionStartMs) / 1000))
      : 0;
  const uptimeFormatted = `${String(Math.floor(uptimeSec / 60)).padStart(2, '0')}:${String(
    uptimeSec % 60
  ).padStart(2, '0')}`;

  const latest = perfHistory[perfHistory.length - 1];
  const avgFps =
    perfHistory.length > 0
      ? Math.round(
          perfHistory.reduce((acc, s) => acc + s.fps, 0) / perfHistory.length
        )
      : 0;
  const avgLatency =
    perfHistory.length > 0
      ? Math.round(
          (perfHistory.reduce((acc, s) => acc + s.totalLatencyMs, 0) /
            perfHistory.length) *
            10
        ) / 10
      : 0;
  const budgetCompliancePct =
    perfHistory.length > 0
      ? Math.round(
          (perfHistory.filter((s) => s.totalLatencyMs <= 33.3).length /
            perfHistory.length) *
            100
        )
      : 0;

  const chartW = 640;
  const chartH = 160;
  const maxFps = Math.max(35, ...perfHistory.map((s) => s.fps));

  const fpsPoints = perfHistory
    .map((s, idx) => {
      const x =
        perfHistory.length > 1
          ? (idx / (perfHistory.length - 1)) * chartW
          : chartW / 2;
      const y = chartH - (s.fps / maxFps) * (chartH - 20) - 10;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const handleExportTelemetry = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      summary: {
        currentFps: fps,
        avgFps,
        avgLatencyMs: avgLatency,
        budgetCompliancePct,
        sessionUptimeSec: uptimeSec,
      },
      samples: perfHistory,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `visionx-performance-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-400">Current Throughput</p>
          <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-slate-100">
            {cameraActive ? `${fps} FPS` : '0 FPS'}
          </p>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-400">Rolling Avg FPS</p>
          <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-slate-100">
            {avgFps} FPS
          </p>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-400">Mean Frame Compute</p>
          <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-slate-100">
            {avgLatency} ms
          </p>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-400">30 FPS Budget Met</p>
          <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-sky-400">
            {budgetCompliancePct}%
          </p>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-400">Session Uptime</p>
          <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-slate-100">
            {uptimeFormatted}
          </p>
        </div>
      </div>

      {/* Live FPS Chart */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Real-Time Frame Rate Telemetry
            </h3>
            <p className="text-xs text-slate-400">
              Last {perfHistory.length} measurement windows (500ms interval)
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono tabular-nums text-sky-400">
              Peak {Math.max(0, ...perfHistory.map((s) => s.fps))} FPS
            </span>
            <button
              type="button"
              disabled={perfHistory.length === 0}
              onClick={handleExportTelemetry}
              className="px-3 py-1.5 text-xs font-medium bg-[#0B0F17] hover:bg-slate-800 disabled:opacity-40 border border-slate-800 text-slate-200 rounded-md inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
          </div>
        </div>

        {perfHistory.length < 2 ? (
          <div className="h-44 flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-lg">
            Start the camera to record live FPS and per-module inference latencies.
          </div>
        ) : (
          <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-3">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-40 overflow-visible"
            >
              <line
                x1={0}
                y1={chartH / 2}
                x2={chartW}
                y2={chartH / 2}
                stroke="#1e293b"
                strokeDasharray="4 4"
              />
              <polyline
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={fpsPoints}
              />
            </svg>
          </div>
        )}
      </div>

      {/* Per-Module Latency Table */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-slate-100">
          Module Compute Breakdown
        </h3>
        <div className="overflow-x-auto border border-slate-800 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0B0F17] text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3 font-medium">Module</th>
                <th className="py-2.5 px-3 font-medium text-right">Latest Compute</th>
                <th className="py-2.5 px-3 font-medium text-right">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              <tr>
                <td className="py-2.5 px-3 text-slate-200">MediaPipe Face Landmarker</td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sky-400">
                  {latest ? `${latest.faceLatencyMs} ms` : '—'}
                </td>
                <td className="py-2.5 px-3 text-right text-slate-400">
                  478 landmarks + 52 blendshapes
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 text-slate-200">MediaPipe Hand Landmarker</td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sky-400">
                  {latest ? `${latest.handLatencyMs} ms` : '—'}
                </td>
                <td className="py-2.5 px-3 text-right text-slate-400">
                  21 landmarks × up to 2 hands
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 text-slate-200">COCO-SSD Object Detector</td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sky-400">
                  {latest ? `${latest.objectLatencyMs} ms` : '—'}
                </td>
                <td className="py-2.5 px-3 text-right text-slate-400">
                  Frame-skipped async TensorFlow.js inference
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 text-slate-200">TensorFlow.js Tensor Allocation</td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sky-400">
                  {tfMemory ? `${tfMemory.numTensors} tensors (${tfMemory.numBytesMb} MB)` : '—'}
                </td>
                <td className="py-2.5 px-3 text-right text-slate-400">
                  Backend: {tfMemory?.backend ?? 'webgl'} · Auto-disposed intermediate buffers
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
