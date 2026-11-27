import React, { useState } from 'react';
import {
  AlertTriangle,
  Info,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {
  EnrolledFaceProfile,
  ExpressionCategory,
  FaceAnalysis,
  PrivacySettings,
} from '../types/vision';

interface FacialAnalysisPanelProps {
  faces: FaceAnalysis[];
  blinkCount: number;
  blinkRatePerMin: number;
  onResetBlinks: () => void;
  privacy: PrivacySettings;
  onUpdatePrivacy: (patch: Partial<PrivacySettings>) => void;
  faceIdentityMatching: boolean;
  onToggleIdentityMatching: () => void;
  enrolledProfiles: EnrolledFaceProfile[];
  onEnrollFace: (name: string) => { ok: boolean; error?: string };
  onDeleteProfile: (id: string) => void;
  onClearProfiles: () => void;
}

const EXPRESSION_ORDER: ExpressionCategory[] = [
  'Happy',
  'Neutral',
  'Surprised',
  'Sad',
  'Angry',
  'Fearful',
  'Disgusted',
];

export const FacialAnalysisPanel: React.FC<FacialAnalysisPanelProps> = ({
  faces,
  blinkCount,
  blinkRatePerMin,
  onResetBlinks,
  privacy,
  onUpdatePrivacy,
  faceIdentityMatching,
  onToggleIdentityMatching,
  enrolledProfiles,
  onEnrollFace,
  onDeleteProfile,
  onClearProfiles,
}) => {
  const [profileName, setProfileName] = useState('');
  const [closureAlertThresholdMs, setClosureAlertThresholdMs] = useState(1200);
  const [enrollStatus, setEnrollStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const primary = faces[0];
  const prolongedClosure =
    Boolean(primary?.isBlinking) &&
    (primary?.eyeClosureMs ?? 0) >= closureAlertThresholdMs;

  const handleEnroll = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onEnrollFace(profileName);
    if (res.ok) {
      setEnrollStatus({
        type: 'success',
        text: `Enrolled "${profileName.trim()}" locally.`,
      });
      setProfileName('');
    } else {
      setEnrollStatus({
        type: 'error',
        text: res.error || 'Enrollment failed.',
      });
    }
  };

  return (
    <div className="space-y-6">
      {prolongedClosure && (
        <div className="bg-amber-500/15 border border-amber-500/40 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Prolonged eye closure detected ({primary.eyeClosureMs} ms exceeds{' '}
              {closureAlertThresholdMs} ms threshold).
            </span>
          </div>
          <span className="font-mono tabular-nums font-semibold">
            EAR {primary.avgEar.toFixed(3)}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Facial Landmarks, Eye & Mouth Telemetry */}
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Facial Geometry & Ocular Metrics
              </h3>
              <p className="text-xs text-slate-400">
                478-point MediaPipe Face Landmarker · {faces.length} face(s) in frame
              </p>
            </div>
            <button
              type="button"
              onClick={onResetBlinks}
              className="px-3 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 rounded-md transition-colors whitespace-nowrap"
            >
              Reset Blinks
            </button>
          </div>

          {primary ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="bg-[#0B0F17] border border-slate-800/90 rounded-lg p-3">
                  <p className="text-[11px] text-slate-400">Avg Eye Aspect Ratio</p>
                  <p className="mt-1 text-lg font-mono tabular-nums font-semibold text-slate-100">
                    {primary.avgEar.toFixed(3)}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-500">
                    L {primary.leftEar.toFixed(2)} / R {primary.rightEar.toFixed(2)}
                  </p>
                </div>

                <div className="bg-[#0B0F17] border border-slate-800/90 rounded-lg p-3">
                  <p className="text-[11px] text-slate-400">Blink Count & Rate</p>
                  <p className="mt-1 text-lg font-mono tabular-nums font-semibold text-slate-100">
                    {blinkCount}{' '}
                    <span className="text-xs font-normal text-sky-400">
                      ({blinkRatePerMin}/min)
                    </span>
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-500">
                    {primary.isBlinking
                      ? `Closed ${primary.eyeClosureMs} ms`
                      : 'Eyes open'}
                  </p>
                </div>

                <div className="bg-[#0B0F17] border border-slate-800/90 rounded-lg p-3">
                  <p className="text-[11px] text-slate-400">Mouth Aperture (MAR)</p>
                  <p className="mt-1 text-lg font-mono tabular-nums font-semibold text-slate-100">
                    {primary.mar.toFixed(3)}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {primary.isMouthOpen ? 'Mouth open' : 'Mouth closed'} · Smile{' '}
                    <span className="font-mono tabular-nums">{primary.smileScore}%</span>
                  </p>
                </div>

                <div className="bg-[#0B0F17] border border-slate-800/90 rounded-lg p-3">
                  <p className="text-[11px] text-slate-400">Head Attention Zone</p>
                  <p className="mt-1 text-sm font-semibold text-sky-300 truncate">
                    {primary.headAttentionZone}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-500">
                    Yaw {primary.headPose.yaw.toFixed(1)}°
                  </p>
                </div>

                <div className="bg-[#0B0F17] border border-slate-800/90 rounded-lg p-3">
                  <p className="text-[11px] text-slate-400">Facial Symmetry</p>
                  <p className="mt-1 text-lg font-mono tabular-nums font-semibold text-slate-100">
                    {primary.symmetryScore}%
                  </p>
                  <p className="text-[11px] text-slate-500">Landmark balance</p>
                </div>

                <div className="bg-[#0B0F17] border border-slate-800/90 rounded-lg p-3">
                  <p className="text-[11px] text-slate-400">Pitch / Roll</p>
                  <p className="mt-1 text-sm font-mono tabular-nums font-semibold text-slate-100">
                    {primary.headPose.pitch.toFixed(1)}° / {primary.headPose.roll.toFixed(1)}°
                  </p>
                  <p className="text-[11px] text-slate-500">3D head orientation</p>
                </div>

                <div className="bg-[#0B0F17] border border-slate-800/90 rounded-lg p-3">
                  <p className="text-[11px] text-slate-400">Iris Gaze Vector</p>
                  <p className="mt-1 text-sm font-semibold text-sky-300 truncate">
                    {primary.gazeDirection}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-500">
                    Offset {primary.gazeRatioX.toFixed(2)}
                  </p>
                </div>

                <div className="bg-[#0B0F17] border border-slate-800/90 rounded-lg p-3">
                  <p className="text-[11px] text-slate-400">Camera Distance</p>
                  <p className="mt-1 text-lg font-mono tabular-nums font-semibold text-slate-100">
                    ~{primary.estimatedDistanceCm} cm
                  </p>
                  <p className="text-[11px] text-slate-500">6.3cm IPD projection</p>
                </div>

                <div className="bg-[#0B0F17] border border-slate-800/90 rounded-lg p-3">
                  <p className="text-[11px] text-slate-400">PERCLOS Fatigue</p>
                  <p
                    className={`mt-1 text-sm font-semibold ${
                      primary.fatigueLevel === 'Drowsy Risk'
                        ? 'text-rose-400'
                        : primary.fatigueLevel === 'Mild Fatigue'
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                    }`}
                  >
                    {primary.fatigueLevel}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-500">
                    {primary.perclosPct}% closed (30s)
                  </p>
                </div>
              </div>

              {primary.embedding.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-slate-800">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>24-D Geometric Facial Embedding Spectrum</span>
                    <span className="font-mono tabular-nums">L2 Normalized</span>
                  </div>
                  <div className="h-9 flex items-end gap-1 bg-[#0B0F17] border border-slate-800 rounded-lg p-1.5">
                    {primary.embedding.map((val, idx) => (
                      <div
                        key={idx}
                        className="flex-1 bg-sky-400/75 rounded-t-[1px]"
                        style={{ height: `${Math.min(100, Math.max(8, Math.round(val * 320)))}%` }}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-4 text-xs">
                <span className="text-slate-300">
                  Eye-Closure Alert Threshold
                </span>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={500}
                    max={3000}
                    step={100}
                    value={closureAlertThresholdMs}
                    onChange={(e) =>
                      setClosureAlertThresholdMs(parseInt(e.target.value, 10))
                    }
                    className="w-28 accent-sky-500"
                  />
                  <span className="font-mono tabular-nums text-sky-400 w-16 text-right">
                    {closureAlertThresholdMs} ms
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-lg">
              Start the camera with Facial Analysis enabled to inspect live 478-point landmark metrics.
            </div>
          )}
        </div>

        {/* Visible Facial Expression Cue Classifier */}
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Visible Expression Cue Classification
              </h3>
              <p className="text-xs text-slate-400">
                Blendshape neural action-unit scoring (52 facial blendshapes)
              </p>
            </div>
            {primary && (
              <span className="text-sm font-mono tabular-nums font-semibold text-sky-400 whitespace-nowrap">
                {primary.expression} · {Math.round(primary.expressionConfidence * 100)}%
              </span>
            )}
          </div>

          <div className="space-y-2.5">
            {EXPRESSION_ORDER.map((category) => {
              const score = primary ? primary.expressionScores[category] ?? 0 : 0;
              const pct = Math.round(score * 100);
              const isTop = primary?.expression === category;
              return (
                <div key={category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className={isTop ? 'text-slate-100 font-medium' : 'text-slate-400'}>
                      {category}
                    </span>
                    <span className="font-mono tabular-nums text-slate-300">{pct}%</span>
                  </div>
                  <div className="h-2 bg-slate-900 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-150 ${
                        isTop ? 'bg-sky-400' : 'bg-slate-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-start gap-2 pt-2 border-t border-slate-800 text-[11px] text-slate-400 leading-relaxed">
            <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            <span>
              Outputs represent estimated visible facial muscle cues only and do not infer internal emotional or psychological states.
            </span>
          </div>
        </div>
      </div>

      {/* Consent-Based Local Facial Identification */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-sky-400" />
              <h3 className="text-sm font-semibold text-slate-100">
                Consent-Based Local Face Identification
              </h3>
            </div>
            <p className="text-xs text-slate-400">
              Separate from expression analysis. Embeddings are stored strictly in local browser storage only after explicit consent.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={privacy.biometricConsentGranted}
                onChange={(e) => {
                  onUpdatePrivacy({ biometricConsentGranted: e.target.checked });
                }}
                className="rounded border-slate-700 bg-slate-900 accent-sky-500"
              />
              I give explicit consent for local biometric matching
            </label>

            <button
              type="button"
              disabled={!privacy.biometricConsentGranted}
              onClick={onToggleIdentityMatching}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap disabled:opacity-40 ${
                faceIdentityMatching && privacy.biometricConsentGranted
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              {faceIdentityMatching && privacy.biometricConsentGranted
                ? 'Matching Active'
                : 'Enable Matching'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-slate-800">
          <form onSubmit={handleEnroll} className="space-y-3">
            <p className="text-xs font-medium text-slate-300">
              Enroll Authorized Profile
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="Authorized participant name"
                disabled={!privacy.biometricConsentGranted}
                className="flex-1 px-3 py-2 text-xs bg-[#0B0F17] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!privacy.biometricConsentGranted || faces.length === 0}
                className="px-4 py-2 text-xs font-medium bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 rounded-lg transition-colors whitespace-nowrap inline-flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Enroll Face
              </button>
            </div>
            {enrollStatus && (
              <p
                className={`text-xs ${
                  enrollStatus.type === 'success' ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {enrollStatus.text}
              </p>
            )}
            {primary && privacy.biometricConsentGranted && faceIdentityMatching && (
              <div className="flex items-center gap-2 text-xs text-slate-300 bg-[#0B0F17] border border-slate-800 rounded-lg px-3 py-2">
                <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0" />
                <span>
                  Current frame match:{' '}
                  <strong className="text-slate-100">
                    {primary.matchedProfile
                      ? `${primary.matchedProfile.name} (${Math.round(
                          primary.matchedProfile.similarity * 100
                        )}% cosine)`
                      : 'Unknown'}
                  </strong>
                </span>
              </div>
            )}
          </form>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-300">
                Enrolled Local Profiles ({enrolledProfiles.length})
              </p>
              {enrolledProfiles.length > 0 && (
                <button
                  type="button"
                  onClick={onClearProfiles}
                  className="text-xs text-rose-400 hover:text-rose-300"
                >
                  Delete All
                </button>
              )}
            </div>

            {enrolledProfiles.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                No local face profiles enrolled. Unknown faces are never identified covertly.
              </p>
            ) : (
              <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg overflow-hidden">
                {enrolledProfiles.map((profile) => (
                  <div
                    key={profile.id}
                    className="px-3 py-2 bg-[#0B0F17] flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="font-medium text-slate-200">{profile.name}</span>
                      <span className="text-slate-500 ml-2">
                        {new Date(profile.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteProfile(profile.id)}
                      className="p-1 text-slate-400 hover:text-rose-400 transition-colors"
                      aria-label={`Delete ${profile.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
