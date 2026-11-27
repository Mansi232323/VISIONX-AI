import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Delete,
  ExternalLink,
  History,
  Mic,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { HandAnalysis } from '../types/vision';

interface GoogleSearchControllerProps {
  hands: HandAnalysis[];
  cameraActive: boolean;
  mirrorCamera: boolean;
  emergencyStopped: boolean;
  externalCommand: { actionId: string; seq: number } | null;
}

const KEY_ROWS: ReadonlyArray<ReadonlyArray<string>> = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
  ['SPACE', 'BACKSPACE', 'CLEAR', 'SEARCH'],
];

export const GoogleSearchController: React.FC<GoogleSearchControllerProps> = ({
  hands,
  cameraActive,
  mirrorCamera,
  emergencyStopped,
  externalCommand,
}) => {
  const keyboardRef = useRef<HTMLDivElement | null>(null);
  const lastTypeTimeRef = useRef(0);

  const [query, setQuery] = useState('');
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [pointerPct, setPointerPct] = useState<{ x: number; y: number } | null>(null);
  const [confirmedQuery, setConfirmedQuery] = useState<string | null>(null);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [feedbackMsg, setFeedbackMsg] = useState('Aim with index finger and pinch to type.');
  const [voiceActive, setVoiceActive] = useState(false);

  const applyKey = (key: string) => {
    setConfirmedQuery(null);
    if (key === 'SPACE') {
      setQuery((q) => q + ' ');
      setFeedbackMsg('Inserted Space');
    } else if (key === 'BACKSPACE') {
      setQuery((q) => q.slice(0, -1));
      setFeedbackMsg('Removed last character');
    } else if (key === 'CLEAR') {
      setQuery('');
      setFeedbackMsg('Cleared search text');
    } else if (key === 'SEARCH') {
      const trimmed = query.trim();
      if (trimmed.length > 0) {
        setConfirmedQuery(trimmed);
        setSearchHistory((prev) =>
          [trimmed, ...prev.filter((item) => item !== trimmed)].slice(0, 10)
        );
        setFeedbackMsg('Search confirmed and ready to open.');
      } else {
        setFeedbackMsg('Enter text before confirming search.');
      }
    } else {
      setQuery((q) => q + key.toLowerCase());
      setFeedbackMsg(`Typed "${key}"`);
    }
  };

  useEffect(() => {
    if (!cameraActive || hands.length === 0 || emergencyStopped) {
      setPointerPct(null);
      setHoveredKey(null);
      return;
    }

    const hand = hands[0];
    const nx = mirrorCamera ? 1 - hand.indexTip.x : hand.indexTip.x;
    const ny = hand.indexTip.y;
    const clampedX = Math.max(0, Math.min(1, nx));
    const clampedY = Math.max(0, Math.min(1, ny));
    setPointerPct({ x: clampedX * 100, y: clampedY * 100 });

    const container = keyboardRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const clientX = rect.left + clampedX * rect.width;
    const clientY = rect.top + clampedY * rect.height;

    const buttons = container.querySelectorAll<HTMLButtonElement>('[data-vkey]');
    let found: string | null = null;
    buttons.forEach((btn) => {
      const br = btn.getBoundingClientRect();
      if (
        clientX >= br.left &&
        clientX <= br.right &&
        clientY >= br.top &&
        clientY <= br.bottom
      ) {
        found = btn.dataset.vkey ?? null;
      }
    });
    setHoveredKey(found);

    const now = performance.now();
    if (
      hand.gesture === 'Pinch' &&
      found &&
      now - lastTypeTimeRef.current > 700
    ) {
      lastTypeTimeRef.current = now;
      applyKey(found);
    }
  }, [hands, cameraActive, mirrorCamera, emergencyStopped]);

  useEffect(() => {
    if (!externalCommand || emergencyStopped) return;
    if (externalCommand.actionId === 'gs_backspace') {
      applyKey('BACKSPACE');
    } else if (externalCommand.actionId === 'gs_space') {
      applyKey('SPACE');
    } else if (externalCommand.actionId === 'gs_clear') {
      applyKey('CLEAR');
    } else if (externalCommand.actionId === 'gs_confirm_search') {
      applyKey('SEARCH');
    }
  }, [externalCommand]);

  const handleVoiceTyping = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => any })
        .webkitSpeechRecognition;

    if (!SpeechRec) {
      setFeedbackMsg('Web Speech API is not supported in this browser.');
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setVoiceActive(true);
    setFeedbackMsg('Listening for voice input...');

    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? '';
      if (transcript) {
        setQuery((prev) => (prev ? `${prev} ${transcript}` : transcript));
        setFeedbackMsg(`Voice input added: "${transcript}"`);
      }
      setVoiceActive(false);
    };

    recognition.onerror = () => {
      setFeedbackMsg('Voice recognition unavailable or cancelled.');
      setVoiceActive(false);
    };

    recognition.onend = () => {
      setVoiceActive(false);
    };

    recognition.start();
  };

  const searchUrl = useMemo(() => {
    if (!confirmedQuery) return '';
    return `https://www.google.com/search?q=${encodeURIComponent(confirmedQuery)}`;
  }, [confirmedQuery]);

  return (
    <div className="space-y-5">
      {/* Query Preview & Confirmation Bar */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Hand-Controlled Google Search Virtual Keyboard
            </h3>
            <p className="text-xs text-slate-400">
              {feedbackMsg}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleVoiceTyping}
              disabled={voiceActive}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border inline-flex items-center gap-1.5 ${
                voiceActive
                  ? 'bg-sky-500/20 border-sky-500/40 text-sky-300'
                  : 'bg-[#0B0F17] border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              {voiceActive ? 'Listening...' : 'Optional Voice Input'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[240px] flex items-center gap-2 px-3.5 py-2.5 bg-[#0B0F17] border border-slate-800 rounded-lg">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setConfirmedQuery(null);
                setQuery(e.target.value);
              }}
              placeholder="Pinch keys below or type manually..."
              className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none font-mono"
            />
          </div>

          <button
            type="button"
            onClick={() => applyKey('BACKSPACE')}
            className="px-3 py-2.5 text-xs bg-[#0B0F17] hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-lg inline-flex items-center gap-1.5"
          >
            <Delete className="w-4 h-4" />
            Backspace
          </button>

          <button
            type="button"
            onClick={() => applyKey('CLEAR')}
            className="px-3 py-2.5 text-xs bg-[#0B0F17] hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-lg inline-flex items-center gap-1.5"
          >
            <Trash2 className="w-4 h-4" />
            Clear
          </button>

          <button
            type="button"
            disabled={query.trim().length === 0 || emergencyStopped}
            onClick={() => applyKey('SEARCH')}
            className="px-4 py-2.5 text-xs font-semibold bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 rounded-lg transition-colors whitespace-nowrap"
          >
            Confirm Search (Thumbs Up)
          </button>
        </div>

        {emergencyStopped && (
          <div className="flex items-center gap-2 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>Emergency Stop is active. Gesture typing and search confirmation are paused.</span>
          </div>
        )}

        {confirmedQuery && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-4 py-3 text-xs">
            <div className="flex items-center gap-2 text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Search Confirmed: <strong className="font-mono text-slate-100">{confirmedQuery}</strong>
              </span>
            </div>
            <a
              href={searchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-md inline-flex items-center gap-1.5"
            >
              Open Google Results
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
      </div>

      {/* Virtual Alphabet Keyboard with Live Hand Cursor */}
      <div
        ref={keyboardRef}
        className="relative bg-[#111827] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-2.5 select-none overflow-hidden"
      >
        {KEY_ROWS.map((row, rIdx) => (
          <div key={rIdx} className="flex items-center justify-center gap-1.5 sm:gap-2">
            {row.map((key) => {
              const isHovered = hoveredKey === key;
              const isWide = key.length > 1;
              return (
                <button
                  key={key}
                  type="button"
                  data-vkey={key}
                  onClick={() => applyKey(key)}
                  className={`${
                    isWide ? 'px-4 sm:px-6' : 'flex-1 max-w-[54px]'
                  } h-11 sm:h-12 rounded-lg text-xs sm:text-sm font-mono font-medium border transition-colors ${
                    isHovered
                      ? 'bg-sky-500/30 border-sky-400 text-white'
                      : key === 'SEARCH'
                      ? 'bg-sky-500/15 border-sky-500/40 text-sky-300 hover:bg-sky-500/25'
                      : 'bg-[#0B0F17] border-slate-800 text-slate-200 hover:border-slate-600'
                  }`}
                >
                  {key}
                </button>
              );
            })}
          </div>
        ))}

        {pointerPct && (
          <div
            className="absolute w-5 h-5 -ml-2.5 -mt-2.5 rounded-full border-2 border-sky-400 bg-sky-400/20 pointer-events-none transition-transform duration-75"
            style={{
              left: `${pointerPct.x}%`,
              top: `${pointerPct.y}%`,
            }}
          />
        )}

        <div className="pt-2 text-center text-[11px] text-slate-500">
          Gestures: Pointing aims cursor · Pinch types key (700ms stabilization) · Swipe Left = Backspace · Swipe Right = Space · Thumbs Up = Confirm Search
        </div>
      </div>

      {/* Confirmed Search History */}
      {searchHistory.length > 0 && (
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 font-medium text-slate-200">
              <History className="w-4 h-4 text-sky-400" />
              <span>Recent Confirmed Searches</span>
            </div>
            <button
              type="button"
              onClick={() => setSearchHistory([])}
              className="text-slate-400 hover:text-slate-200"
            >
              Clear History
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {searchHistory.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setQuery(item);
                  setConfirmedQuery(item);
                }}
                className="px-3 py-1.5 text-xs bg-[#0B0F17] hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-md font-mono"
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
