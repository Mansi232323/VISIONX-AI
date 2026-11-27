import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Hand,
  Info,
  Pause,
  Play,
  ShieldAlert,
} from 'lucide-react';
import { HandAnalysis } from '../types/vision';

interface VideoItem {
  id: string;
  youtubeId: string;
  title: string;
  channel: string;
  duration: string;
}

const CURATED_VIDEOS: VideoItem[] = [
  {
    id: 'v1',
    youtubeId: 'aircAruvnKk',
    title: 'But what is a neural network? | Deep learning chapter 1',
    channel: '3Blue1Brown',
    duration: '19:13',
  },
  {
    id: 'v2',
    youtubeId: 'IHZwWFHWa-w',
    title: 'Gradient descent, how neural networks learn',
    channel: '3Blue1Brown',
    duration: '21:01',
  },
  {
    id: 'v3',
    youtubeId: 'WUvTyaaNkzM',
    title: 'The essence of calculus — Visual Foundations',
    channel: '3Blue1Brown',
    duration: '17:04',
  },
  {
    id: 'v4',
    youtubeId: 'fNk_zzaMoSs',
    title: 'Vectors, what even are they? | Linear Algebra',
    channel: '3Blue1Brown',
    duration: '09:52',
  },
  {
    id: 'v5',
    youtubeId: 'kYB8IZa5AuE',
    title: 'Linear transformations and matrices',
    channel: '3Blue1Brown',
    duration: '10:58',
  },
];

interface YouTubeControllerProps {
  hands: HandAnalysis[];
  emergencyStopped: boolean;
  onToggleEmergencyStop: () => void;
  externalCommand: { actionId: string; seq: number } | null;
}

export const YouTubeController: React.FC<YouTubeControllerProps> = ({
  hands,
  emergencyStopped,
  onToggleEmergencyStop,
  externalCommand,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);

  const [controllerEnabled, setControllerEnabled] = useState(true);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeVideo, setActiveVideo] = useState<VideoItem>(CURATED_VIDEOS[0]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [cursorPaused, setCursorPaused] = useState(false);
  const [lastCommandText, setLastCommandText] = useState('Waiting for hand gesture...');

  const sendYouTubeCommand = (func: 'playVideo' | 'pauseVideo') => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func, args: [] }),
        '*'
      );
    } catch {
      // ignore cross-origin postMessage noise
    }
  };

  const handlePlay = () => {
    sendYouTubeCommand('playVideo');
    setIsPlaying(true);
    setLastCommandText('Play Video (Thumb Up)');
  };

  const handlePause = () => {
    sendYouTubeCommand('pauseVideo');
    setIsPlaying(false);
    setLastCommandText('Pause Video (Closed Fist)');
  };

  const handleScrollDown = () => {
    setSelectedIndex((idx) => Math.min(CURATED_VIDEOS.length - 1, idx + 1));
    feedRef.current?.scrollBy({ top: 96, behavior: 'smooth' });
    setLastCommandText('Scroll Down (Swipe Right / Two-Finger)');
  };

  const handleScrollUp = () => {
    setSelectedIndex((idx) => Math.max(0, idx - 1));
    feedRef.current?.scrollBy({ top: -96, behavior: 'smooth' });
    setLastCommandText('Scroll Up (Swipe Left)');
  };

  const handleSelectVideo = () => {
    const target = CURATED_VIDEOS[selectedIndex];
    if (target) {
      setActiveVideo(target);
      setIsPlaying(true);
      setLastCommandText(`Loaded "${target.title}" (Pinch)`);
    }
  };

  useEffect(() => {
    if (!externalCommand || !controllerEnabled || emergencyStopped) return;
    switch (externalCommand.actionId) {
      case 'yt_cursor_pause':
        setCursorPaused((v) => !v);
        setLastCommandText('Toggled Interaction Cursor (Open Palm)');
        break;
      case 'yt_scroll_down':
      case 'yt_two_finger_scroll':
        handleScrollDown();
        break;
      case 'yt_scroll_up':
        handleScrollUp();
        break;
      case 'yt_play':
        handlePlay();
        break;
      case 'yt_pause':
        handlePause();
        break;
      case 'yt_select':
        handleSelectVideo();
        break;
      case 'yt_navigate':
        setSelectedIndex((idx) => (idx + 1) % CURATED_VIDEOS.length);
        setLastCommandText('Navigated Next Video Card (Pointing)');
        break;
      default:
        break;
    }
  }, [externalCommand]);

  const primaryHand = hands[0];

  return (
    <div className="space-y-5">
      {/* Control Header */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Hand className="w-5 h-5 text-sky-400 shrink-0" />
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Hand-Controlled YouTube Workspace
            </h3>
            <p className="text-xs text-slate-400">
              Last Command: <span className="text-sky-300 font-medium">{lastCommandText}</span>
              {primaryHand && (
                <span className="text-slate-500 ml-2">
                  · Live Hand: {primaryHand.gesture}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setControllerEnabled((v) => !v)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
              controllerEnabled
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            {controllerEnabled ? 'Gesture Control On' : 'Gesture Control Off'}
          </button>

          <button
            type="button"
            onClick={onToggleEmergencyStop}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border inline-flex items-center gap-1.5 ${
              emergencyStopped
                ? 'bg-rose-500/20 border-rose-500/50 text-rose-200'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-rose-500/40'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            {emergencyStopped ? 'Emergency Stopped' : 'Emergency Stop'}
          </button>
        </div>
      </div>

      {/* Player + Gesture Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-[#111827] border border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="aspect-video bg-black">
            <iframe
              ref={iframeRef}
              title={activeVideo.title}
              src={`https://www.youtube.com/embed/${activeVideo.youtubeId}?enablejsapi=1&rel=0`}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>

          <div className="p-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800">
            <div className="min-w-0">
              <h4 className="text-sm font-semibold text-slate-100 truncate">
                {activeVideo.title}
              </h4>
              <p className="text-xs text-slate-400">
                {activeVideo.channel} · {isPlaying ? 'Playing' : 'Paused'} ·{' '}
                {cursorPaused ? 'Cursor Paused' : 'Cursor Active'}
              </p>
            </div>

            {/* Manual Fallback Controls */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePlay}
                className="px-3 py-1.5 text-xs font-medium bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-md inline-flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                Play
              </button>
              <button
                type="button"
                onClick={handlePause}
                className="px-3 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-md inline-flex items-center gap-1.5"
              >
                <Pause className="w-3.5 h-3.5" />
                Pause
              </button>
              <button
                type="button"
                onClick={handleScrollUp}
                aria-label="Scroll Up"
                className="p-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 rounded-md"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleScrollDown}
                aria-label="Scroll Down"
                className="p-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 rounded-md"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Selectable Playlist + Mapping Legend */}
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-slate-100">
              Video Queue (Gesture Navigable)
            </h4>
            <div ref={feedRef} className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {CURATED_VIDEOS.map((item, idx) => {
                const isFocused = idx === selectedIndex;
                const isActive = item.id === activeVideo.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedIndex(idx);
                      setActiveVideo(item);
                      setIsPlaying(true);
                    }}
                    className={`w-full text-left p-3 rounded-lg border transition-colors ${
                      isFocused
                        ? 'bg-sky-500/15 border-sky-500/50 text-slate-100'
                        : 'bg-[#0B0F17] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <p className="text-xs font-medium line-clamp-2">{item.title}</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {item.channel} · {item.duration}
                      {isActive ? ' · Now Loaded' : ''}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 space-y-2 text-[11px] text-slate-400">
            <p className="font-medium text-slate-300">Active Gesture Bindings</p>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1">
              <span>Thumbs Up: Play</span>
              <span>Closed Fist: Pause</span>
              <span>Swipe Right: Scroll Down</span>
              <span>Swipe Left: Scroll Up</span>
              <span>Pointing: Next Card</span>
              <span>Pinch: Load Video</span>
              <span>Open Palm: Pause Cursor</span>
              <span>Peace Sign: Scroll</span>
            </div>
            <div className="pt-2 flex items-start gap-1.5 text-slate-500">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                Browser sandbox mode controls this embedded player directly without OS-level desktop automation.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
