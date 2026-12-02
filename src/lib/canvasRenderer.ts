import { BubbleSortTimeline, RenderFrameState } from './bubbleSortTimeline';

export type VisualStyle = 'bars' | 'bubbles';

export interface RenderOptions {
  visualStyle: VisualStyle;
  showSubtitles: boolean;
  showCodeOverlay: boolean;
}

const PALETTE = {
  bg: '#0F172A',
  bgSurface: '#1E293B',
  gridLine: 'rgba(148, 163, 184, 0.08)',
  textPrimary: '#F8FAFC',
  textMuted: '#94A3B8',
  border: 'rgba(148, 163, 184, 0.22)',
  defaultFill: '#334155',
  defaultStroke: '#64748B',
  comparingFill: '#D97706',
  comparingGlow: 'rgba(217, 119, 6, 0.25)',
  swappingFill: '#DC2626',
  swappingGlow: 'rgba(220, 38, 38, 0.28)',
  keptFill: '#0284C7',
  sortedFill: '#059669',
  sortedGlow: 'rgba(5, 150, 105, 0.22)',
  accentBlue: '#38BDF8',
};

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function getStateColor(state: RenderFrameState['elements'][number]['state']) {
  switch (state) {
    case 'comparing':
      return { fill: PALETTE.comparingFill, tag: 'CMP', stroke: '#FBBF24' };
    case 'swapping':
      return { fill: PALETTE.swappingFill, tag: 'SWP', stroke: '#F87171' };
    case 'kept':
      return { fill: PALETTE.keptFill, tag: 'OK', stroke: '#38BDF8' };
    case 'sorted':
      return { fill: PALETTE.sortedFill, tag: 'DONE', stroke: '#34D399' };
    default:
      return { fill: PALETTE.defaultFill, tag: '', stroke: PALETTE.defaultStroke };
  }
}

export function renderAnimationFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  frame: RenderFrameState,
  timeline: BubbleSortTimeline,
  options: RenderOptions
) {
  const { segment, elements, sortedFromIndex } = frame;
  const n = elements.length;

  // 1. Background Canvas & Subtle Coordinate Grid
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = PALETTE.gridLine;
  ctx.lineWidth = 1;
  const gridStep = 48;
  ctx.beginPath();
  for (let gx = gridStep; gx < width; gx += gridStep) {
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
  }
  for (let gy = gridStep; gy < height; gy += gridStep) {
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
  }
  ctx.stroke();

  // 2. Top Video Header Bar (Inside 1280x720 video frame)
  const padX = 56;
  ctx.fillStyle = PALETTE.textPrimary;
  ctx.font = '600 22px "Outfit", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Bubble Sort Animation', padX, 46);

  // Unboxed metadata subtitle
  ctx.fillStyle = PALETTE.textMuted;
  ctx.font = '500 14px "IBM Plex Mono", monospace';
  const passText =
    segment.passNumber > 0
      ? `Pass ${segment.passNumber} of ${segment.totalPasses}`
      : 'Initial Array';
  ctx.fillText(
    `${passText}  ·  Comparisons: ${segment.comparisonsCount}  ·  Swaps: ${segment.swapsCount}`,
    padX,
    74
  );

  // Top-right current action label (color + explicit text, zero pill clutter)
  ctx.textAlign = 'right';
  const actionColor =
    segment.type === 'swap'
      ? '#F87171'
      : segment.type === 'compare'
        ? '#FBBF24'
        : segment.type === 'outro' || segment.type === 'early_exit' || segment.type === 'lock_sorted'
          ? '#34D399'
          : '#38BDF8';
  ctx.fillStyle = actionColor;
  ctx.font = '600 15px "IBM Plex Mono", monospace';
  ctx.fillText(segment.badgeText, width - padX, 46);

  if (segment.comparisonFormula) {
    ctx.fillStyle = PALETTE.textPrimary;
    ctx.font = '500 14px "IBM Plex Mono", monospace';
    ctx.fillText(segment.comparisonFormula, width - padX, 74);
  }

  // Hairline header separator
  ctx.strokeStyle = PALETTE.border;
  ctx.beginPath();
  ctx.moveTo(padX, 98);
  ctx.lineTo(width - padX, 98);
  ctx.stroke();

  // 3. Legend Strip (Color + Label, WCAG legible)
  const legendItems = [
    { label: 'Unsorted', color: PALETTE.defaultFill, border: PALETTE.defaultStroke },
    { label: 'Comparing', color: PALETTE.comparingFill, border: '#FBBF24' },
    { label: 'Swapping', color: PALETTE.swappingFill, border: '#F87171' },
    { label: 'Sorted', color: PALETTE.sortedFill, border: '#34D399' },
  ];
  let lx = padX;
  const ly = 122;
  ctx.textAlign = 'left';
  ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
  for (const item of legendItems) {
    ctx.fillStyle = item.color;
    ctx.strokeStyle = item.border;
    ctx.lineWidth = 1.5;
    roundRect(ctx, lx, ly - 6, 12, 12, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.textMuted;
    ctx.fillText(item.label, lx + 18, ly);
    lx += ctx.measureText(item.label).width + 40;
  }

  // 4. Stage Geometry
  const stageLeft = padX;
  const stageRight = width - padX;
  const stageWidth = stageRight - stageLeft;
  const stageTop = 165;
  const stageBottom = options.showSubtitles ? height - 120 : height - 74;
  const stageHeight = stageBottom - stageTop;

  const slotWidth = stageWidth / n;
  const getSlotCenterX = (slot: number) => stageLeft + (slot + 0.5) * slotWidth;

  // Draw Sorted Region Backdrop & Boundary Line
  if (sortedFromIndex < n) {
    const boundaryX = stageLeft + sortedFromIndex * slotWidth;
    ctx.fillStyle = 'rgba(5, 150, 105, 0.06)';
    roundRect(
      ctx,
      boundaryX + 4,
      stageTop - 16,
      stageRight - boundaryX - 4,
      stageHeight + 36,
      10
    );
    ctx.fill();

    if (sortedFromIndex > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(boundaryX, stageTop - 18);
      ctx.lineTo(boundaryX, stageBottom + 24);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#34D399';
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('Sorted Region →', boundaryX + 10, stageTop - 4);
    } else {
      ctx.fillStyle = '#34D399';
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText('All Elements Sorted', stageRight - 10, stageTop - 4);
    }
  }

  // Draw Swap Trajectory Arcs behind elements
  if (frame.swappingSlots) {
    const [a, b] = frame.swappingSlots;
    const ax = getSlotCenterX(a);
    const bx = getSlotCenterX(b);
    const arcBaseY = options.visualStyle === 'bars' ? stageTop + 26 : stageTop + stageHeight * 0.48;

    ctx.save();
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(ax, arcBaseY);
    ctx.quadraticCurveTo((ax + bx) / 2, arcBaseY - 46, bx, arcBaseY);
    ctx.stroke();
    ctx.restore();
  }

  // Draw Comparison Bracket above active pair
  const activePair = frame.comparingSlots || frame.swappingSlots || frame.keptSlots;
  if (activePair) {
    const [a, b] = activePair;
    const ax = getSlotCenterX(a);
    const bx = getSlotCenterX(b);
    const bracketY = stageTop + 14;
    const isSwap = Boolean(frame.swappingSlots);
    const isKept = Boolean(frame.keptSlots);
    const bracketColor = isSwap ? '#F87171' : isKept ? '#38BDF8' : '#FBBF24';

    ctx.strokeStyle = bracketColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ax, bracketY + 12);
    ctx.lineTo(ax, bracketY);
    ctx.lineTo(bx, bracketY);
    ctx.lineTo(bx, bracketY + 12);
    ctx.stroke();

    if (segment.comparisonFormula) {
      const midX = (ax + bx) / 2;
      ctx.fillStyle = PALETTE.bg;
      ctx.font = '600 14px "IBM Plex Mono", monospace';
      const textW = ctx.measureText(segment.comparisonFormula).width + 20;
      roundRect(ctx, midX - textW / 2, bracketY - 26, textW, 24, 6);
      ctx.fill();
      ctx.strokeStyle = bracketColor;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = bracketColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(segment.comparisonFormula, midX, bracketY - 14);
    }
  }

  // 5. Render Elements (Bars or Bubble Nodes)
  const maxVal = timeline.maxValue || 100;

  if (options.visualStyle === 'bars') {
    const barGap = Math.max(10, Math.min(22, slotWidth * 0.22));
    const barWidth = Math.min(86, slotWidth - barGap);
    const maxBarHeight = stageHeight - 86;
    const baselineY = stageBottom - 26;

    // Baseline axis
    ctx.strokeStyle = PALETTE.border;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(stageLeft, baselineY);
    ctx.lineTo(stageRight, baselineY);
    ctx.stroke();

    for (const el of elements) {
      const centerX = getSlotCenterX(el.visualSlot);
      const ratio = Math.max(0.14, el.value / maxVal);
      const barH = ratio * maxBarHeight;
      const liftY = el.arcOffset * 38;
      const x = centerX - barWidth / 2;
      const y = baselineY - barH + liftY;

      const { fill, stroke, tag } = getStateColor(el.state);

      // Glow for active or just-locked bars
      if (el.state === 'comparing' || el.state === 'swapping' || el.justLockedPulse > 0) {
        ctx.save();
        ctx.shadowColor =
          el.state === 'swapping'
            ? PALETTE.swappingGlow
            : el.state === 'comparing'
              ? PALETTE.comparingGlow
              : PALETTE.sortedGlow;
        ctx.shadowBlur = 22;
        ctx.fillStyle = fill;
        roundRect(ctx, x, y, barWidth, barH, 8);
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = el.state === 'default' ? 1.5 : 2.5;
      roundRect(ctx, x, y, barWidth, barH, 8);
      ctx.fill();
      ctx.stroke();

      // Numeric Value above or inside bar
      ctx.fillStyle = PALETTE.textPrimary;
      ctx.font = `700 ${n > 10 ? 15 : 18}px "IBM Plex Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(String(el.value), centerX, y - 8);

      // Explicit non-color state glyph inside bar (accessibility)
      if (tag && barH >= 42 && barWidth >= 40) {
        ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.textBaseline = 'bottom';
        ctx.fillText(tag, centerX, y + barH - 8);
      }

      // Array index below baseline
      ctx.fillStyle = PALETTE.textMuted;
      ctx.font = '500 12px "IBM Plex Mono", monospace';
      ctx.textBaseline = 'top';
      ctx.fillText(`[${el.slotIndex}]`, getSlotCenterX(el.slotIndex), baselineY + 8);
    }
  } else {
    // Bubble Nodes View — Circular bubbles sized gently by value, orbiting smoothly
    const centerY = stageTop + stageHeight * 0.5;
    const minRadius = n > 10 ? 20 : 26;
    const maxRadius = Math.min(48, slotWidth * 0.38);

    // Subtle track line
    ctx.strokeStyle = PALETTE.border;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(stageLeft + 20, centerY);
    ctx.lineTo(stageRight - 20, centerY);
    ctx.stroke();

    for (const el of elements) {
      const centerX = getSlotCenterX(el.visualSlot);
      const ratio = el.value / maxVal;
      const radius = minRadius + ratio * (maxRadius - minRadius);
      const y = centerY + el.arcOffset * 76;
      const { fill, stroke, tag } = getStateColor(el.state);

      ctx.save();
      if (el.state !== 'default') {
        ctx.shadowColor =
          el.state === 'swapping'
            ? PALETTE.swappingGlow
            : el.state === 'comparing'
              ? PALETTE.comparingGlow
              : PALETTE.sortedGlow;
        ctx.shadowBlur = 24;
      }
      ctx.beginPath();
      ctx.arc(centerX, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = el.state === 'default' ? 2 : 3;
      ctx.strokeStyle = stroke;
      ctx.stroke();
      ctx.restore();

      // Inner specular highlight for clean bubble feel (flat, crisp, non-glossy)
      ctx.beginPath();
      ctx.arc(centerX - radius * 0.25, y - radius * 0.25, radius * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fill();

      // Value inside bubble
      ctx.fillStyle = PALETTE.textPrimary;
      ctx.font = `700 ${n > 10 ? 15 : 19}px "IBM Plex Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(el.value), centerX, y);

      if (tag) {
        ctx.fillStyle = stroke;
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.fillText(tag, centerX, y - radius - 14);
      }

      // Slot index below track
      ctx.fillStyle = PALETTE.textMuted;
      ctx.font = '500 12px "IBM Plex Mono", monospace';
      ctx.fillText(`[${el.slotIndex}]`, getSlotCenterX(el.slotIndex), stageBottom - 10);
    }
  }

  // 6. Optional Mini Code Overlay (Top-Right inside stage)
  if (options.showCodeOverlay && frame.introAlpha < 0.3 && frame.outroAlpha < 0.3) {
    const codeLines = [
      'for i = 0 to n - 2:',
      '  for j = 0 to n - 2 - i:',
      '    if arr[j] > arr[j + 1]:',
      '      swap(arr[j], arr[j + 1])',
    ];
    const boxW = 248;
    const boxH = 98;
    const boxX = width - padX - boxW;
    const boxY = 112;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.strokeStyle = PALETTE.border;
    ctx.lineWidth = 1;
    roundRect(ctx, boxX, boxY, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    const mappedActive =
      segment.activeCodeLine === 2 || segment.activeCodeLine === 3
        ? 0
        : segment.activeCodeLine === 4
          ? 1
          : segment.activeCodeLine === 5
            ? 2
            : segment.activeCodeLine === 6 || segment.activeCodeLine === 7
              ? 3
              : -1;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '500 12px "IBM Plex Mono", monospace';
    codeLines.forEach((line, idx) => {
      const lyLine = boxY + 18 + idx * 20;
      if (idx === mappedActive) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        roundRect(ctx, boxX + 6, lyLine - 9, boxW - 12, 18, 4);
        ctx.fill();
        ctx.fillStyle = '#38BDF8';
      } else {
        ctx.fillStyle = PALETTE.textMuted;
      }
      ctx.fillText(line, boxX + 14, lyLine);
    });
  }

  // 7. Bottom Subtitle Narration Bar (Burned cleanly into video when enabled)
  if (options.showSubtitles) {
    const subH = 56;
    const subY = height - subH - 22;
    ctx.fillStyle = PALETTE.bgSurface;
    ctx.strokeStyle = PALETTE.border;
    ctx.lineWidth = 1;
    roundRect(ctx, padX, subY, stageWidth, subH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.textPrimary;
    ctx.font = '500 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(segment.narration, width / 2, subY + subH / 2);
  }

  // 8. Progress Bar at very bottom edge of video frame
  const progressRatio =
    frame.totalDurationMs > 0 ? frame.timeMs / frame.totalDurationMs : 0;
  ctx.fillStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.fillRect(0, height - 4, width, 4);
  ctx.fillStyle = '#0284C7';
  ctx.fillRect(0, height - 4, width * progressRatio, 4);

  // 9. Intro / Outro Overlays
  if (frame.introAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = frame.introAlpha;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(0, 99, width, height - 103);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#38BDF8';
    ctx.font = '600 15px "IBM Plex Mono", monospace';
    ctx.fillText('ALGORITHM VISUALIZATION', width / 2, height * 0.42 - 44);

    ctx.fillStyle = PALETTE.textPrimary;
    ctx.font = '700 46px "Outfit", system-ui, sans-serif';
    ctx.fillText('The Bubble Sort Method', width / 2, height * 0.42);

    ctx.fillStyle = PALETTE.textMuted;
    ctx.font = '400 18px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(
      `Repeatedly comparing adjacent pairs and bubbling larger values right · ${n} elements`,
      width / 2,
      height * 0.42 + 48
    );
    ctx.restore();
  }

  if (frame.outroAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = frame.outroAlpha;
    const cardW = 540;
    const cardH = 88;
    const cardX = width / 2 - cardW / 2;
    const cardY = 108;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 1.5;
    roundRect(ctx, cardX, cardY, cardW, cardH, 12);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#34D399';
    ctx.font = '600 19px "Outfit", system-ui, sans-serif';
    ctx.fillText('Sorting Complete', width / 2, cardY + 30);

    ctx.fillStyle = PALETTE.textPrimary;
    ctx.font = '500 14px "IBM Plex Mono", monospace';
    ctx.fillText(
      `${timeline.totalPasses} Passes  ·  ${timeline.totalComparisons} Comparisons  ·  ${timeline.totalSwaps} Swaps`,
      width / 2,
      cardY + 58
    );
    ctx.restore();
  }
}
