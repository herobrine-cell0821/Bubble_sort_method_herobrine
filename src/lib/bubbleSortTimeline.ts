export type SegmentType =
  | 'intro'
  | 'pass_start'
  | 'compare'
  | 'swap'
  | 'no_swap'
  | 'lock_sorted'
  | 'early_exit'
  | 'outro';

export type ElementVisualState =
  | 'default'
  | 'comparing'
  | 'swapping'
  | 'kept'
  | 'sorted';

export interface ArrayItem {
  id: number;
  value: number;
}

export interface TimelineSegment {
  index: number;
  type: SegmentType;
  startTime: number;
  endTime: number;
  duration: number;
  itemsBefore: ArrayItem[];
  itemsAfter: ArrayItem[];
  sortedFromIndex: number; // indices >= sortedFromIndex are sorted
  comparingIndices: [number, number] | null;
  swappingIndices: [number, number] | null;
  keptIndices: [number, number] | null;
  justLockedIndex: number | null;
  passNumber: number;
  totalPasses: number;
  comparisonsCount: number;
  swapsCount: number;
  accessesCount: number;
  activeCodeLine: number;
  narration: string;
  badgeText: string;
  comparisonFormula: string | null;
}

export interface ChapterMarker {
  label: string;
  timeMs: number;
  passNumber: number;
}

export interface BubbleSortTimeline {
  initialArray: number[];
  earlyExitEnabled: boolean;
  segments: TimelineSegment[];
  chapters: ChapterMarker[];
  totalDurationMs: number;
  totalComparisons: number;
  totalSwaps: number;
  totalPasses: number;
  totalAccesses: number;
  maxValue: number;
}

export interface RenderElement {
  id: number;
  value: number;
  slotIndex: number;
  visualSlot: number; // fractional x-slot position
  arcOffset: number; // -1..1 vertical arc offset during swap or bounce
  state: ElementVisualState;
  justLockedPulse: number; // 0..1
}

export interface RenderFrameState {
  timeMs: number;
  totalDurationMs: number;
  segment: TimelineSegment;
  segmentProgress: number; // 0..1
  elements: RenderElement[];
  sortedFromIndex: number;
  comparingSlots: [number, number] | null;
  swappingSlots: [number, number] | null;
  keptSlots: [number, number] | null;
  introAlpha: number; // 0..1 title fade
  outroAlpha: number; // 0..1 completion banner fade
}

export interface PseudocodeLine {
  lineNumber: number;
  text: string;
  requiresEarlyExit?: boolean;
}

export const BUBBLE_SORT_PSEUDOCODE: PseudocodeLine[] = [
  { lineNumber: 0, text: 'function bubbleSort(arr):' },
  { lineNumber: 1, text: '  n = arr.length' },
  { lineNumber: 2, text: '  for i = 0 to n - 2:' },
  { lineNumber: 3, text: '    swapped = false' },
  { lineNumber: 4, text: '    for j = 0 to n - 2 - i:' },
  { lineNumber: 5, text: '      if arr[j] > arr[j + 1]:' },
  { lineNumber: 6, text: '        swap(arr[j], arr[j + 1])' },
  { lineNumber: 7, text: '        swapped = true' },
  { lineNumber: 8, text: '    if not swapped: break', requiresEarlyExit: true },
  { lineNumber: 9, text: '  return arr' },
];

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export function buildBubbleSortTimeline(
  inputValues: number[],
  earlyExitEnabled: boolean = true
): BubbleSortTimeline {
  const safeValues = inputValues.length >= 2 ? [...inputValues] : [64, 34, 25, 12, 22, 11, 90];
  const n = safeValues.length;
  const maxValue = Math.max(...safeValues, 1);

  // Scale step durations slightly for larger arrays so total video length stays crisp (~15-35s)
  const scale = n <= 7 ? 1 : n <= 10 ? 0.82 : 0.68;
  const durIntro = 1350;
  const durPass = Math.round(520 * scale);
  const durCompare = Math.round(680 * scale);
  const durSwap = Math.round(820 * scale);
  const durNoSwap = Math.round(380 * scale);
  const durLock = Math.round(460 * scale);
  const durEarlyExit = 1050;
  const durOutro = 2200;

  let items: ArrayItem[] = safeValues.map((value, idx) => ({ id: idx, value }));
  const segments: TimelineSegment[] = [];
  const chapters: ChapterMarker[] = [];

  let currentTime = 0;
  let comparisonsCount = 0;
  let swapsCount = 0;
  let accessesCount = 0;
  let sortedFromIndex = n;

  // Estimate max possible passes for display, then update actual totalPasses at the end
  const pushSegment = (
    partial: Omit<TimelineSegment, 'index' | 'startTime' | 'endTime'>
  ) => {
    const startTime = currentTime;
    const endTime = startTime + partial.duration;
    segments.push({
      ...partial,
      index: segments.length,
      startTime,
      endTime,
    });
    currentTime = endTime;
  };

  chapters.push({ label: 'Intro', timeMs: 0, passNumber: 0 });
  pushSegment({
    type: 'intro',
    duration: durIntro,
    itemsBefore: [...items],
    itemsAfter: [...items],
    sortedFromIndex: n,
    comparingIndices: null,
    swappingIndices: null,
    keptIndices: null,
    justLockedIndex: null,
    passNumber: 0,
    totalPasses: n - 1,
    comparisonsCount: 0,
    swapsCount: 0,
    accessesCount: 0,
    activeCodeLine: 0,
    narration: `Starting Bubble Sort on ${n} elements. Larger values bubble rightward each pass.`,
    badgeText: 'Initialize Array',
    comparisonFormula: null,
  });

  let actualPasses = 0;

  for (let i = 0; i < n - 1; i++) {
    actualPasses = i + 1;
    let swappedInPass = false;

    chapters.push({
      label: `Pass ${i + 1}`,
      timeMs: currentTime,
      passNumber: i + 1,
    });

    pushSegment({
      type: 'pass_start',
      duration: durPass,
      itemsBefore: [...items],
      itemsAfter: [...items],
      sortedFromIndex,
      comparingIndices: null,
      swappingIndices: null,
      keptIndices: null,
      justLockedIndex: null,
      passNumber: i + 1,
      totalPasses: n - 1,
      comparisonsCount,
      swapsCount,
      accessesCount,
      activeCodeLine: 2,
      narration: `Pass ${i + 1}: Scanning unsorted indices 0 through ${n - 1 - i} to bubble the largest value right.`,
      badgeText: `Pass ${i + 1}`,
      comparisonFormula: null,
    });

    for (let j = 0; j < n - 1 - i; j++) {
      const left = items[j];
      const right = items[j + 1];
      comparisonsCount += 1;
      accessesCount += 2;

      const needsSwap = left.value > right.value;

      pushSegment({
        type: 'compare',
        duration: durCompare,
        itemsBefore: [...items],
        itemsAfter: [...items],
        sortedFromIndex,
        comparingIndices: [j, j + 1],
        swappingIndices: null,
        keptIndices: null,
        justLockedIndex: null,
        passNumber: i + 1,
        totalPasses: n - 1,
        comparisonsCount,
        swapsCount,
        accessesCount,
        activeCodeLine: 5,
        narration: `Comparing index ${j} (${left.value}) and index ${j + 1} (${right.value}).`,
        badgeText: 'Comparing',
        comparisonFormula: `${left.value} > ${right.value} ? ${needsSwap ? 'Yes' : 'No'}`,
      });

      if (needsSwap) {
        const before = [...items];
        const nextItems = [...items];
        nextItems[j] = right;
        nextItems[j + 1] = left;
        items = nextItems;

        swapsCount += 1;
        accessesCount += 2;
        swappedInPass = true;

        pushSegment({
          type: 'swap',
          duration: durSwap,
          itemsBefore: before,
          itemsAfter: [...items],
          sortedFromIndex,
          comparingIndices: null,
          swappingIndices: [j, j + 1],
          keptIndices: null,
          justLockedIndex: null,
          passNumber: i + 1,
          totalPasses: n - 1,
          comparisonsCount,
          swapsCount,
          accessesCount,
          activeCodeLine: 6,
          narration: `${left.value} > ${right.value} — swapping index ${j} and index ${j + 1}.`,
          badgeText: 'Swapping',
          comparisonFormula: `${left.value} ↔ ${right.value}`,
        });
      } else {
        pushSegment({
          type: 'no_swap',
          duration: durNoSwap,
          itemsBefore: [...items],
          itemsAfter: [...items],
          sortedFromIndex,
          comparingIndices: null,
          swappingIndices: null,
          keptIndices: [j, j + 1],
          justLockedIndex: null,
          passNumber: i + 1,
          totalPasses: n - 1,
          comparisonsCount,
          swapsCount,
          accessesCount,
          activeCodeLine: 4,
          narration: `${left.value} ≤ ${right.value} — already in order, no swap needed.`,
          badgeText: 'Order Kept',
          comparisonFormula: `${left.value} ≤ ${right.value}`,
        });
      }
    }

    const lockedIdx = n - 1 - i;
    sortedFromIndex = lockedIdx;

    pushSegment({
      type: 'lock_sorted',
      duration: durLock,
      itemsBefore: [...items],
      itemsAfter: [...items],
      sortedFromIndex,
      comparingIndices: null,
      swappingIndices: null,
      keptIndices: null,
      justLockedIndex: lockedIdx,
      passNumber: i + 1,
      totalPasses: n - 1,
      comparisonsCount,
      swapsCount,
      accessesCount,
      activeCodeLine: 7,
      narration: `End of Pass ${i + 1}: ${items[lockedIdx].value} is now locked in its final sorted position at index ${lockedIdx}.`,
      badgeText: `Locked [${lockedIdx}]`,
      comparisonFormula: null,
    });

    if (earlyExitEnabled && !swappedInPass && sortedFromIndex > 0) {
      sortedFromIndex = 0;
      pushSegment({
        type: 'early_exit',
        duration: durEarlyExit,
        itemsBefore: [...items],
        itemsAfter: [...items],
        sortedFromIndex: 0,
        comparingIndices: null,
        swappingIndices: null,
        keptIndices: null,
        justLockedIndex: null,
        passNumber: i + 1,
        totalPasses: n - 1,
        comparisonsCount,
        swapsCount,
        accessesCount,
        activeCodeLine: 8,
        narration: `Zero swaps occurred in Pass ${i + 1}! Early-exit optimization ends sorting immediately.`,
        badgeText: 'Early Exit',
        comparisonFormula: 'swapped == false → break',
      });
      break;
    }
  }

  // Ensure index 0 is also marked sorted when loop finishes normally
  sortedFromIndex = 0;

  // Update totalPasses on all segments to reflect actualPasses
  for (const seg of segments) {
    seg.totalPasses = actualPasses;
  }

  chapters.push({
    label: 'Sorted',
    timeMs: currentTime,
    passNumber: actualPasses,
  });

  pushSegment({
    type: 'outro',
    duration: durOutro,
    itemsBefore: [...items],
    itemsAfter: [...items],
    sortedFromIndex: 0,
    comparingIndices: null,
    swappingIndices: null,
    keptIndices: null,
    justLockedIndex: null,
    passNumber: actualPasses,
    totalPasses: actualPasses,
    comparisonsCount,
    swapsCount,
    accessesCount,
    activeCodeLine: 9,
    narration: `Array fully sorted in ${actualPasses} ${actualPasses === 1 ? 'pass' : 'passes'} with ${comparisonsCount} comparisons and ${swapsCount} swaps.`,
    badgeText: 'Sorting Complete',
    comparisonFormula: null,
  });

  return {
    initialArray: safeValues,
    earlyExitEnabled,
    segments,
    chapters,
    totalDurationMs: currentTime,
    totalComparisons: comparisonsCount,
    totalSwaps: swapsCount,
    totalPasses: actualPasses,
    totalAccesses: accessesCount,
    maxValue,
  };
}

export function sampleFrameAtTime(
  timeline: BubbleSortTimeline,
  rawTimeMs: number
): RenderFrameState {
  const timeMs = Math.max(0, Math.min(rawTimeMs, timeline.totalDurationMs));
  const { segments } = timeline;

  // Binary search for active segment
  let lo = 0;
  let hi = segments.length - 1;
  let seg = segments[segments.length - 1];

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const candidate = segments[mid];
    if (timeMs < candidate.startTime) {
      hi = mid - 1;
    } else if (timeMs >= candidate.endTime && mid < segments.length - 1) {
      lo = mid + 1;
    } else {
      seg = candidate;
      break;
    }
  }

  const rawProgress =
    seg.duration > 0 ? Math.min(1, Math.max(0, (timeMs - seg.startTime) / seg.duration)) : 1;

  const elements: RenderElement[] = seg.itemsBefore.map((item, idx) => {
    let visualSlot = idx;
    let arcOffset = 0;
    let state: ElementVisualState = idx >= seg.sortedFromIndex ? 'sorted' : 'default';
    let justLockedPulse = 0;

    if (seg.type === 'compare' && seg.comparingIndices) {
      const [a, b] = seg.comparingIndices;
      if (idx === a || idx === b) {
        state = 'comparing';
        // Subtle lift during comparison
        arcOffset = -0.18 * Math.sin(Math.min(1, rawProgress * 1.4) * Math.PI * 0.5);
      }
    } else if (seg.type === 'swap' && seg.swappingIndices) {
      const [a, b] = seg.swappingIndices;
      const eased = easeInOutCubic(rawProgress);
      if (idx === a) {
        state = 'swapping';
        visualSlot = a + (b - a) * eased;
        // Larger element bubbles OVER on upper arc
        arcOffset = -Math.sin(rawProgress * Math.PI);
      } else if (idx === b) {
        state = 'swapping';
        visualSlot = b + (a - b) * eased;
        // Smaller element shifts UNDER on lower arc
        arcOffset = Math.sin(rawProgress * Math.PI) * 0.65;
      }
    } else if (seg.type === 'no_swap' && seg.keptIndices) {
      const [a, b] = seg.keptIndices;
      if (idx === a || idx === b) {
        state = 'kept';
      }
    } else if (seg.type === 'lock_sorted' && seg.justLockedIndex === idx) {
      state = 'sorted';
      justLockedPulse = Math.sin(rawProgress * Math.PI);
    } else if (seg.type === 'intro') {
      const stagger = idx / Math.max(1, seg.itemsBefore.length);
      const localP = Math.max(0, Math.min(1, (rawProgress - stagger * 0.35) / 0.55));
      arcOffset = (1 - easeOutBack(localP)) * 0.8;
    }

    return {
      id: item.id,
      value: item.value,
      slotIndex: idx,
      visualSlot,
      arcOffset,
      state,
      justLockedPulse,
    };
  });

  // Sort draw order so swapping elements render cleanly on top
  elements.sort((a, b) => {
    const priority = (s: ElementVisualState) =>
      s === 'swapping' ? 3 : s === 'comparing' ? 2 : s === 'kept' ? 1 : 0;
    return priority(a.state) - priority(b.state);
  });

  let introAlpha = 0;
  if (seg.type === 'intro') {
    if (rawProgress < 0.72) introAlpha = Math.min(1, rawProgress / 0.2);
    else introAlpha = Math.max(0, 1 - (rawProgress - 0.72) / 0.28);
  }

  let outroAlpha = 0;
  if (seg.type === 'outro') {
    outroAlpha = Math.min(1, rawProgress / 0.25);
  }

  return {
    timeMs,
    totalDurationMs: timeline.totalDurationMs,
    segment: seg,
    segmentProgress: rawProgress,
    elements,
    sortedFromIndex: seg.sortedFromIndex,
    comparingSlots: seg.comparingIndices,
    swappingSlots: seg.swappingIndices,
    keptSlots: seg.keptIndices,
    introAlpha,
    outroAlpha,
  };
}
