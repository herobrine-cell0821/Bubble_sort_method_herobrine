import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import {
  buildBubbleSortTimeline,
  sampleFrameAtTime,
} from './lib/bubbleSortTimeline';
import { RenderOptions } from './lib/canvasRenderer';
import { soundEngine } from './lib/soundEngine';
import {
  exportBubbleSortVideo,
  ExportResult,
  isVideoExportSupported,
} from './lib/videoExporter';
import { VideoStage } from './components/VideoStage';
import { ControlDeck, PresetKey } from './components/ControlDeck';
import { AlgorithmGuide } from './components/AlgorithmGuide';

const CLASSIC_ARRAY = [64, 34, 25, 12, 22, 11, 90];

function generatePresetArray(preset: PresetKey, count: number): number[] {
  if (preset === 'classic' && count === 7) {
    return [...CLASSIC_ARRAY];
  }
  if (preset === 'reverse') {
    return Array.from({ length: count }, (_, i) => Math.round(92 - (i * 80) / Math.max(1, count - 1)));
  }
  if (preset === 'nearly') {
    const base = Array.from({ length: count }, (_, i) => Math.round(14 + (i * 76) / Math.max(1, count - 1)));
    if (count >= 4) {
      const tmp = base[1];
      base[1] = base[2];
      base[2] = tmp;
    }
    if (count >= 6) {
      const tmp = base[count - 2];
      base[count - 2] = base[count - 1];
      base[count - 1] = tmp;
    }
    return base;
  }
  // random or resized classic
  return Array.from({ length: count }, () => Math.floor(10 + Math.random() * 85));
}

export default function App() {
  const [arrayValues, setArrayValues] = useState<number[]>(CLASSIC_ARRAY);
  const [activePreset, setActivePreset] = useState<PresetKey>('classic');
  const [earlyExit, setEarlyExit] = useState(true);
  const [renderOptions, setRenderOptions] = useState<RenderOptions>({
    visualStyle: 'bars',
    showSubtitles: true,
    showCodeOverlay: false,
  });

  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportedVideo, setExportedVideo] = useState<ExportResult | null>(null);

  const exportAbortRef = useRef<AbortController | null>(null);
  const lastCueSegmentRef = useRef<number>(-1);

  const timeline = useMemo(
    () => buildBubbleSortTimeline(arrayValues, earlyExit),
    [arrayValues, earlyExit]
  );

  const currentFrame = useMemo(
    () => sampleFrameAtTime(timeline, currentTimeMs),
    [timeline, currentTimeMs]
  );

  // Clean up object URLs on replacement or unmount
  useEffect(() => {
    return () => {
      if (exportedVideo?.url) {
        URL.revokeObjectURL(exportedVideo.url);
      }
    };
  }, [exportedVideo]);

  // 60fps playback loop
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastPerf: number | null = null;

    const tick = (now: number) => {
      if (lastPerf === null) {
        lastPerf = now;
      }
      const deltaMs = (now - lastPerf) * playbackRate;
      lastPerf = now;

      setCurrentTimeMs((prev) => {
        const next = prev + deltaMs;
        if (next >= timeline.totalDurationMs) {
          setIsPlaying(false);
          return timeline.totalDurationMs;
        }
        return next;
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, playbackRate, timeline.totalDurationMs]);

  // Trigger audio cues on segment transitions while playing
  useEffect(() => {
    if (!isPlaying || !soundEnabled) {
      lastCueSegmentRef.current = currentFrame.segment.index;
      return;
    }
    if (currentFrame.segment.index !== lastCueSegmentRef.current) {
      lastCueSegmentRef.current = currentFrame.segment.index;
      soundEngine.playSegmentCue(currentFrame.segment, timeline.maxValue);
    }
  }, [isPlaying, soundEnabled, currentFrame.segment, timeline.maxValue]);

  const handleTogglePlay = useCallback(() => {
    soundEngine.unlock();
    setIsPlaying((prev) => {
      if (!prev && currentTimeMs >= timeline.totalDurationMs - 20) {
        setCurrentTimeMs(0);
        lastCueSegmentRef.current = -1;
      }
      return !prev;
    });
  }, [currentTimeMs, timeline.totalDurationMs]);

  // Spacebar toggles play/pause when not typing in an input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay]);

  const handleSeek = (timeMs: number) => {
    const clamped = Math.max(0, Math.min(timeline.totalDurationMs, timeMs));
    setCurrentTimeMs(clamped);
    lastCueSegmentRef.current = sampleFrameAtTime(timeline, clamped).segment.index;
  };

  const handleRestart = () => {
    soundEngine.unlock();
    setCurrentTimeMs(0);
    lastCueSegmentRef.current = -1;
    setIsPlaying(true);
  };

  const handleStepPrev = () => {
    setIsPlaying(false);
    const curIdx = currentFrame.segment.index;
    const prevIdx = Math.max(0, curIdx - 1);
    const targetTime = timeline.segments[prevIdx]?.startTime ?? 0;
    setCurrentTimeMs(targetTime);
    lastCueSegmentRef.current = prevIdx;
  };

  const handleStepNext = () => {
    setIsPlaying(false);
    const curIdx = currentFrame.segment.index;
    const nextIdx = Math.min(timeline.segments.length - 1, curIdx + 1);
    const seg = timeline.segments[nextIdx];
    if (seg) {
      setCurrentTimeMs(seg.startTime + Math.min(80, seg.duration * 0.15));
      lastCueSegmentRef.current = nextIdx;
      if (soundEnabled) {
        soundEngine.unlock();
        soundEngine.playSegmentCue(seg, timeline.maxValue);
      }
    }
  };

  const resetPlaybackForNewData = (nextValues: number[]) => {
    setIsPlaying(false);
    setCurrentTimeMs(0);
    lastCueSegmentRef.current = -1;
    setArrayValues(nextValues);
  };

  const handleSelectPreset = (preset: PresetKey) => {
    setActivePreset(preset);
    const nextCount = preset === 'classic' ? 7 : arrayValues.length;
    resetPlaybackForNewData(generatePresetArray(preset, nextCount));
  };

  const handleResizeArray = (count: number) => {
    const next = generatePresetArray(
      activePreset === 'classic' ? 'random' : activePreset,
      count
    );
    if (activePreset === 'classic') {
      setActivePreset('random');
    }
    resetPlaybackForNewData(next);
  };

  const handleApplyCustomArray = (values: number[]) => {
    setActivePreset('random');
    resetPlaybackForNewData(values);
  };

  const handleToggleEarlyExit = (enabled: boolean) => {
    setIsPlaying(false);
    setCurrentTimeMs(0);
    lastCueSegmentRef.current = -1;
    setEarlyExit(enabled);
  };

  const handleStartExport = async () => {
    if (isExporting) return;
    setExportError(null);

    if (!isVideoExportSupported()) {
      setExportError(
        'Video export requires MediaRecorder and Canvas captureStream support in a modern desktop browser.'
      );
      return;
    }

    setIsPlaying(false);
    if (soundEnabled) {
      soundEngine.unlock();
    }

    if (exportedVideo?.url) {
      URL.revokeObjectURL(exportedVideo.url);
      setExportedVideo(null);
    }

    const controller = new AbortController();
    exportAbortRef.current = controller;
    setIsExporting(true);
    setExportProgress(0);

    try {
      const result = await exportBubbleSortVideo({
        timeline,
        renderOptions,
        includeAudio: soundEnabled,
        playbackRate,
        onProgress: setExportProgress,
        signal: controller.signal,
      });
      setExportedVideo(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Video export failed.';
      if (msg !== 'Export cancelled.') {
        setExportError(msg);
      }
    } finally {
      setIsExporting(false);
      exportAbortRef.current = null;
    }
  };

  const handleCancelExport = () => {
    exportAbortRef.current?.abort();
  };

  const handleDismissExported = () => {
    if (exportedVideo?.url) {
      URL.revokeObjectURL(exportedVideo.url);
    }
    setExportedVideo(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Main Workspace */}
      <main id="video-studio" className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 flex flex-col gap-10">
        {/* Studio Title & Unboxed Video Summary Metadata */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-2 max-w-3xl">
            <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-slate-900 text-balance">
              Bubble Sort Animated Video Studio
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600 font-mono tabular-nums">
              <span>{arrayValues.length} elements</span>
              <span aria-hidden="true">·</span>
              <span>{timeline.totalPasses} passes</span>
              <span aria-hidden="true">·</span>
              <span>{timeline.totalComparisons} comparisons</span>
              <span aria-hidden="true">·</span>
              <span>{(timeline.totalDurationMs / 1000).toFixed(1)}s runtime</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleStartExport}
            disabled={isExporting}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? `Exporting ${exportProgress}%` : 'Export Video'}</span>
          </button>
        </div>

        {/* Two-Zone Educational Sandbox Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8">
            <VideoStage
              timeline={timeline}
              currentTimeMs={currentTimeMs}
              isPlaying={isPlaying}
              playbackRate={playbackRate}
              soundEnabled={soundEnabled}
              renderOptions={renderOptions}
              isExporting={isExporting}
              exportProgress={exportProgress}
              exportError={exportError}
              exportedVideo={exportedVideo}
              onTogglePlay={handleTogglePlay}
              onSeek={handleSeek}
              onRestart={handleRestart}
              onStepPrev={handleStepPrev}
              onStepNext={handleStepNext}
              onChangeRate={setPlaybackRate}
              onToggleSound={() => setSoundEnabled((s) => !s)}
              onStartExport={handleStartExport}
              onCancelExport={handleCancelExport}
              onDismissExported={handleDismissExported}
            />
          </div>

          <div className="lg:col-span-4">
            <ControlDeck
              arrayValues={arrayValues}
              timeline={timeline}
              frame={currentFrame}
              earlyExit={earlyExit}
              renderOptions={renderOptions}
              activePreset={activePreset}
              onSelectPreset={handleSelectPreset}
              onResizeArray={handleResizeArray}
              onApplyCustomArray={handleApplyCustomArray}
              onToggleEarlyExit={handleToggleEarlyExit}
              onChangeRenderOptions={setRenderOptions}
            />
          </div>
        </div>

        <AlgorithmGuide />
      </main>

      {/* Clean Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>SortMotion — Interactive Bubble Sort Video Generator</span>
          <span>Press Space to play or pause · Click Export Video to save a 60 fps WebM file</span>
        </div>
      </footer>
    </div>
  );
}
