import React, { useMemo, useState } from 'react';
import { Bell, Download, Plus, Search, Trash2 } from 'lucide-react';
import { CustomObjectProfile } from '../cv/customObjectDetector';
import {
  ADDED_20_CLASSES,
  ALL_COCO_CLASSES,
  CORE_16_CLASSES,
  countObjectsByClass,
  getObjectCategory,
  ObjectCategoryGroup,
  SUGGESTED_COCO_CLASSES,
} from '../cv/objectTracker';
import {
  ModelConfigState,
  ObjectDetectionLogEntry,
  ObjectInteraction,
  TrackedObject,
} from '../types/vision';

interface ObjectDetectionPanelProps {
  objects: TrackedObject[];
  objectInteractions: ObjectInteraction[];
  objectLog: ObjectDetectionLogEntry[];
  onClearObjectLog: () => void;
  config: ModelConfigState;
  onChangeConfig: (patch: Partial<ModelConfigState>) => void;
  modelStatus: string;
  cameraActive: boolean;
  customObjects: CustomObjectProfile[];
  onEnrollCustomObject: (label: string) => Promise<{ ok: boolean; error?: string }>;
  onDeleteCustomObject: (id: string) => void;
  onClearCustomObjects: () => void;
}

const CATEGORY_TABS: ReadonlyArray<'All' | ObjectCategoryGroup> = [
  'All',
  'Everyday & Carry',
  'Electronics',
  'Kitchen & Dining',
  'Furniture & Home',
  'Vehicles & Street',
  'People & Animals',
];

const SPATIAL_ZONES = [
  'Top-Left', 'Top-Center', 'Top-Right',
  'Mid-Left', 'Mid-Center', 'Mid-Right',
  'Bottom-Left', 'Bottom-Center', 'Bottom-Right',
] as const;

export const ObjectDetectionPanel: React.FC<ObjectDetectionPanelProps> = ({
  objects,
  objectInteractions,
  objectLog,
  onClearObjectLog,
  config,
  onChangeConfig,
  modelStatus,
  cameraActive,
  customObjects,
  onEnrollCustomObject,
  onDeleteCustomObject,
  onClearCustomObjects,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | ObjectCategoryGroup>('All');
  const [showFull80Catalog, setShowFull80Catalog] = useState(false);
  const [watchlistTarget, setWatchlistTarget] = useState<string>('');
  const [customLabel, setCustomLabel] = useState('earbuds');
  const [trainStatus, setTrainStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [trainingBusy, setTrainingBusy] = useState(false);

  const counts = countObjectsByClass(objects);
  const countEntries = Object.entries(counts).sort((a, b) => b[1] - a[1]);

  const catalogClasses = showFull80Catalog ? ALL_COCO_CLASSES : SUGGESTED_COCO_CLASSES;
  const addedSet = useMemo(() => new Set<string>(ADDED_20_CLASSES), []);

  const watchlistMatches = useMemo(() => {
    if (!watchlistTarget) return [];
    return objects.filter((o) => o.className === watchlistTarget);
  }, [objects, watchlistTarget]);

  const zoneCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const o of objects) {
      map[o.zone] = (map[o.zone] || 0) + 1;
    }
    return map;
  }, [objects]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalogClasses.filter((cls) => {
      if (selectedCategory !== 'All' && getObjectCategory(cls) !== selectedCategory) {
        return false;
      }
      if (q && !cls.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [catalogClasses, searchQuery, selectedCategory]);

  const toggleClass = (cls: string) => {
    const exists = config.selectedObjectClasses.includes(cls);
    const next = exists
      ? config.selectedObjectClasses.filter((c) => c !== cls)
      : [...config.selectedObjectClasses, cls];
    onChangeConfig({ selectedObjectClasses: next });
  };

  const handleTeachObject = async (labelToTeach: string) => {
    setTrainingBusy(true);
    const res = await onEnrollCustomObject(labelToTeach);
    setTrainingBusy(false);
    if (res.ok) {
      const normalized = labelToTeach.trim().toLowerCase();
      if (
        config.selectedObjectClasses.length > 0 &&
        !config.selectedObjectClasses.includes(normalized)
      ) {
        onChangeConfig({
          selectedObjectClasses: [...config.selectedObjectClasses, normalized],
        });
      }
      setTrainStatus({
        type: 'success',
        text: `Captured "${normalized}" sample from focus/hand region.`,
      });
    } else {
      setTrainStatus({
        type: 'error',
        text: res.error || 'Could not capture object sample.',
      });
    }
  };

  const handleExportCsv = () => {
    const header = 'trackId,className,category,confidencePct,dwellSec,areaPct,zone\n';
    const rows = objects
      .map(
        (o) =>
          `${o.trackId},"${o.className}","${o.category}",${Math.round(o.score * 100)},${(
            o.dwellMs / 1000
          ).toFixed(1)},${o.areaPct.toFixed(1)},${o.zone}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `visionx-objects-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      activeObjects: objects,
      recentEvents: objectLog,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `visionx-objects-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Watchlist Alert Banner */}
      {watchlistTarget && watchlistMatches.length > 0 && (
        <div className="bg-amber-500/15 border border-amber-500/40 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Watchlist Alert: <strong className="capitalize">{watchlistTarget}</strong> detected in frame ({watchlistMatches.length} active).
            </span>
          </div>
          <span className="font-mono tabular-nums">
            Max conf {Math.round(Math.max(...watchlistMatches.map((m) => m.score)) * 100)}%
          </span>
        </div>
      )}

      {/* Custom Few-Shot Object Trainer (for Earbuds, Book, Glasses, Keys, etc.) */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Hybrid Focus Scanner & Custom Object Trainer (Earbuds / Book / Personal Items)
            </h3>
            <p className="text-xs text-slate-400">
              COCO-SSD + MobileNet v2 automatically scans held/center items for Book & Earbuds. Hold your earbuds or book in front of the camera and click capture below to train an exact personal match.
            </p>
          </div>
          {customObjects.length > 0 && (
            <button
              type="button"
              onClick={onClearCustomObjects}
              className="text-xs text-rose-400 hover:text-rose-300"
            >
              Clear Samples ({customObjects.length})
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={customLabel}
            onChange={(e) => setCustomLabel(e.target.value)}
            placeholder="Object name (e.g., earbuds, book)"
            className="px-3 py-2 text-xs bg-[#0B0F17] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500 w-52"
          />
          <button
            type="button"
            disabled={!cameraActive || trainingBusy}
            onClick={() => void handleTeachObject(customLabel)}
            className="px-3.5 py-2 text-xs font-semibold bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            {trainingBusy ? 'Capturing...' : 'Capture Held Object'}
          </button>

          <button
            type="button"
            disabled={!cameraActive || trainingBusy}
            onClick={() => {
              setCustomLabel('earbuds');
              void handleTeachObject('earbuds');
            }}
            className="px-3 py-2 text-xs font-medium bg-[#0B0F17] hover:bg-slate-800 disabled:opacity-40 border border-slate-700 text-slate-200 rounded-lg whitespace-nowrap"
          >
            1-Click Teach Earbuds
          </button>

          <button
            type="button"
            disabled={!cameraActive || trainingBusy}
            onClick={() => {
              setCustomLabel('book');
              void handleTeachObject('book');
            }}
            className="px-3 py-2 text-xs font-medium bg-[#0B0F17] hover:bg-slate-800 disabled:opacity-40 border border-slate-700 text-slate-200 rounded-lg whitespace-nowrap"
          >
            1-Click Teach Book
          </button>
        </div>

        {trainStatus && (
          <p
            className={`text-xs ${
              trainStatus.type === 'success' ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {trainStatus.text}
          </p>
        )}

        {customObjects.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {customObjects.map((item) => (
              <div
                key={item.id}
                className="px-2.5 py-1 bg-[#0B0F17] border border-slate-800 rounded-md text-xs text-slate-200 flex items-center gap-2"
              >
                <span className="capitalize">{item.label}</span>
                <button
                  type="button"
                  onClick={() => onDeleteCustomObject(item.id)}
                  className="text-slate-500 hover:text-rose-400"
                  aria-label={`Remove ${item.label}`}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Tracked Objects Table */}
        <div className="lg:col-span-2 bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Real-Time Named Object Detection & Tracker
              </h3>
              <p className="text-xs text-slate-400">
                COCO-SSD ({config.objectModelBase}) + MobileNet Hybrid · Status: {modelStatus}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-2.5 py-1 text-xs bg-[#0B0F17] hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-md inline-flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                CSV
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="px-2.5 py-1 text-xs bg-[#0B0F17] hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-md inline-flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                JSON
              </button>
              <span className="text-sm font-mono tabular-nums text-sky-400 ml-1">
                {objects.length} active
              </span>
            </div>
          </div>

          {objects.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-lg">
              No tracked objects match current class and confidence filters. Lower the threshold slider if holding small items like earbuds.
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-800 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0B0F17] text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">ID</th>
                    <th className="py-2.5 px-3 font-medium">Object Name</th>
                    <th className="py-2.5 px-3 font-medium">Category</th>
                    <th className="py-2.5 px-3 font-medium text-right">Confidence</th>
                    <th className="py-2.5 px-3 font-medium text-right">Dwell</th>
                    <th className="py-2.5 px-3 font-medium text-right">Area</th>
                    <th className="py-2.5 px-3 font-medium text-right">Zone</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {objects.map((obj) => (
                    <tr
                      key={obj.trackId}
                      className={
                        watchlistTarget === obj.className
                          ? 'bg-amber-500/10'
                          : 'hover:bg-slate-900/60'
                      }
                    >
                      <td className="py-2.5 px-3 font-mono tabular-nums text-sky-400">
                        #{obj.trackId}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-100 capitalize">
                        {obj.className}
                      </td>
                      <td className="py-2.5 px-3 text-slate-400 whitespace-nowrap">
                        {obj.category}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-200">
                        {Math.round(obj.score * 100)}%
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-400">
                        {(obj.dwellMs / 1000).toFixed(1)}s
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-400">
                        {obj.areaPct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 font-mono text-right text-slate-300 whitespace-nowrap">
                        {obj.zone}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 3x3 Spatial Zone Density + Watchlist Selector */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-300">
                3×3 Spatial Zone Occupancy
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {SPATIAL_ZONES.map((z) => {
                  const count = zoneCounts[z] ?? 0;
                  return (
                    <div
                      key={z}
                      className={`p-2 rounded border text-center ${
                        count > 0
                          ? 'bg-sky-500/15 border-sky-500/40 text-sky-200'
                          : 'bg-[#0B0F17] border-slate-800 text-slate-500'
                      }`}
                    >
                      <span className="block text-[10px] truncate">{z}</span>
                      <span className="font-mono tabular-nums text-xs font-semibold">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-300">
                  Target Object Watchlist Alert
                </p>
                {watchlistTarget && (
                  <button
                    type="button"
                    onClick={() => setWatchlistTarget('')}
                    className="text-[11px] text-slate-400 hover:text-slate-200"
                  >
                    Clear
                  </button>
                )}
              </div>
              <select
                value={watchlistTarget}
                onChange={(e) => setWatchlistTarget(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#0B0F17] border border-slate-800 rounded-lg text-slate-200 capitalize"
              >
                <option value="">None (No active alert)</option>
                {ALL_COCO_CLASSES.map((cls) => (
                  <option key={cls} value={cls}>
                    Alert when "{cls}" appears
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-500">
                Highlights matching detections in the table and displays an immediate frame alert banner.
              </p>

              <div className="pt-2 border-t border-slate-800 space-y-1.5">
                <p className="text-xs font-medium text-slate-300">
                  Spatial Interaction Inference ({objectInteractions.length})
                </p>
                {objectInteractions.length === 0 ? (
                  <p className="text-[11px] text-slate-500">
                    Detect 2+ nearby items (e.g., person + book/phone) to infer proximity relations.
                  </p>
                ) : (
                  <div className="space-y-1">
                    {objectInteractions.slice(0, 3).map((rel) => (
                      <div
                        key={rel.id}
                        className="px-2.5 py-1.5 bg-[#0B0F17] border border-slate-800 rounded text-[11px] flex items-center justify-between gap-2"
                      >
                        <span className="capitalize text-slate-200 truncate">
                          {rel.subjectLabel} ↔ {rel.objectLabel}
                        </span>
                        <span className="font-mono tabular-nums text-sky-400 shrink-0">
                          {rel.relation}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Category Counts, Presets & Detection History Log */}
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-5">
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-100">
              Live Counts by Object Name
            </h3>
            {countEntries.length === 0 ? (
              <p className="text-xs text-slate-500">No objects counted yet.</p>
            ) : (
              <div className="divide-y divide-slate-800/80 max-h-40 overflow-y-auto pr-1">
                {countEntries.map(([cls, count]) => (
                  <div
                    key={cls}
                    className="py-1.5 flex items-center justify-between text-xs"
                  >
                    <span className="capitalize text-slate-200 font-medium">
                      {cls}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-sky-400">
                      {count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-800 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Confidence Threshold</span>
              <span className="font-mono tabular-nums text-sky-400">
                {Math.round(config.objectConfidenceThreshold * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={0.9}
              step={0.05}
              value={config.objectConfidenceThreshold}
              onChange={(e) =>
                onChangeConfig({
                  objectConfidenceThreshold: parseFloat(e.target.value),
                })
              }
              className="w-full accent-sky-500"
            />
          </div>

          <div className="pt-3 border-t border-slate-800 space-y-2 text-xs">
            <p className="font-medium text-slate-300">Quick Detection Presets</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  onChangeConfig({
                    selectedObjectClasses: [...CORE_16_CLASSES],
                  })
                }
                className="px-2.5 py-1.5 text-xs bg-[#0B0F17] hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-md"
              >
                Core 16 Classes
              </button>
              <button
                type="button"
                onClick={() =>
                  onChangeConfig({
                    selectedObjectClasses: [...SUGGESTED_COCO_CLASSES],
                  })
                }
                className="px-2.5 py-1.5 text-xs bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 rounded-md"
              >
                Core + 24 New (40)
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowFull80Catalog(true);
                  onChangeConfig({
                    selectedObjectClasses: [...ALL_COCO_CLASSES],
                  });
                }}
                className="px-2.5 py-1.5 text-xs bg-[#0B0F17] hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-md"
              >
                Enable All Classes
              </button>
              <button
                type="button"
                onClick={() => onChangeConfig({ selectedObjectClasses: [] })}
                className="px-2.5 py-1.5 text-xs bg-[#0B0F17] hover:bg-slate-800 border border-slate-800 text-slate-400 rounded-md"
              >
                Unfiltered Mode
              </button>
            </div>
          </div>

          {/* Detection Event Log */}
          <div className="pt-3 border-t border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300">
                Detection Event Log ({objectLog.length})
              </span>
              {objectLog.length > 0 && (
                <button
                  type="button"
                  onClick={onClearObjectLog}
                  className="text-[11px] text-slate-400 hover:text-slate-200"
                >
                  Clear
                </button>
              )}
            </div>
            {objectLog.length === 0 ? (
              <p className="text-[11px] text-slate-500">
                Newly tracked objects log here automatically.
              </p>
            ) : (
              <div className="divide-y divide-slate-800/80 max-h-40 overflow-y-auto pr-1 text-[11px]">
                {objectLog.map((ev) => (
                  <div key={ev.id} className="py-1.5 flex items-center justify-between gap-2">
                    <span className="text-slate-200 capitalize truncate">
                      #{ev.trackId} {ev.className} ({ev.confidence}%)
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 shrink-0">
                      {new Date(ev.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Expandable Named Object Detection Catalog */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Detectable Object Classes ({catalogClasses.length} Named Classes)
            </h3>
            <p className="text-xs text-slate-400">
              Includes earbuds, book, glasses, watch, pen, backpack, electronics, dining & home items.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter object name..."
                className="pl-8 pr-3 py-1.5 text-xs bg-[#0B0F17] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500 w-44"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowFull80Catalog((v) => !v)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                showFull80Catalog
                  ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                  : 'bg-[#0B0F17] border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              {showFull80Catalog ? 'Showing Full Catalog' : 'Show Full 84 Catalog'}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {CATEGORY_TABS.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === cat
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'bg-[#0B0F17] text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
          {filteredCatalog.map((cls) => {
            const active =
              config.selectedObjectClasses.length === 0 ||
              config.selectedObjectClasses.includes(cls);
            const isAdded = addedSet.has(cls);
            const liveCount = counts[cls] ?? 0;

            return (
              <button
                key={cls}
                type="button"
                onClick={() => toggleClass(cls)}
                className={`px-3 py-2 text-left rounded-lg border transition-colors flex flex-col gap-0.5 ${
                  active
                    ? 'bg-sky-500/10 border-sky-500/40 text-slate-100'
                    : 'bg-[#0B0F17] border-slate-800 text-slate-500 hover:text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-medium capitalize truncate">
                    {cls}
                  </span>
                  {liveCount > 0 && (
                    <span className="text-[11px] font-mono tabular-nums text-emerald-400 font-semibold">
                      {liveCount}
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-slate-500 truncate">
                  {getObjectCategory(cls)}
                  {isAdded ? ' · New' : ''}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
