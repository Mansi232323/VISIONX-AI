import React from 'react';
import { Monitor, ShieldCheck, Trash2 } from 'lucide-react';
import { EnrolledFaceProfile, PrivacySettings } from '../types/vision';

interface SettingsPrivacyPanelProps {
  privacy: PrivacySettings;
  onUpdatePrivacy: (patch: Partial<PrivacySettings>) => void;
  enrolledProfiles: EnrolledFaceProfile[];
  onClearProfiles: () => void;
  cameraActive: boolean;
  onStopCamera: () => void;
}

export const SettingsPrivacyPanel: React.FC<SettingsPrivacyPanelProps> = ({
  privacy,
  onUpdatePrivacy,
  enrolledProfiles,
  onClearProfiles,
  cameraActive,
  onStopCamera,
}) => {
  return (
    <div className="space-y-6">
      {/* Privacy-First Controls */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-400" />
          <h3 className="text-sm font-semibold text-slate-100">
            Privacy-First Governance & Biometric Controls
          </h3>
        </div>

        <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg overflow-hidden text-xs">
          <div className="p-4 bg-[#0B0F17] flex items-center justify-between gap-4">
            <div>
              <p className="font-medium text-slate-200">Explicit Camera Activation</p>
              <p className="text-slate-400">
                Webcam stream starts only upon user click and stops immediately when disabled.
              </p>
            </div>
            <button
              type="button"
              disabled={!cameraActive}
              onClick={onStopCamera}
              className="px-3 py-1.5 rounded-md border border-slate-700 bg-slate-900 disabled:opacity-40 text-slate-200 hover:border-rose-500/40 whitespace-nowrap"
            >
              {cameraActive ? 'Stop Camera Now' : 'Camera Stopped'}
            </button>
          </div>

          <div className="p-4 bg-[#0B0F17] flex items-center justify-between gap-4">
            <div>
              <p className="font-medium text-slate-200">Zero Default Video Recording</p>
              <p className="text-slate-400">
                Video frames are processed ephemerally in memory and never recorded or uploaded.
              </p>
            </div>
            <span className="font-mono text-emerald-400 whitespace-nowrap">Enforced</span>
          </div>

          <div className="p-4 bg-[#0B0F17] flex items-center justify-between gap-4">
            <div>
              <p className="font-medium text-slate-200">Consent-Based Local Face Identification</p>
              <p className="text-slate-400">
                Biometric matching requires explicit opt-in. Currently{' '}
                {enrolledProfiles.length} profile(s) stored locally.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onUpdatePrivacy({
                    biometricConsentGranted: !privacy.biometricConsentGranted,
                  })
                }
                className={`px-3 py-1.5 rounded-md border transition-colors whitespace-nowrap ${
                  privacy.biometricConsentGranted
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                {privacy.biometricConsentGranted ? 'Consent Granted' : 'Opted Out'}
              </button>
              {enrolledProfiles.length > 0 && (
                <button
                  type="button"
                  onClick={onClearProfiles}
                  className="px-3 py-1.5 rounded-md border border-rose-500/40 bg-rose-500/10 text-rose-300 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Purge Data
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Hosted Browser App vs Local Desktop Execution Scope */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Monitor className="w-5 h-5 text-sky-400" />
          <h3 className="text-sm font-semibold text-slate-100">
            Execution Environment & Deployment Capabilities
          </h3>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          Browser sandboxes protect visitors by disallowing direct OS mouse/keyboard control from hosted web pages. Below is the exact capability boundary between this hosted web application and local desktop execution.
        </p>

        <div className="overflow-x-auto border border-slate-800 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0B0F17] text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3 font-medium">Capability</th>
                <th className="py-2.5 px-3 font-medium">Hosted Browser App</th>
                <th className="py-2.5 px-3 font-medium">Local Desktop Runtime</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              <tr>
                <td className="py-2.5 px-3 text-slate-200">Webcam & MediaPipe Face/Hand</td>
                <td className="py-2.5 px-3 text-emerald-400">Real-time via WebRTC + WASM</td>
                <td className="py-2.5 px-3 text-emerald-400">OpenCV + MediaPipe</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 text-slate-200">Multi-Object Detection & Tracking</td>
                <td className="py-2.5 px-3 text-emerald-400">COCO-SSD WebGL + IoU Tracker</td>
                <td className="py-2.5 px-3 text-emerald-400">YOLO + OpenCV</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 text-slate-200">Air Drawing & 12-Shape Recognition</td>
                <td className="py-2.5 px-3 text-emerald-400">Full Canvas + PNG Export</td>
                <td className="py-2.5 px-3 text-emerald-400">OpenCV Virtual Canvas</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 text-slate-200">YouTube & Google Search Control</td>
                <td className="py-2.5 px-3 text-sky-400">In-App Workspace & Player</td>
                <td className="py-2.5 px-3 text-emerald-400">OS-Wide via PyAutoGUI</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
