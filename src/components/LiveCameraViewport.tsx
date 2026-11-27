import React from 'react';
import {
  Camera,
  CameraOff,
  Contrast,
  Crosshair,
  Eye,
  EyeOff,
  Grid3X3,
  Hand,
  ImageDown,
  Layers,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  ShieldCheck,
  User,
  Video,
} from 'lucide-react';
import {
  CameraDeviceOption,
  ModuleToggles,
  OverlaySettings,
} from '../types/vision';

interface LiveCameraViewportProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  overlayCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  cameraActive: boolean;
  cameraStarting: boolean;
  cameraError: string | null;
  cameraDevices: CameraDeviceOption[];
  selectedDeviceId: string;
  onSelectCamera: (deviceId: string) => void;
  isFrozen: boolean;
  onToggleFreeze: () => void;
  onCaptureSnapshot: () => void;
  overlaySettings: OverlaySettings;
  onChangeOverlaySettings: (patch: Partial<OverlaySettings>) => void;
  mirrorCamera: boolean;
  fps: number;
  toggles: ModuleToggles;
  onToggleModule: (key: keyof ModuleToggles) => void;
  onStartCamera: () => void;
  onStopCamera: () => void;
  targetResolution?: '640x480' | '1280x720';
  largeCamera?: boolean;
  onToggleLargeCamera?: () => void;
  compact?: boolean;
}

export const LiveCameraViewport: React.FC<LiveCameraViewportProps> = ({
  videoRef,
  overlayCanvasRef,
  cameraActive,
  cameraStarting,
  cameraError,
  cameraDevices,
  selectedDeviceId,
  onSelectCamera,
  isFrozen,
  onToggleFreeze,
  onCaptureSnapshot,
  overlaySettings,
  onChangeOverlaySettings,
  mirrorCamera,
  fps,
  toggles,
  onToggleModule,
  onStartCamera,
  onStopCamera,
  targetResolution = '640x480',
  largeCamera = false,
  onToggleLargeCamera,
}) => {
  return (
    <div className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-800 bg-[#0F1522]">
        <div className="flex items-center gap-2 min-w-0">
          <Video className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="text-sm font-medium text-slate-200 truncate">
            Live Camera Feed
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap shrink-0">
            {cameraActive ? (isFrozen ? 'Frozen' : `${fps} FPS`) : 'Standby'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {cameraDevices.length > 0 && (
            <select
              value={selectedDeviceId}
              onChange={(e) => onSelectCamera(e.target.value)}
              aria-label="Select camera device"
              className="px-2 py-1 text-xs bg-[#0B0F17] border border-slate-800 rounded-md text-slate-300 max-w-[130px] truncate"
            >
              {cameraDevices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label}
                </option>
              ))}
            </select>
          )}
          {onToggleLargeCamera && (
            <button
              type="button"
              onClick={onToggleLargeCamera}
              title={largeCamera ? 'Standard Camera Width' : 'Expand Camera Size'}
              className={`p-1.5 rounded-md border transition-colors ${
                largeCamera
                  ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                  : 'bg-[#0B0F17] border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              {largeCamera ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Video & Inference Canvas */}
      <div
        className={`relative w-full bg-[#070A10] flex items-center justify-center overflow-hidden ${
          targetResolution === '1280x720' ? 'aspect-video' : 'aspect-[4/3]'
        }`}
      >
        <video
          ref={videoRef}
          playsInline
          muted
          className={`w-full h-full object-contain ${
            mirrorCamera ? '-scale-x-100' : ''
          } ${cameraActive ? 'opacity-100' : 'opacity-0'}`}
        />
        <canvas
          ref={overlayCanvasRef}
          className={`absolute inset-0 w-full h-full object-contain pointer-events-none ${
            cameraActive ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {!cameraActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center">
            {cameraError ? (
              <div className="max-w-sm space-y-3">
                <CameraOff className="w-8 h-8 text-rose-400 mx-auto" />
                <p className="text-sm font-medium text-rose-300">Camera Unavailable</p>
                <p className="text-xs text-slate-400 leading-relaxed">{cameraError}</p>
                <button
                  type="button"
                  onClick={onStartCamera}
                  className="px-4 py-2 text-xs font-medium bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-lg transition-colors whitespace-nowrap"
                >
                  Retry Camera Access
                </button>
              </div>
            ) : (
              <div className="max-w-xs space-y-3">
                <div className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto">
                  <Camera className="w-5 h-5 text-sky-400" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-100">
                    Camera Standby
                  </p>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    All computer vision inference runs locally in your browser with zero uploads.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={cameraStarting}
                  onClick={onStartCamera}
                  className="px-4 py-2 text-xs font-semibold bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 rounded-lg transition-colors whitespace-nowrap inline-flex items-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {cameraStarting ? 'Requesting Permission...' : 'Start Camera'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right-Column Quick Controls Toolbar */}
      <div className="p-3 border-t border-slate-800 bg-[#0F1522] space-y-2.5">
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => onToggleModule('facialAnalysis')}
            className={`px-2 py-1.5 text-xs font-medium rounded-md border transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
              toggles.facialAnalysis
                ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <span>Face</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleModule('objectDetection')}
            className={`px-2 py-1.5 text-xs font-medium rounded-md border transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
              toggles.objectDetection
                ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span>Objects</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleModule('handTracking')}
            className={`px-2 py-1.5 text-xs font-medium rounded-md border transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
              toggles.handTracking
                ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Hand className="w-3.5 h-3.5 shrink-0" />
            <span>Hands</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleModule('poseTracking')}
            className={`px-2 py-1.5 text-xs font-medium rounded-md border transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
              toggles.poseTracking
                ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <User className="w-3.5 h-3.5 shrink-0" />
            <span>Pose</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onChangeOverlaySettings({
                  privacyBlurFace: !overlaySettings.privacyBlurFace,
                })
              }
              title="Toggle Privacy Face Blur"
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                overlaySettings.privacyBlurFace
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-[#0B0F17] border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" />
              Blur Face
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeOverlaySettings({ showGrid: !overlaySettings.showGrid })
              }
              title="Toggle Rule-of-Thirds Grid"
              className={`p-1.5 rounded-md border transition-colors ${
                overlaySettings.showGrid
                  ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                  : 'bg-[#0B0F17] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeOverlaySettings({
                  showCoordinates: !overlaySettings.showCoordinates,
                })
              }
              title="Toggle Anchor Coordinates"
              className={`p-1.5 rounded-md border transition-colors ${
                overlaySettings.showCoordinates
                  ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                  : 'bg-[#0B0F17] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeOverlaySettings({
                  highContrast: !overlaySettings.highContrast,
                })
              }
              title="Toggle High-Contrast Overlay"
              className={`p-1.5 rounded-md border transition-colors ${
                overlaySettings.highContrast
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-[#0B0F17] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Contrast className="w-3.5 h-3.5" />
            </button>
          </div>

          {cameraActive && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleFreeze}
                title={isFrozen ? 'Resume live stream' : 'Freeze current frame'}
                className={`p-1.5 rounded-md border transition-colors ${
                  isFrozen
                    ? 'bg-amber-500/20 border-amber-500/50 text-amber-200'
                    : 'bg-[#0B0F17] border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                {isFrozen ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={onCaptureSnapshot}
                title="Download Snapshot PNG"
                className="p-1.5 rounded-md border bg-[#0B0F17] border-slate-800 text-slate-300 hover:border-slate-700 transition-colors"
              >
                <ImageDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onStopCamera}
                className="px-2.5 py-1.5 text-xs font-medium bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/40 rounded-md transition-colors whitespace-nowrap"
              >
                Stop
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
