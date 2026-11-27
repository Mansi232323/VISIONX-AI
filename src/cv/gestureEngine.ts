import {
  ActionLogItem,
  GestureHistoryItem,
  GestureMapping,
  GestureName,
  HandAnalysis,
  OperatingMode,
} from '../types/vision';

export const DEFAULT_GESTURE_MAPPINGS: GestureMapping[] = [
  // YouTube Control Mode
  {
    id: 'yt-palm',
    gesture: 'Open Palm',
    mode: 'youtube',
    actionId: 'yt_cursor_pause',
    actionLabel: 'Pause Interaction / Activate Cursor',
    enabled: true,
    cooldownMs: 900,
  },
  {
    id: 'yt-swipe-right',
    gesture: 'Swipe Right',
    mode: 'youtube',
    actionId: 'yt_scroll_down',
    actionLabel: 'Scroll Feed Down',
    enabled: true,
    cooldownMs: 750,
  },
  {
    id: 'yt-swipe-left',
    gesture: 'Swipe Left',
    mode: 'youtube',
    actionId: 'yt_scroll_up',
    actionLabel: 'Scroll Feed Up',
    enabled: true,
    cooldownMs: 750,
  },
  {
    id: 'yt-thumb-up',
    gesture: 'Thumbs Up',
    mode: 'youtube',
    actionId: 'yt_play',
    actionLabel: 'Play Video',
    enabled: true,
    cooldownMs: 1100,
  },
  {
    id: 'yt-fist',
    gesture: 'Closed Fist',
    mode: 'youtube',
    actionId: 'yt_pause',
    actionLabel: 'Pause Video',
    enabled: true,
    cooldownMs: 1100,
  },
  {
    id: 'yt-pinch',
    gesture: 'Pinch',
    mode: 'youtube',
    actionId: 'yt_select',
    actionLabel: 'Select Highlighted Video',
    enabled: true,
    cooldownMs: 900,
  },
  {
    id: 'yt-peace',
    gesture: 'Peace Sign',
    mode: 'youtube',
    actionId: 'yt_two_finger_scroll',
    actionLabel: 'Continuous Two-Finger Scroll',
    enabled: true,
    cooldownMs: 500,
  },
  {
    id: 'yt-point',
    gesture: 'Pointing',
    mode: 'youtube',
    actionId: 'yt_navigate',
    actionLabel: 'Move Selection Cursor',
    enabled: true,
    cooldownMs: 450,
  },

  // Google Search Mode
  {
    id: 'gs-point',
    gesture: 'Pointing',
    mode: 'search',
    actionId: 'gs_hover_key',
    actionLabel: 'Aim Virtual Keyboard Cursor',
    enabled: true,
    cooldownMs: 100,
  },
  {
    id: 'gs-pinch',
    gesture: 'Pinch',
    mode: 'search',
    actionId: 'gs_type_key',
    actionLabel: 'Select / Type Focused Key',
    enabled: true,
    cooldownMs: 700,
  },
  {
    id: 'gs-swipe-left',
    gesture: 'Swipe Left',
    mode: 'search',
    actionId: 'gs_backspace',
    actionLabel: 'Backspace Character',
    enabled: true,
    cooldownMs: 700,
  },
  {
    id: 'gs-swipe-right',
    gesture: 'Swipe Right',
    mode: 'search',
    actionId: 'gs_space',
    actionLabel: 'Insert Space',
    enabled: true,
    cooldownMs: 700,
  },
  {
    id: 'gs-thumb-up',
    gesture: 'Thumbs Up',
    mode: 'search',
    actionId: 'gs_confirm_search',
    actionLabel: 'Confirm & Submit Search',
    enabled: true,
    cooldownMs: 1800,
  },
  {
    id: 'gs-fist',
    gesture: 'Closed Fist',
    mode: 'search',
    actionId: 'gs_clear',
    actionLabel: 'Clear Search Query',
    enabled: true,
    cooldownMs: 1400,
  },

  // Air Drawing Mode
  {
    id: 'dr-point',
    gesture: 'Pointing',
    mode: 'drawing',
    actionId: 'draw_stroke',
    actionLabel: 'Draw Active Stroke (Index Tip)',
    enabled: true,
    cooldownMs: 0,
  },
  {
    id: 'dr-palm',
    gesture: 'Open Palm',
    mode: 'drawing',
    actionId: 'draw_hover',
    actionLabel: 'Navigation Hover (Pause Ink)',
    enabled: true,
    cooldownMs: 0,
  },
  {
    id: 'dr-peace',
    gesture: 'Peace Sign',
    mode: 'drawing',
    actionId: 'draw_recognize',
    actionLabel: 'Run Automatic Shape Recognition',
    enabled: true,
    cooldownMs: 1400,
  },
  {
    id: 'dr-fist',
    gesture: 'Closed Fist',
    mode: 'drawing',
    actionId: 'draw_clear',
    actionLabel: 'Clear Air Canvas',
    enabled: true,
    cooldownMs: 1500,
  },
];

export interface ProcessedGestureDispatch {
  stableGesture: GestureName;
  triggeredAction: GestureMapping | null;
  newHistoryItem: GestureHistoryItem | null;
  newLogItem: ActionLogItem | null;
}

export class SmartGestureEngine {
  private stabilityBuffer: GestureName[] = [];
  private lastActionTimes = new Map<string, number>();
  private lastHistoryGesture: GestureName = 'None';
  private lastHistoryTime = 0;

  public reset() {
    this.stabilityBuffer = [];
    this.lastActionTimes.clear();
    this.lastHistoryGesture = 'None';
    this.lastHistoryTime = 0;
  }

  public processFrame(
    hands: HandAnalysis[],
    activeMode: OperatingMode,
    mappings: GestureMapping[],
    stabilityFrames: number,
    emergencyStopped: boolean,
    nowMs: number
  ): ProcessedGestureDispatch {
    const primaryHand = hands[0];
    if (!primaryHand || primaryHand.gesture === 'None') {
      this.stabilityBuffer = [];
      return {
        stableGesture: 'None',
        triggeredAction: null,
        newHistoryItem: null,
        newLogItem: null,
      };
    }

    const currentGesture = primaryHand.gesture;
    const isInstantSwipe =
      currentGesture === 'Swipe Left' || currentGesture === 'Swipe Right';

    this.stabilityBuffer.push(currentGesture);
    const requiredFrames = isInstantSwipe ? 1 : Math.max(1, stabilityFrames);
    if (this.stabilityBuffer.length > requiredFrames) {
      this.stabilityBuffer.shift();
    }

    const isStable =
      isInstantSwipe ||
      (this.stabilityBuffer.length >= requiredFrames &&
        this.stabilityBuffer.every((g) => g === currentGesture));

    if (!isStable) {
      return {
        stableGesture: 'None',
        triggeredAction: null,
        newHistoryItem: null,
        newLogItem: null,
      };
    }

    let newHistoryItem: GestureHistoryItem | null = null;
    if (
      currentGesture !== this.lastHistoryGesture ||
      nowMs - this.lastHistoryTime > 1200
    ) {
      this.lastHistoryGesture = currentGesture;
      this.lastHistoryTime = nowMs;
      newHistoryItem = {
        id: `${nowMs}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: nowMs,
        gesture: currentGesture,
        handedness: primaryHand.handedness,
        confidence: primaryHand.gestureConfidence,
        mode: activeMode,
      };
    }

    // Two-Hand Pause acts as an automatic safety trigger when held
    // Match mappings strictly for activeMode (or combined mode)
    const eligibleMappings = mappings.filter((m) => {
      if (!m.enabled || m.gesture !== currentGesture) return false;
      if (activeMode === 'combined') {
        return m.mode === 'drawing' || m.mode === 'youtube';
      }
      return m.mode === activeMode;
    });

    if (eligibleMappings.length === 0) {
      return {
        stableGesture: currentGesture,
        triggeredAction: null,
        newHistoryItem,
        newLogItem: null,
      };
    }

    const mapping = eligibleMappings[0];
    if (emergencyStopped) {
      return {
        stableGesture: currentGesture,
        triggeredAction: null,
        newHistoryItem,
        newLogItem: {
          id: `log-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: nowMs,
          gesture: currentGesture,
          action: mapping.actionLabel,
          targetModule: activeMode,
          status: 'blocked_emergency',
        },
      };
    }

    const lastTime = this.lastActionTimes.get(mapping.id) ?? 0;
    if (mapping.cooldownMs > 0 && nowMs - lastTime < mapping.cooldownMs) {
      return {
        stableGesture: currentGesture,
        triggeredAction: null,
        newHistoryItem,
        newLogItem: null,
      };
    }

    this.lastActionTimes.set(mapping.id, nowMs);
    return {
      stableGesture: currentGesture,
      triggeredAction: mapping,
      newHistoryItem,
      newLogItem:
        mapping.cooldownMs > 0
          ? {
              id: `log-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
              timestamp: nowMs,
              gesture: currentGesture,
              action: mapping.actionLabel,
              targetModule: activeMode,
              status: 'executed',
            }
          : null,
    };
  }
}
