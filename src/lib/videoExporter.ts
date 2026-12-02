import { BubbleSortTimeline, sampleFrameAtTime } from './bubbleSortTimeline';
import { renderAnimationFrame, RenderOptions } from './canvasRenderer';
import { soundEngine } from './soundEngine';

export interface ExportResult {
  blob: Blob;
  url: string;
  mimeType: string;
  filename: string;
  durationSec: number;
}

export function getSupportedVideoMimeType(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return null;
}

export function isVideoExportSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const testCanvas = document.createElement('canvas');
  return (
    typeof testCanvas.captureStream === 'function' &&
    getSupportedVideoMimeType() !== null
  );
}

export async function exportBubbleSortVideo(params: {
  timeline: BubbleSortTimeline;
  renderOptions: RenderOptions;
  includeAudio: boolean;
  playbackRate: number;
  onProgress: (percent: number) => void;
  signal?: AbortSignal;
}): Promise<ExportResult> {
  const { timeline, renderOptions, includeAudio, playbackRate, onProgress, signal } =
    params;

  const mimeType = getSupportedVideoMimeType();
  if (!mimeType) {
    throw new Error('This browser does not support WebM video recording.');
  }

  const width = 1280;
  const height = 720;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize offscreen 2D canvas.');
  }

  // Draw initial frame so stream has valid pixels immediately
  const firstFrame = sampleFrameAtTime(timeline, 0);
  renderAnimationFrame(ctx, width, height, firstFrame, timeline, renderOptions);

  const canvasStream = canvas.captureStream(60);
  const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

  let audioDest: MediaStreamAudioDestinationNode | null = null;
  if (includeAudio) {
    const streamAudio = soundEngine.createStreamDestination();
    if (streamAudio) {
      audioDest = streamAudio.dest;
      tracks.push(...audioDest.stream.getAudioTracks());
    }
  }

  const combinedStream = new MediaStream(tracks);
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 4_500_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  return new Promise<ExportResult>((resolve, reject) => {
    let rafId = 0;
    let cancelled = false;

    const cleanup = () => {
      cancelAnimationFrame(rafId);
      tracks.forEach((t) => t.stop());
    };

    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          cancelled = true;
          cleanup();
          if (recorder.state !== 'inactive') {
            recorder.stop();
          }
          reject(new Error('Export cancelled.'));
        },
        { once: true }
      );
    }

    recorder.onerror = () => {
      cleanup();
      reject(new Error('MediaRecorder encountered an encoding error.'));
    };

    recorder.onstop = () => {
      cleanup();
      if (cancelled) return;
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const timestamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      resolve({
        blob,
        url,
        mimeType,
        filename: `bubble-sort-animation-${timestamp}.webm`,
        durationSec: timeline.totalDurationMs / playbackRate / 1000,
      });
    };

    recorder.start(100);
    onProgress(1);

    let startPerf: number | null = null;
    let lastSegmentIndex = -1;

    const step = (now: number) => {
      if (cancelled) return;
      if (startPerf === null) {
        startPerf = now;
      }

      const wallElapsedMs = now - startPerf;
      const timelineTimeMs = Math.min(
        timeline.totalDurationMs,
        wallElapsedMs * playbackRate
      );

      const frame = sampleFrameAtTime(timeline, timelineTimeMs);
      renderAnimationFrame(ctx, width, height, frame, timeline, renderOptions);

      if (includeAudio && frame.segment.index !== lastSegmentIndex) {
        lastSegmentIndex = frame.segment.index;
        soundEngine.playSegmentCue(frame.segment, timeline.maxValue, audioDest);
      }

      const pct = Math.min(
        99,
        Math.round((timelineTimeMs / Math.max(1, timeline.totalDurationMs)) * 100)
      );
      onProgress(pct);

      if (timelineTimeMs >= timeline.totalDurationMs) {
        // Hold final frame briefly so outro registers cleanly in video
        setTimeout(() => {
          if (!cancelled && recorder.state !== 'inactive') {
            onProgress(100);
            recorder.stop();
          }
        }, 250);
        return;
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
  });
}
