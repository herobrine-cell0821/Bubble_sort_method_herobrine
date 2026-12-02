import React, { useEffect, useState } from 'react';
import { Shuffle, Check } from 'lucide-react';
import {
  BUBBLE_SORT_PSEUDOCODE,
  BubbleSortTimeline,
  RenderFrameState,
} from '../lib/bubbleSortTimeline';
import { RenderOptions, VisualStyle } from '../lib/canvasRenderer';

export type PresetKey = 'classic' | 'reverse' | 'nearly' | 'random';

interface ControlDeckProps {
  arrayValues: number[];
  timeline: BubbleSortTimeline;
  frame: RenderFrameState;
  earlyExit: boolean;
  renderOptions: RenderOptions;
  activePreset: PresetKey;
  onSelectPreset: (preset: PresetKey) => void;
  onResizeArray: (count: number) => void;
  onApplyCustomArray: (values: number[]) => void;
  onToggleEarlyExit: (enabled: boolean) => void;
  onChangeRenderOptions: (next: RenderOptions) => void;
}

export const ControlDeck: React.FC<ControlDeckProps> = ({
  arrayValues,
  timeline,
  frame,
  earlyExit,
  renderOptions,
  activePreset,
  onSelectPreset,
  onResizeArray,
  onApplyCustomArray,
  onToggleEarlyExit,
  onChangeRenderOptions,
}) => {
  const [customInput, setCustomInput] = useState(arrayValues.join(', '));
  const [inputError, setInputError] = useState<string | null>(null);

  useEffect(() => {
    setCustomInput(arrayValues.join(', '));
    setInputError(null);
  }, [arrayValues]);

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const parts = customInput
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const parsed = parts.map(Number);
    if (parsed.some((n) => !Number.isFinite(n) || !Number.isInteger(n))) {
      setInputError('Enter whole numbers separated by commas (e.g. 64, 34, 25, 12).');
      return;
    }
    if (parsed.length < 3 || parsed.length > 14) {
      setInputError('Provide between 3 and 14 integers for clear video framing.');
      return;
    }
    if (parsed.some((n) => n < 1 || n > 999)) {
      setInputError('Keep values between 1 and 999.');
      return;
    }
    setInputError(null);
    onApplyCustomArray(parsed);
  };

  const { segment } = frame;

  return (
    <aside className="flex flex-col gap-5">
      {/* Live Narration & Synchronized Pseudocode */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Live Step Narration
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            Step {segment.index + 1} / {timeline.segments.length}
          </span>
        </div>

        <p className="text-sm text-slate-700 leading-relaxed min-h-[3rem]">
          {segment.narration}
        </p>

        {/* Telemetry Metrics (Tabular Numerals, Hairline Dividers) */}
        <div className="grid grid-cols-3 border-y border-slate-200 py-3 gap-2">
          <div className="flex flex-col">
            <span className="text-xs text-slate-500">Comparisons</span>
            <span className="font-mono text-lg font-semibold tabular-nums text-slate-900">
              {segment.comparisonsCount}
            </span>
          </div>
          <div className="flex flex-col border-l border-slate-200 pl-3">
            <span className="text-xs text-slate-500">Swaps</span>
            <span className="font-mono text-lg font-semibold tabular-nums text-slate-900">
              {segment.swapsCount}
            </span>
          </div>
          <div className="flex flex-col border-l border-slate-200 pl-3">
            <span className="text-xs text-slate-500">Pass</span>
            <span className="font-mono text-lg font-semibold tabular-nums text-slate-900">
              {segment.passNumber}/{segment.totalPasses}
            </span>
          </div>
        </div>

        {/* Synchronized Pseudocode */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-slate-500">
            Algorithm Execution Trace
          </span>
          <pre className="bg-slate-950 text-slate-300 rounded-lg p-3 text-xs leading-6 overflow-x-auto font-mono">
            {BUBBLE_SORT_PSEUDOCODE.map((line) => {
              const isDisabledLine = line.requiresEarlyExit && !earlyExit;
              const isActive = segment.activeCodeLine === line.lineNumber && !isDisabledLine;
              return (
                <div
                  key={line.lineNumber}
                  className={`px-2 rounded transition-colors ${
                    isActive
                      ? 'bg-sky-500/20 text-sky-300 font-semibold'
                      : isDisabledLine
                        ? 'text-slate-600 line-through'
                        : 'text-slate-300'
                  }`}
                >
                  <span className="inline-block w-5 text-slate-500 select-none tabular-nums">
                    {line.lineNumber + 1}
                  </span>
                  {line.text}
                </div>
              );
            })}
          </pre>
        </div>
      </section>

      {/* Video & Array Configuration */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col gap-5">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Customize Animation
        </h2>

        {/* Preset Datasets */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-slate-600">Dataset Preset</span>
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-lg">
            {(
              [
                { id: 'classic', label: 'Classic Demo' },
                { id: 'reverse', label: 'Worst Case' },
                { id: 'nearly', label: 'Nearly Sorted' },
                { id: 'random', label: 'Randomize' },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset.id)}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  activePreset === preset.id && preset.id !== 'random'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
              >
                {preset.id === 'random' && <Shuffle className="w-3 h-3" />}
                <span>{preset.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Array Size Slider */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="array-size-slider" className="font-medium text-slate-600">
              Array Elements
            </label>
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {arrayValues.length} items
            </span>
          </div>
          <input
            id="array-size-slider"
            type="range"
            min={4}
            max={14}
            step={1}
            value={arrayValues.length}
            onChange={(e) => onResizeArray(Number(e.target.value))}
            className="w-full accent-sky-600 cursor-pointer"
          />
          <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-400">
            <span>4</span>
            <span>9</span>
            <span>14</span>
          </div>
        </div>

        {/* Custom Numbers Input */}
        <form onSubmit={handleApplyCustom} className="flex flex-col gap-2">
          <label htmlFor="custom-array-input" className="text-xs font-medium text-slate-600">
            Custom Values (3–14 integers)
          </label>
          <div className="flex gap-2">
            <input
              id="custom-array-input"
              type="text"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder="64, 34, 25, 12, 22, 11, 90"
              className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Apply</span>
            </button>
          </div>
          {inputError && <p className="text-xs text-red-600">{inputError}</p>}
        </form>

        {/* Visual Style Selector */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-slate-600">Animation Style</span>
          <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-lg">
            {(
              [
                { id: 'bars', label: 'Height Bars' },
                { id: 'bubbles', label: 'Bubble Nodes' },
              ] as { id: VisualStyle; label: string }[]
            ).map((style) => (
              <button
                key={style.id}
                type="button"
                onClick={() =>
                  onChangeRenderOptions({ ...renderOptions, visualStyle: style.id })
                }
                className={`px-3 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  renderOptions.visualStyle === style.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {style.label}
              </button>
            ))}
          </div>
        </div>

        {/* Options Toggles */}
        <div className="flex flex-col gap-3 pt-2 border-t border-slate-100">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-xs text-slate-700 font-medium">
              Early-exit optimization (stop if 0 swaps)
            </span>
            <input
              type="checkbox"
              checked={earlyExit}
              onChange={(e) => onToggleEarlyExit(e.target.checked)}
              className="w-4 h-4 accent-sky-600 rounded cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-xs text-slate-700 font-medium">
              Burn-in step narration subtitles
            </span>
            <input
              type="checkbox"
              checked={renderOptions.showSubtitles}
              onChange={(e) =>
                onChangeRenderOptions({
                  ...renderOptions,
                  showSubtitles: e.target.checked,
                })
              }
              className="w-4 h-4 accent-sky-600 rounded cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-xs text-slate-700 font-medium">
              Picture-in-picture pseudocode overlay
            </span>
            <input
              type="checkbox"
              checked={renderOptions.showCodeOverlay}
              onChange={(e) =>
                onChangeRenderOptions({
                  ...renderOptions,
                  showCodeOverlay: e.target.checked,
                })
              }
              className="w-4 h-4 accent-sky-600 rounded cursor-pointer"
            />
          </label>
        </div>
      </section>
    </aside>
  );
};
