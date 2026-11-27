import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Eraser,
  FlipHorizontal2,
  MousePointer,
  Paintbrush,
  Redo2,
  Sparkles,
  Sun,
  Trash2,
  Undo2,
} from 'lucide-react';
import { Point2D, recognizeShape } from '../cv/shapeRecognizer';
import {
  HandAnalysis,
  ShapeRecognitionResult,
} from '../types/vision';

interface Stroke {
  points: Point2D[];
  color: string;
  size: number;
  isEraser: boolean;
  neonGlow: boolean;
  mirroredSymmetry: boolean;
}

interface AirDrawingStudioProps {
  hands: HandAnalysis[];
  cameraActive: boolean;
  mirrorCamera: boolean;
  emergencyStopped: boolean;
  externalCommand: { actionId: string; seq: number } | null;
}

const BRUSH_COLORS = [
  '#38bdf8',
  '#34d399',
  '#f59e0b',
  '#fb7185',
  '#a78bfa',
  '#f8fafc',
];

const RECOGNIZABLE_SHAPES = [
  'Straight Line',
  'Circle',
  'Oval',
  'Triangle',
  'Square',
  'Rectangle',
  'Pentagon',
  'Hexagon',
  'Star',
  'Heart',
  'Arrow',
  'Spiral',
] as const;

type CanvasBgMode = 'dark_grid' | 'pure_black' | 'light_paper';

const CANVAS_W = 800;
const CANVAS_H = 500;

export const AirDrawingStudio: React.FC<AirDrawingStudioProps> = ({
  hands,
  cameraActive,
  mirrorCamera,
  emergencyStopped,
  externalCommand,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [redoStack, setRedoStack] = useState<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const smoothedTipRef = useRef<Point2D | null>(null);
  const pointerDownRef = useRef(false);

  const [interactionMode, setInteractionMode] = useState<'draw' | 'navigate'>('draw');
  const [brushColor, setBrushColor] = useState('#38bdf8');
  const [brushSize, setBrushSize] = useState(6);
  const [isEraser, setIsEraser] = useState(false);
  const [neonGlow, setNeonGlow] = useState(false);
  const [symmetryMirror, setSymmetryMirror] = useState(false);
  const [bgMode, setBgMode] = useState<CanvasBgMode>('dark_grid');
  const [autoSnapClean, setAutoSnapClean] = useState(false);
  const [cursorPos, setCursorPos] = useState<Point2D | null>(null);
  const [recognized, setRecognized] = useState<ShapeRecognitionResult | null>(null);

  const redrawCanvas = useCallback(
    (
      allStrokes: Stroke[],
      currentStroke: Stroke | null,
      cursor: Point2D | null,
      drawingNow: boolean
    ) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const bgFill =
        bgMode === 'light_paper'
          ? '#f8fafc'
          : bgMode === 'pure_black'
          ? '#000000'
          : '#070A10';

      ctx.fillStyle = bgFill;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      if (bgMode === 'dark_grid') {
        ctx.strokeStyle = 'rgba(30, 41, 59, 0.45)';
        ctx.lineWidth = 1;
        for (let x = 0; x <= CANVAS_W; x += 40) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, CANVAS_H);
          ctx.stroke();
        }
        for (let y = 0; y <= CANVAS_H; y += 40) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(CANVAS_W, y);
          ctx.stroke();
        }
      }

      if (symmetryMirror) {
        ctx.strokeStyle =
          bgMode === 'light_paper'
            ? 'rgba(100, 116, 139, 0.3)'
            : 'rgba(56, 189, 248, 0.25)';
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(CANVAS_W / 2, 0);
        ctx.lineTo(CANVAS_W / 2, CANVAS_H);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const drawStrokePath = (pts: Point2D[], stroke: Stroke, mirrorX: boolean) => {
        if (pts.length < 2) return;
        ctx.save();
        ctx.beginPath();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = stroke.size;
        const strokeColor = stroke.isEraser ? bgFill : stroke.color;
        ctx.strokeStyle = strokeColor;
        if (stroke.neonGlow && !stroke.isEraser) {
          ctx.shadowBlur = 14;
          ctx.shadowColor = strokeColor;
        }
        const getX = (x: number) => (mirrorX ? CANVAS_W - x : x);
        ctx.moveTo(getX(pts[0].x), pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(getX(pts[i].x), pts[i].y);
        }
        ctx.stroke();
        ctx.restore();
      };

      const drawList = currentStroke ? [...allStrokes, currentStroke] : allStrokes;
      for (const s of drawList) {
        drawStrokePath(s.points, s, false);
        if (s.mirroredSymmetry) {
          drawStrokePath(s.points, s, true);
        }
      }

      if (cursor) {
        ctx.beginPath();
        ctx.arc(cursor.x, cursor.y, Math.max(6, brushSize / 2 + 3), 0, Math.PI * 2);
        ctx.strokeStyle = drawingNow ? '#38bdf8' : '#94a3b8';
        ctx.lineWidth = 2;
        ctx.stroke();

        if (drawingNow) {
          ctx.beginPath();
          ctx.arc(cursor.x, cursor.y, 3, 0, Math.PI * 2);
          ctx.fillStyle = isEraser ? '#fb7185' : brushColor;
          ctx.fill();
        }
      }
    },
    [bgMode, brushColor, brushSize, isEraser, symmetryMirror]
  );

  const commitActiveStroke = useCallback(() => {
    const stroke = activeStrokeRef.current;
    activeStrokeRef.current = null;
    if (!stroke || stroke.points.length < 2) return;

    const result = recognizeShape(stroke.points);
    if (result.shape !== 'Freeform') {
      setRecognized(result);
    }

    const finalStroke: Stroke =
      autoSnapClean && result.cleanPoints && result.cleanPoints.length >= 2 && !stroke.isEraser
        ? { ...stroke, points: result.cleanPoints }
        : stroke;

    setStrokes((prev) => [...prev, finalStroke]);
    setRedoStack([]);
  }, [autoSnapClean]);

  useEffect(() => {
    if (!cameraActive || hands.length === 0 || emergencyStopped) {
      if (activeStrokeRef.current) {
        commitActiveStroke();
      }
      if (!pointerDownRef.current) {
        setCursorPos(null);
      }
      return;
    }

    const primary = hands[0];
    const nx = mirrorCamera ? 1 - primary.indexTip.x : primary.indexTip.x;
    const ny = primary.indexTip.y;
    const rawX = Math.max(0, Math.min(CANVAS_W, nx * CANVAS_W));
    const rawY = Math.max(0, Math.min(CANVAS_H, ny * CANVAS_H));

    const prevTip = smoothedTipRef.current;
    const smoothTip: Point2D = prevTip
      ? { x: prevTip.x * 0.55 + rawX * 0.45, y: prevTip.y * 0.55 + rawY * 0.45 }
      : { x: rawX, y: rawY };
    smoothedTipRef.current = smoothTip;
    setCursorPos(smoothTip);

    const shouldDraw = interactionMode === 'draw' && primary.gesture === 'Pointing';

    if (shouldDraw) {
      if (!activeStrokeRef.current) {
        activeStrokeRef.current = {
          points: [smoothTip],
          color: brushColor,
          size: brushSize,
          isEraser,
          neonGlow,
          mirroredSymmetry: symmetryMirror,
        };
      } else {
        const pts = activeStrokeRef.current.points;
        const last = pts[pts.length - 1];
        if (Math.hypot(smoothTip.x - last.x, smoothTip.y - last.y) > 2.5) {
          pts.push(smoothTip);
        }
      }
    } else if (activeStrokeRef.current) {
      commitActiveStroke();
    }
  }, [
    hands,
    cameraActive,
    mirrorCamera,
    emergencyStopped,
    interactionMode,
    brushColor,
    brushSize,
    isEraser,
    neonGlow,
    symmetryMirror,
    commitActiveStroke,
  ]);

  useEffect(() => {
    const drawingNow =
      pointerDownRef.current ||
      (cameraActive &&
        !emergencyStopped &&
        interactionMode === 'draw' &&
        hands[0]?.gesture === 'Pointing');
    redrawCanvas(strokes, activeStrokeRef.current, cursorPos, Boolean(drawingNow));
  }, [strokes, cursorPos, cameraActive, emergencyStopped, interactionMode, hands, redrawCanvas]);

  const handleUndo = useCallback(() => {
    setStrokes((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [last, ...r]);
      return prev.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const [first, ...rest] = prev;
      setStrokes((s) => [...s, first]);
      return rest;
    });
  }, []);

  const handleClear = useCallback(() => {
    activeStrokeRef.current = null;
    setStrokes([]);
    setRedoStack([]);
    setRecognized(null);
  }, []);

  const handleRecognizeLast = useCallback(() => {
    const last = strokes[strokes.length - 1];
    if (!last || last.points.length < 4) return;
    const result = recognizeShape(last.points);
    setRecognized(result);
  }, [strokes]);

  const handleSnapLastToClean = useCallback(() => {
    if (!recognized?.cleanPoints || strokes.length === 0) return;
    const cleanPts = recognized.cleanPoints;
    setStrokes((prev) => {
      const updated = [...prev];
      const last = updated[updated.length - 1];
      updated[updated.length - 1] = { ...last, points: cleanPts };
      return updated;
    });
  }, [recognized, strokes.length]);

  useEffect(() => {
    if (!externalCommand) return;
    if (externalCommand.actionId === 'draw_recognize') {
      handleRecognizeLast();
    } else if (externalCommand.actionId === 'draw_clear') {
      handleClear();
    }
  }, [externalCommand, handleRecognizeLast, handleClear]);

  // Keyboard shortcuts: Ctrl+Z, Ctrl+Y, Space (toggle Draw/Navigate)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.code === 'Space') {
        e.preventDefault();
        setInteractionMode((m) => (m === 'draw' ? 'navigate' : 'draw'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    redrawCanvas(strokes, null, null, false);
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `visionx-air-drawing-${Date.now()}.png`;
    a.click();
  };

  const getPointerCoords = (e: React.PointerEvent<HTMLCanvasElement>): Point2D => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (interactionMode !== 'draw') return;
    pointerDownRef.current = true;
    const pt = getPointerCoords(e);
    setCursorPos(pt);
    activeStrokeRef.current = {
      points: [pt],
      color: brushColor,
      size: brushSize,
      isEraser,
      neonGlow,
      mirroredSymmetry: symmetryMirror,
    };
    redrawCanvas(strokes, activeStrokeRef.current, pt, true);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getPointerCoords(e);
    setCursorPos(pt);
    if (!pointerDownRef.current || !activeStrokeRef.current) return;
    activeStrokeRef.current.points.push(pt);
    redrawCanvas(strokes, activeStrokeRef.current, pt, true);
  };

  const onPointerUp = () => {
    if (!pointerDownRef.current) return;
    pointerDownRef.current = false;
    commitActiveStroke();
  };

  return (
    <div className="space-y-4">
      {/* Studio Toolbar */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-[#0B0F17] border border-slate-800 rounded-lg p-1">
            <button
              type="button"
              onClick={() => setInteractionMode('draw')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                interactionMode === 'draw'
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Paintbrush className="w-3.5 h-3.5" />
              Draw Mode
            </button>
            <button
              type="button"
              onClick={() => setInteractionMode('navigate')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                interactionMode === 'navigate'
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <MousePointer className="w-3.5 h-3.5" />
              Navigate / Pause
            </button>
          </div>

          <div className="flex items-center gap-1.5 pl-1">
            {BRUSH_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setIsEraser(false);
                  setBrushColor(c);
                }}
                aria-label={`Select color ${c}`}
                className={`w-6 h-6 rounded-full border-2 transition-transform ${
                  !isEraser && brushColor === c
                    ? 'border-white scale-110'
                    : 'border-slate-700'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
            <button
              type="button"
              onClick={() => setIsEraser((v) => !v)}
              className={`ml-1 px-2.5 py-1.5 text-xs rounded-md border inline-flex items-center gap-1.5 ${
                isEraser
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                  : 'bg-[#0B0F17] border-slate-800 text-slate-300'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              Eraser
            </button>
          </div>

          <div className="flex items-center gap-2 pl-1 text-xs text-slate-300">
            <span>Size</span>
            <input
              type="range"
              min={2}
              max={20}
              step={2}
              value={brushSize}
              onChange={(e) => setBrushSize(parseInt(e.target.value, 10))}
              className="w-20 accent-sky-500"
            />
            <span className="font-mono tabular-nums text-slate-400 w-7">
              {brushSize}px
            </span>
          </div>

          <button
            type="button"
            onClick={() => setNeonGlow((v) => !v)}
            className={`px-2.5 py-1.5 text-xs rounded-md border inline-flex items-center gap-1.5 ${
              neonGlow
                ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                : 'bg-[#0B0F17] border-slate-800 text-slate-400'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            Neon Glow
          </button>

          <button
            type="button"
            onClick={() => setSymmetryMirror((v) => !v)}
            className={`px-2.5 py-1.5 text-xs rounded-md border inline-flex items-center gap-1.5 ${
              symmetryMirror
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-[#0B0F17] border-slate-800 text-slate-400'
            }`}
          >
            <FlipHorizontal2 className="w-3.5 h-3.5" />
            Symmetry
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={bgMode}
            onChange={(e) => setBgMode(e.target.value as CanvasBgMode)}
            aria-label="Canvas background mode"
            className="px-2.5 py-1.5 text-xs bg-[#0B0F17] border border-slate-800 text-slate-300 rounded-md"
          >
            <option value="dark_grid">Dark Grid</option>
            <option value="pure_black">Pure Black</option>
            <option value="light_paper">Light Paper</option>
          </select>

          <button
            type="button"
            onClick={handleUndo}
            disabled={strokes.length === 0}
            className="px-2.5 py-1.5 text-xs bg-[#0B0F17] hover:bg-slate-800 disabled:opacity-40 border border-slate-800 text-slate-200 rounded-md inline-flex items-center gap-1"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Undo
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            className="px-2.5 py-1.5 text-xs bg-[#0B0F17] hover:bg-slate-800 disabled:opacity-40 border border-slate-800 text-slate-200 rounded-md inline-flex items-center gap-1"
          >
            <Redo2 className="w-3.5 h-3.5" />
            Redo
          </button>
          <button
            type="button"
            onClick={handleRecognizeLast}
            disabled={strokes.length === 0}
            className="px-3 py-1.5 text-xs bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 border border-sky-500/40 text-sky-300 rounded-md inline-flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Recognize Shape
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="px-2.5 py-1.5 text-xs bg-[#0B0F17] hover:bg-rose-950/60 border border-slate-800 text-slate-300 hover:text-rose-200 rounded-md inline-flex items-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="px-3 py-1.5 text-xs font-medium bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-md inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Save PNG
          </button>
        </div>
      </div>

      {/* Recognition Banner + Canvas */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-800 bg-[#0F1522] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <span className="text-slate-400">
              Pointing draws · Open Palm hovers · Peace Sign recognizes · Closed Fist clears · Shortcuts: Ctrl+Z / Ctrl+Y / Space
            </span>
          </div>

          <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={autoSnapClean}
              onChange={(e) => setAutoSnapClean(e.target.checked)}
              className="accent-sky-500 rounded"
            />
            Auto-snap clean geometry
          </label>
        </div>

        {recognized && (
          <div className="px-4 py-2.5 bg-sky-500/10 border-b border-sky-500/30 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3">
              <span className="font-mono font-semibold text-sky-300 uppercase tracking-wide">
                SHAPE DETECTED: {recognized.shape}
              </span>
              <span className="text-slate-400 font-mono tabular-nums">
                Match {Math.round(recognized.confidence * 100)}% · Vertices {recognized.vertexCount} · Circularity {recognized.circularity.toFixed(2)}
              </span>
            </div>
            {recognized.cleanPoints && (
              <button
                type="button"
                onClick={handleSnapLastToClean}
                className="px-3 py-1 text-xs font-medium bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-md transition-colors"
              >
                Replace with Clean {recognized.shape}
              </button>
            )}
          </div>
        )}

        <div className="p-3 bg-[#070A10]">
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={onPointerUp}
            className="w-full aspect-[8/5] rounded-lg border border-slate-800/80 cursor-crosshair touch-none"
          />
        </div>

        <div className="px-4 py-2.5 border-t border-slate-800 bg-[#0F1522] text-[11px] text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-medium text-slate-300">Supported Auto-Recognized Shapes:</span>
          <span>{RECOGNIZABLE_SHAPES.join(' · ')}</span>
        </div>
      </div>
    </div>
  );
};
