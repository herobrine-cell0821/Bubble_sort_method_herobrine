import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Download,
  Film,
  X,
} from 'lucide-react';
import {
  BubbleSortTimeline,
  RenderFrameState,
  sampleFrameAtTime,
} from '../lib/bubbleSortTimeline';
import { renderAnimationFrame, RenderOptions } from '../lib/canvasRenderer';
import { ExportResult } from '../lib/videoExporter';

interface VideoStageProps {
  timeline: BubbleSortTimeline;
  currentTimeMs: number;
  isPlaying: boolean;
  playbackRate: number;
  soundEnabled: boolean;
  renderOptions: RenderOptions;
  isExporting: boolean;
  exportProgress: number;
  exportError: string | null;
  exportedVideo: ExportResult | null;
  onTogglePlay: () => void;
  onSeek: (timeMs: number) => void;
  onRestart: () => void;
  onStepPrev: () => void;
  onStepNext: () => void;
  onChangeRate: (rate: number) => void;
  onToggleSound: () => void;
  onStartExport: () => void;
  onCancelExport: () => void;
  onDismissExported: () => void;
}

const SPEED_OPTIONS = [0.5, 1, 1.5, 2];

function formatTimecode(ms: number): string {
  const totalSec = Math.max(0, ms) / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const minStr = String(mins).padStart(2, '0');
  const secStr = secs.toFixed(1).padStart(4, '0');
  return `${minStr}:${secStr}`;
}

export const VideoStage: React.FC<VideoStageProps> = ({
  timeline,
  currentTimeMs,
  isPlaying,
  playbackRate,
  soundEnabled,
  renderOptions,
  isExporting,
  exportProgress,
  exportError,
  exportedVideo,
  onTogglePlay,
  onSeek,
  onRestart,
  onStepPrev,
  onStepNext,
  onChangeRate,
  onToggleSound,
  onStartExport,
  onCancelExport,
  onDismissExported,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const scrubberRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isDraggingScrubber, setIsDraggingScrubber] = useState(false);
  const [showExportedPreview, setShowExportedPreview] = useState(false);

  const frame: RenderFrameState = sampleFrameAtTime(timeline, currentTimeMs);

  // Draw current frame onto the 1280x720 HD canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderAnimationFrame(ctx, 1280, 720, frame, timeline, renderOptions);
  }, [frame, timeline, renderOptions]);

  // Listen to fullscreen changes
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const toggleFullscreen = async () => {
    const el = stageContainerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial inside restricted iframes
    }
  };

  const seekFromClientX = (clientX: number) => {
    const bar = scrubberRef.current;
    if (!bar) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    onSeek(ratio * timeline.totalDurationMs);
  };

  useEffect(() => {
    if (!isDraggingScrubber) return;
    const onMove = (e: PointerEvent) => seekFromClientX(e.clientX);
    const onUp = () => setIsDraggingScrubber(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  });

  const progressPct =
    timeline.totalDurationMs > 0
      ? Math.min(100, Math.max(0, (currentTimeMs / timeline.totalDurationMs) * 100))
      : 0;

  return (
    <div className="flex flex-col gap-4">
      {/* Main 16:9 Cinema Stage Wrapper */}
      <div
        ref={stageContainerRef}
        className="bg-slate-950 rounded-xl border border-slate-800 overflow-hidden shadow-sm flex flex-col"
      >
        {/* Canvas Viewport */}
        <div className="relative w-full aspect-video bg-slate-900 select-none">
          <canvas
            ref={canvasRef}
            width={1280}
            height={720}
            onClick={onTogglePlay}
            className="w-full h-full block cursor-pointer"
            aria-label="Bubble Sort animated video player canvas"
          />

          {/* Subtle center Play affordance when paused at very start */}
          {!isPlaying && currentTimeMs === 0 && !isExporting && (
            <button
              type="button"
              onClick={onTogglePlay}
              className="absolute inset-0 flex items-center justify-center bg-slate-950/25 hover:bg-slate-950/35 transition-colors group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              aria-label="Play Bubble Sort animation video"
            >
              <span className="flex items-center gap-3 px-6 py-3.5 rounded-lg bg-sky-600 group-hover:bg-sky-500 text-white font-medium text-sm shadow-lg transition-transform duration-150 group-hover:scale-[1.03]">
                <Play className="w-4 h-4 fill-current" />
                <span className="whitespace-nowrap">Play Animated Video</span>
              </span>
            </button>
          )}

          {/* Export Rendering Progress Overlay */}
          {isExporting && (
            <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center">
              <div className="w-full max-w-sm flex flex-col gap-4">
                <div className="flex items-center justify-center gap-2 text-sky-400">
                  <Film className="w-5 h-5" />
                  <span className="font-display text-lg font-semibold text-white">
                    Rendering WebM Video
                  </span>
                </div>
                <p className="text-sm text-slate-300">
                  Capturing 1280 × 720 animation frames at 60 fps. Please keep this tab active.
                </p>
                <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-sky-500 transition-[width] duration-150"
                    style={{ width: `${exportProgress}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-400">
                  <span>Encoding frames...</span>
                  <span>{exportProgress}%</span>
                </div>
                <button
                  type="button"
                  onClick={onCancelExport}
                  className="mt-1 self-center px-4 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700 transition-colors whitespace-nowrap"
                >
                  Cancel Export
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Transport & Timeline Scrubber Bar */}
        <div className="bg-slate-900 border-t border-slate-800 px-4 py-3 flex flex-col gap-3">
          {/* Chapter Markers & Scrubber Track */}
          <div className="flex flex-col gap-1.5">
            <div
              ref={scrubberRef}
              role="slider"
              tabIndex={0}
              aria-label="Video timeline scrubber"
              aria-valuemin={0}
              aria-valuemax={Math.round(timeline.totalDurationMs)}
              aria-valuenow={Math.round(currentTimeMs)}
              onPointerDown={(e) => {
                setIsDraggingScrubber(true);
                seekFromClientX(e.clientX);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  onStepNext();
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  onStepPrev();
                }
              }}
              className="relative h-5 flex items-center cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
            >
              <div className="w-full h-1.5 bg-slate-700 rounded-full relative overflow-visible">
                {/* Chapter tick marks */}
                {timeline.chapters.map((chap, idx) => {
                  const leftPct =
                    timeline.totalDurationMs > 0
                      ? (chap.timeMs / timeline.totalDurationMs) * 100
                      : 0;
                  return (
                    <span
                      key={`${chap.label}-${idx}`}
                      title={chap.label}
                      className="absolute top-1/2 -translate-y-1/2 w-0.5 h-3 bg-slate-500 pointer-events-none"
                      style={{ left: `${leftPct}%` }}
                    />
                  );
                })}
                {/* Filled Progress */}
                <div
                  className="h-full bg-sky-500 rounded-full"
                  style={{ width: `${progressPct}%` }}
                />
                {/* Playhead Thumb */}
                <div
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-sky-500 shadow transition-transform group-hover:scale-110"
                  style={{ left: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Quick Chapter Jump Links */}
            <div className="flex items-center justify-between gap-2 overflow-x-auto pb-0.5">
              <div className="flex items-center gap-3 text-xs text-slate-400">
                {timeline.chapters.map((chap, idx) => {
                  const isActive =
                    frame.segment.passNumber === chap.passNumber &&
                    ((chap.label === 'Intro' && frame.segment.type === 'intro') ||
                      (chap.label === 'Sorted' && frame.segment.type === 'outro') ||
                      (chap.passNumber > 0 &&
                        frame.segment.type !== 'intro' &&
                        frame.segment.type !== 'outro'));
                  return (
                    <button
                      key={`${chap.label}-${idx}`}
                      type="button"
                      onClick={() => onSeek(chap.timeMs)}
                      className={`whitespace-nowrap shrink-0 transition-colors hover:text-white focus-visible:outline-none focus-visible:underline ${
                        isActive ? 'text-sky-400 font-medium' : 'text-slate-400'
                      }`}
                    >
                      {chap.label}
                    </button>
                  );
                })}
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-300 whitespace-nowrap shrink-0">
                {formatTimecode(currentTimeMs)} / {formatTimecode(timeline.totalDurationMs)}
              </div>
            </div>
          </div>

          {/* Primary Transport Controls Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-800/80">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onTogglePlay}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-current" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Play</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onStepPrev}
                title="Previous step"
                aria-label="Step backward"
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <SkipBack className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onStepNext}
                title="Next step"
                aria-label="Step forward"
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <SkipForward className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onRestart}
                title="Restart video"
                aria-label="Restart animation"
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {/* Speed Segmented Buttons */}
              <div
                className="flex items-center bg-slate-800 rounded-lg p-0.5"
                role="group"
                aria-label="Playback speed"
              >
                {SPEED_OPTIONS.map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => onChangeRate(rate)}
                    className={`px-2.5 py-1 rounded-md text-xs font-mono tabular-nums transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                      playbackRate === rate
                        ? 'bg-slate-700 text-white font-medium'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={onToggleSound}
                title={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
                aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
                className={`p-2 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  soundEnabled
                    ? 'text-sky-400 bg-slate-800 hover:bg-slate-700'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Export Status / Ready-to-Download Video Result */}
      {exportError && (
        <div
          role="alert"
          className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm flex items-center justify-between gap-4"
        >
          <span>{exportError}</span>
          <button
            type="button"
            onClick={onStartExport}
            className="px-3 py-1.5 rounded-md bg-red-700 text-white text-xs font-medium hover:bg-red-800 whitespace-nowrap shrink-0"
          >
            Retry Export
          </button>
        </div>
      )}

      {exportedVideo && (
        <div className="p-4 rounded-xl bg-white border border-slate-200 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Video Ready to Download
              </h3>
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                WebM 1280×720 · 60 fps · {exportedVideo.durationSec.toFixed(1)}s ·{' '}
                {(exportedVideo.blob.size / (1024 * 1024)).toFixed(2)} MB
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowExportedPreview((v) => !v)}
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                {showExportedPreview ? 'Hide Video File' : 'Preview File'}
              </button>
              <a
                href={exportedVideo.url}
                download={exportedVideo.filename}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download .webm</span>
              </a>
              <button
                type="button"
                onClick={onDismissExported}
                aria-label="Dismiss exported video notification"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {showExportedPreview && (
            <video
              controls
              src={exportedVideo.url}
              className="w-full aspect-video rounded-lg bg-slate-950 border border-slate-200"
            />
          )}
        </div>
      )}
    </div>
  );
};
