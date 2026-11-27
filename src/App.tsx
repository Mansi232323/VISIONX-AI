import React, { useCallback, useState } from 'react';
import {
  Activity,
  Box,
  Brain,
  Check,
  Copy,
  Cpu,
  Eye,
  Hand,
  LayoutDashboard,
  Menu,
  Paintbrush,
  Search,
  Settings,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Video,
  X,
  Youtube,
} from 'lucide-react';
import { AiLabPanel } from './components/AiLabPanel';
import { AirDrawingStudio } from './components/AirDrawingStudio';
import { FacialAnalysisPanel } from './components/FacialAnalysisPanel';
import { GestureEnginePanel } from './components/GestureEnginePanel';
import { GoogleSearchController } from './components/GoogleSearchController';
import { HandTrackingPanel } from './components/HandTrackingPanel';
import { LiveCameraViewport } from './components/LiveCameraViewport';
import { ModelConfigPanel } from './components/ModelConfigPanel';
import { ObjectDetectionPanel } from './components/ObjectDetectionPanel';
import { OverviewPanel } from './components/OverviewPanel';
import { PerformancePanel } from './components/PerformancePanel';
import { SettingsPrivacyPanel } from './components/SettingsPrivacyPanel';
import { YouTubeController } from './components/YouTubeController';
import {
  DEFAULT_GESTURE_MAPPINGS,
  INITIAL_CONFIG,
  INITIAL_OVERLAY_SETTINGS,
  INITIAL_PRIVACY,
  INITIAL_TOGGLES,
  useVisionPipeline,
} from './hooks/useVisionPipeline';
import {
  DashboardSection,
  GestureMapping,
  ModelConfigState,
  ModuleToggles,
  OperatingMode,
  OverlaySettings,
  PrivacySettings,
} from './types/vision';

interface NavItem {
  id: DashboardSection;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  suggestedMode?: OperatingMode;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', shortLabel: 'Overview', icon: LayoutDashboard },
  { id: 'ai_lab', label: 'AI / DL Vision Lab', shortLabel: 'AI Lab', icon: Brain },
  { id: 'face', label: 'Facial Analysis', shortLabel: 'Face', icon: Eye, suggestedMode: 'face' },
  { id: 'objects', label: 'Object Detection', shortLabel: 'Objects', icon: Box, suggestedMode: 'detection' },
  { id: 'hands', label: 'Hand Tracking', shortLabel: 'Hands', icon: Hand, suggestedMode: 'hand' },
  { id: 'gestures', label: 'Gesture Engine', shortLabel: 'Gestures', icon: Sliders },
  { id: 'drawing', label: 'Air Drawing Studio', shortLabel: 'Air Draw', icon: Paintbrush, suggestedMode: 'drawing' },
  { id: 'youtube', label: 'YouTube Controller', shortLabel: 'YouTube', icon: Youtube, suggestedMode: 'youtube' },
  { id: 'search', label: 'Google Search', shortLabel: 'Search', icon: Search, suggestedMode: 'search' },
  { id: 'models', label: 'Model Configuration', shortLabel: 'Models', icon: Cpu },
  { id: 'performance', label: 'Performance', shortLabel: 'Performance', icon: Activity },
  { id: 'settings', label: 'Privacy & Settings', shortLabel: 'Settings', icon: Settings },
];

const UPPER_NAV_IDS: DashboardSection[] = [
  'overview',
  'ai_lab',
  'face',
  'objects',
  'hands',
  'drawing',
  'youtube',
  'search',
];

export default function App() {
  const [section, setSection] = useState<DashboardSection>('overview');
  const [activeMode, setActiveMode] = useState<OperatingMode>('combined');
  const [toggles, setToggles] = useState<ModuleToggles>(INITIAL_TOGGLES);
  const [config, setConfig] = useState<ModelConfigState>(INITIAL_CONFIG);
  const [privacy, setPrivacy] = useState<PrivacySettings>(INITIAL_PRIVACY);
  const [overlaySettings, setOverlaySettings] = useState<OverlaySettings>(
    INITIAL_OVERLAY_SETTINGS
  );
  const [emergencyStopped, setEmergencyStopped] = useState(false);
  const [mappings, setMappings] = useState<GestureMapping[]>(DEFAULT_GESTURE_MAPPINGS);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [largeCamera, setLargeCamera] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const [lastCommand, setLastCommand] = useState<{
    actionId: string;
    seq: number;
  } | null>(null);

  const handleTriggeredAction = useCallback((mapping: GestureMapping) => {
    setLastCommand((prev) => ({
      actionId: mapping.actionId,
      seq: (prev?.seq ?? 0) + 1,
    }));
  }, []);

  const pipeline = useVisionPipeline(
    activeMode,
    toggles,
    config,
    privacy,
    emergencyStopped,
    mappings,
    overlaySettings,
    handleTriggeredAction
  );

  const handleToggleModule = (key: keyof ModuleToggles) => {
    setToggles((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleChangeConfig = (patch: Partial<ModelConfigState>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleChangeOverlaySettings = (patch: Partial<OverlaySettings>) => {
    setOverlaySettings((prev) => ({ ...prev, ...patch }));
  };

  const handleUpdatePrivacy = (patch: Partial<PrivacySettings>) => {
    setPrivacy((prev) => {
      const next = { ...prev, ...patch };
      if (!next.biometricConsentGranted) {
        setToggles((t) => ({ ...t, faceIdentityMatching: false }));
      }
      return next;
    });
  };

  const handleUpdateMapping = (id: string, patch: Partial<GestureMapping>) => {
    setMappings((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const handleNavigate = (target: DashboardSection) => {
    setSection(target);
    setMobileNavOpen(false);
    const navDef = NAV_ITEMS.find((n) => n.id === target);
    if (navDef?.suggestedMode) {
      setActiveMode(navDef.suggestedMode);
      if (
        navDef.suggestedMode === 'drawing' ||
        navDef.suggestedMode === 'youtube' ||
        navDef.suggestedMode === 'search' ||
        navDef.suggestedMode === 'hand'
      ) {
        setToggles((t) => ({ ...t, handTracking: true }));
      } else if (navDef.suggestedMode === 'face') {
        setToggles((t) => ({ ...t, facialAnalysis: true }));
      } else if (navDef.suggestedMode === 'detection') {
        setToggles((t) => ({ ...t, objectDetection: true }));
      }
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleCopySummary = async () => {
    const detectedList =
      pipeline.objects.length > 0
        ? pipeline.objects.map((o) => `${o.className} (${Math.round(o.score * 100)}%)`).join(', ')
        : 'None';
    const faceExpr = pipeline.faces[0]?.expression ?? 'None';
    const summary = `VISIONX AI Session | Mode: ${activeMode} | FPS: ${pipeline.fps} | Faces: ${pipeline.faces.length} (${faceExpr}) | Objects: ${detectedList} | Link: ${window.location.href}`;
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'VISIONX AI — Intelligent Vision System',
          text: 'Real-time Computer Vision, Facial Analysis, Object Detection, Hand Tracking & Air Drawing Studio.',
          url: window.location.href,
        });
      } catch {
        // user cancelled
      }
    } else {
      await handleCopyLink();
    }
  };

  const upperNavItems = NAV_ITEMS.filter((n) => UPPER_NAV_IDS.includes(n.id));

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex">
      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[240px] bg-[#0E131F] border-r border-slate-800/90 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-14 px-5 flex items-center justify-between border-b border-slate-800/90 shrink-0">
          <span className="text-base font-bold tracking-tight font-display text-slate-100 whitespace-nowrap">
            VISIONX AI
          </span>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 hover:text-slate-200"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/90 text-[11px] text-slate-500 space-y-1">
          <p className="font-medium text-slate-300">See. Understand. Interact. Create.</p>
          <p>Local-first browser CV · No recordings</p>
        </div>
      </aside>

      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar with Upper Feature Navigation + Share + Primary Actions */}
        <header className="h-14 px-4 sm:px-6 border-b border-slate-800/90 bg-[#0B0F17]/95 backdrop-blur-sm sticky top-0 z-20 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-1 text-slate-400 hover:text-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-bold tracking-tight font-display text-slate-100 lg:hidden whitespace-nowrap">
              VISIONX AI
            </span>
          </div>

          {/* Upper Feature Navigation */}
          <nav
            aria-label="Upper feature navigation"
            className="hidden md:flex items-center gap-5 overflow-x-auto no-scrollbar"
          >
            {upperNavItems.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`py-4 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-sky-400 text-sky-300'
                      : 'border-transparent text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {item.shortLabel}
                </button>
              );
            })}
          </nav>

          {/* Right Action Cluster: Share + E-Stop + Start/Stop Camera */}
          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={() => setShareOpen((v) => !v)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-700 bg-[#111827] hover:border-sky-500/50 text-slate-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Share2 className="w-3.5 h-3.5 text-sky-400" />
              Share
            </button>

            <button
              type="button"
              onClick={() => setEmergencyStopped((v) => !v)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                emergencyStopped
                  ? 'bg-rose-500/20 border-rose-500/50 text-rose-200'
                  : 'bg-[#111827] border-slate-700 text-slate-300 hover:border-rose-500/40'
              }`}
            >
              {emergencyStopped ? (
                <>
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                  E-Stop
                </>
              ) : (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  Armed
                </>
              )}
            </button>

            <button
              type="button"
              disabled={pipeline.cameraStarting}
              onClick={() =>
                pipeline.cameraActive ? pipeline.stopCamera() : void pipeline.startCamera()
              }
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                pipeline.cameraActive
                  ? 'bg-rose-500 hover:bg-rose-400 text-slate-950'
                  : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              {pipeline.cameraActive
                ? 'Stop Camera'
                : pipeline.cameraStarting
                ? 'Starting...'
                : 'Start Camera'}
            </button>

            {/* Share Popover */}
            {shareOpen && (
              <div className="absolute right-0 top-12 w-72 bg-[#111827] border border-slate-700 rounded-xl p-4 shadow-2xl z-50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-100">
                    Share VISIONX AI
                  </span>
                  <button
                    type="button"
                    onClick={() => setShareOpen(false)}
                    className="text-slate-400 hover:text-slate-200"
                    aria-label="Close share menu"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyLink()}
                    className="w-full px-3 py-2 text-xs bg-[#0B0F17] hover:bg-slate-800 border border-slate-800 text-slate-200 rounded-lg flex items-center justify-between"
                  >
                    <span>{copiedLink ? 'Link Copied' : 'Copy App URL'}</span>
                    {copiedLink ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopySummary()}
                    className="w-full px-3 py-2 text-xs bg-[#0B0F17] hover:bg-slate-800 border border-slate-800 text-slate-200 rounded-lg flex items-center justify-between"
                  >
                    <span>
                      {copiedSummary ? 'Summary Copied' : 'Copy Session Telemetry'}
                    </span>
                    {copiedSummary ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleNativeShare()}
                    className="w-full px-3 py-2 text-xs font-semibold bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-lg flex items-center justify-center gap-1.5"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Share via Device
                  </button>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Left: Working Features & Panels | Right: Large Persistent Live Camera Feed */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1720px] w-full mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT SIDE: Active Working Feature Workspace */}
            <div
              className={`order-2 lg:order-1 space-y-6 min-w-0 ${
                largeCamera ? 'lg:col-span-6' : 'lg:col-span-7'
              }`}
            >
              {section === 'overview' && (
                <OverviewPanel
                  cameraActive={pipeline.cameraActive}
                  fps={pipeline.fps}
                  faces={pipeline.faces}
                  objects={pipeline.objects}
                  hands={pipeline.hands}
                  activeMode={activeMode}
                  emergencyStopped={emergencyStopped}
                  toggles={toggles}
                  config={config}
                  modelInfo={pipeline.modelInfo}
                  onToggleModule={handleToggleModule}
                  onChangeMode={setActiveMode}
                  onNavigate={handleNavigate}
                  onChangeConfig={handleChangeConfig}
                />
              )}

              {section === 'ai_lab' && (
                <AiLabPanel
                  cameraActive={pipeline.cameraActive}
                  sobelCanvasRef={pipeline.sobelCanvasRef}
                  motionCanvasRef={pipeline.motionCanvasRef}
                  cvAnalytics={pipeline.cvAnalytics}
                  dlAnalytics={pipeline.dlAnalytics}
                  pose={pipeline.pose}
                  faces={pipeline.faces}
                  objectInteractions={pipeline.objectInteractions}
                  knnClasses={pipeline.knnClasses}
                  onCaptureKnnSample={pipeline.captureKnnSample}
                  onDeleteKnnClass={pipeline.deleteKnnClass}
                  onClearKnnModel={pipeline.clearKnnModel}
                  overlaySettings={overlaySettings}
                  onChangeOverlaySettings={handleChangeOverlaySettings}
                />
              )}

              {section === 'face' && (
                <FacialAnalysisPanel
                  faces={pipeline.faces}
                  blinkCount={pipeline.blinkCount}
                  blinkRatePerMin={pipeline.blinkRatePerMin}
                  onResetBlinks={pipeline.resetBlinkCounter}
                  privacy={privacy}
                  onUpdatePrivacy={handleUpdatePrivacy}
                  faceIdentityMatching={toggles.faceIdentityMatching}
                  onToggleIdentityMatching={() =>
                    handleToggleModule('faceIdentityMatching')
                  }
                  enrolledProfiles={pipeline.enrolledProfiles}
                  onEnrollFace={pipeline.enrollCurrentFace}
                  onDeleteProfile={pipeline.deleteEnrolledProfile}
                  onClearProfiles={pipeline.clearAllProfiles}
                />
              )}

              {section === 'objects' && (
                <ObjectDetectionPanel
                  objects={pipeline.objects}
                  objectInteractions={pipeline.objectInteractions}
                  objectLog={pipeline.objectLog}
                  onClearObjectLog={pipeline.clearObjectLog}
                  config={config}
                  onChangeConfig={handleChangeConfig}
                  modelStatus={pipeline.modelInfo.object.status}
                  cameraActive={pipeline.cameraActive}
                  customObjects={pipeline.customObjects}
                  onEnrollCustomObject={pipeline.enrollCustomObject}
                  onDeleteCustomObject={pipeline.deleteCustomObject}
                  onClearCustomObjects={pipeline.clearCustomObjects}
                />
              )}

              {section === 'hands' && (
                <HandTrackingPanel
                  hands={pipeline.hands}
                  gestureHistory={pipeline.gestureHistory}
                  config={config}
                  onChangeConfig={handleChangeConfig}
                />
              )}

              {section === 'gestures' && (
                <GestureEnginePanel
                  activeMode={activeMode}
                  emergencyStopped={emergencyStopped}
                  onToggleEmergencyStop={() => setEmergencyStopped((v) => !v)}
                  mappings={mappings}
                  onUpdateMapping={handleUpdateMapping}
                  actionLogs={pipeline.actionLogs}
                  onClearLogs={pipeline.clearLogs}
                />
              )}

              {section === 'drawing' && (
                <AirDrawingStudio
                  hands={pipeline.hands}
                  cameraActive={pipeline.cameraActive}
                  mirrorCamera={config.mirrorCamera}
                  emergencyStopped={emergencyStopped}
                  externalCommand={lastCommand}
                />
              )}

              {section === 'youtube' && (
                <YouTubeController
                  hands={pipeline.hands}
                  emergencyStopped={emergencyStopped}
                  onToggleEmergencyStop={() => setEmergencyStopped((v) => !v)}
                  externalCommand={lastCommand}
                />
              )}

              {section === 'search' && (
                <GoogleSearchController
                  hands={pipeline.hands}
                  cameraActive={pipeline.cameraActive}
                  mirrorCamera={config.mirrorCamera}
                  emergencyStopped={emergencyStopped}
                  externalCommand={lastCommand}
                />
              )}

              {section === 'models' && (
                <ModelConfigPanel
                  modelInfo={pipeline.modelInfo}
                  config={config}
                  onChangeConfig={handleChangeConfig}
                />
              )}

              {section === 'performance' && (
                <PerformancePanel
                  perfHistory={pipeline.perfHistory}
                  fps={pipeline.fps}
                  cameraActive={pipeline.cameraActive}
                  sessionStartMs={pipeline.sessionStartMs}
                  tfMemory={pipeline.cvAnalytics?.tfMemory}
                />
              )}

              {section === 'settings' && (
                <SettingsPrivacyPanel
                  privacy={privacy}
                  onUpdatePrivacy={handleUpdatePrivacy}
                  enrolledProfiles={pipeline.enrolledProfiles}
                  onClearProfiles={pipeline.clearAllProfiles}
                  cameraActive={pipeline.cameraActive}
                  onStopCamera={pipeline.stopCamera}
                />
              )}
            </div>

            {/* RIGHT SIDE: Large Persistent Live Camera Feed */}
            <div
              className={`order-1 lg:order-2 lg:sticky lg:top-20 ${
                largeCamera ? 'lg:col-span-6' : 'lg:col-span-5'
              }`}
            >
              <LiveCameraViewport
                videoRef={pipeline.videoRef}
                overlayCanvasRef={pipeline.overlayCanvasRef}
                cameraActive={pipeline.cameraActive}
                cameraStarting={pipeline.cameraStarting}
                cameraError={pipeline.cameraError}
                cameraDevices={pipeline.cameraDevices}
                selectedDeviceId={pipeline.selectedDeviceId}
                onSelectCamera={pipeline.handleSelectCamera}
                isFrozen={pipeline.isFrozen}
                onToggleFreeze={pipeline.toggleFreeze}
                onCaptureSnapshot={pipeline.captureSnapshotPng}
                overlaySettings={overlaySettings}
                onChangeOverlaySettings={handleChangeOverlaySettings}
                mirrorCamera={config.mirrorCamera}
                fps={pipeline.fps}
                toggles={toggles}
                onToggleModule={handleToggleModule}
                onStartCamera={() => void pipeline.startCamera()}
                onStopCamera={pipeline.stopCamera}
                targetResolution={config.targetResolution}
                largeCamera={largeCamera}
                onToggleLargeCamera={() => setLargeCamera((v) => !v)}
              />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
