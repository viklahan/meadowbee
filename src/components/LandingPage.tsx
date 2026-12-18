import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Cloud, Flower2, X } from 'lucide-react';

export interface LandingPageProps {
  onSignIn: () => void;
  authError: string | null;
}

const DEMO_WORDS = [
  'meadow',
  'clover',
  'pebble',
  'honey',
  'garden',
  'lantern',
  'bramble',
  'thistle',
] as const;

const AMBIENT_LETTERS = 'meadowclvrpbhnygtis'.split('');
const NEIGHBOUR_COUNT = 7;
const CELL_SIZE = 72;
const POINTER_AVOID_RADIUS = 80;
const AUTO_LAND_INTERVAL_SEC = 8.0;
const INITIAL_LAND_DELAY_SEC = 3.2;
const HOLD_DURATION_SEC = 2.5;
const MAX_TYPED_LENGTH = 12;

interface RectBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

interface Bee {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  scale: number;
  wingPhase: number;
  wingSpeed: number;
  /** Single lowercase letter carried by this bee, or null for non-letter bees. */
  letter: string | null;
  /** True if this bee carries a letter even during free flight. */
  isAmbientCarrier: boolean;
  /** Index in the currently spelled word, or -1 if flying freely. */
  slotIndex: number;
  targetX: number;
  targetY: number;
  /** 0 = flying in swarm, 1 = fully landed with enlarged letter. */
  landProgress: number;
  bobPhase: number;
}

type SwarmMode = 'swarm' | 'landing' | 'landed' | 'typed';

function computeTargetBeeCount(width: number, height: number): number {
  const area = width * height;
  const phoneArea = 375 * 780;
  const desktopArea = 1440 * 900;
  const t = Math.max(0, Math.min(1, (area - phoneArea) / (desktopArea - phoneArea)));
  return Math.round(120 + t * 180);
}

function createBee(width: number, height: number, index: number, carryLetter: boolean): Bee {
  const angle = Math.random() * Math.PI * 2;
  const speed = 70 + Math.random() * 65;
  const cx = width * 0.5;
  const cy = height * 0.44;
  const spreadX = width * 0.36;
  const spreadY = height * 0.34;
  return {
    x: cx + (Math.random() - 0.5) * 2 * spreadX,
    y: cy + (Math.random() - 0.5) * 2 * spreadY,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    angle,
    scale: 0.86 + Math.random() * 0.3,
    wingPhase: Math.random() * Math.PI * 2,
    wingSpeed: 24 + Math.random() * 10,
    letter: carryLetter ? AMBIENT_LETTERS[index % AMBIENT_LETTERS.length] : null,
    isAmbientCarrier: carryLetter,
    slotIndex: -1,
    targetX: cx,
    targetY: cy,
    landProgress: 0,
    bobPhase: Math.random() * Math.PI * 2,
  };
}

function computeRectAttenuation(
  x: number,
  y: number,
  rect: RectBox | null,
  minAlpha: number,
  feather = 28
): number {
  if (!rect || rect.width <= 0 || rect.height <= 0) return 1;
  const dx = Math.max(rect.left - x, 0, x - rect.right);
  const dy = Math.max(rect.top - y, 0, y - rect.bottom);
  const dist = Math.hypot(dx, dy);
  if (dist >= feather) return 1;
  const t = dist / feather;
  return minAlpha + (1 - minAlpha) * (t * t * (3 - 2 * t));
}

function measureWordSlots(
  ctx: CanvasRenderingContext2D,
  word: string,
  perch: RectBox,
  viewportWidth: number
): { fontSize: number; slots: Array<{ x: number; y: number; ch: string }>; totalWidth: number } {
  const maxWidth = Math.min(Math.max(viewportWidth - 44, 240), 660);
  const baseSize = viewportWidth < 480 ? 42 : viewportWidth < 768 ? 50 : 58;
  let fontSize = baseSize;
  const tracking = 0.08;

  const measureAt = (size: number) => {
    ctx.font = `800 ${size}px "Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif`;
    const widths: number[] = [];
    let sum = 0;
    for (let i = 0; i < word.length; i++) {
      const ch = word[i];
      const w = Math.max(ctx.measureText(ch).width, size * 0.34);
      widths.push(w);
      sum += w;
      if (i < word.length - 1) sum += size * tracking;
    }
    return { widths, sum };
  };

  let measured = measureAt(fontSize);
  while (measured.sum > maxWidth && fontSize > 22) {
    fontSize -= 2;
    measured = measureAt(fontSize);
  }

  const centerX = perch.left + perch.width * 0.5;
  const centerY = perch.top + perch.height * 0.58;
  let cursor = centerX - measured.sum * 0.5;
  const slots: Array<{ x: number; y: number; ch: string }> = [];

  for (let i = 0; i < word.length; i++) {
    const w = measured.widths[i];
    slots.push({
      x: cursor + w * 0.5,
      y: centerY,
      ch: word[i],
    });
    cursor += w + fontSize * tracking;
  }

  return { fontSize, slots, totalWidth: measured.sum };
}

function drawBeeBody(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  scale: number,
  wingFlap: number,
  alpha: number
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Faint translucent wings
  const wingOffset = wingFlap * 1.6;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.strokeStyle = 'rgba(28, 43, 30, 0.16)';
  ctx.lineWidth = 0.7;

  ctx.beginPath();
  ctx.ellipse(-0.5, -4.4 - wingOffset * 0.35, 3.3, 2.0, -0.35 - wingFlap * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(-0.5, 4.4 + wingOffset * 0.35, 3.3, 2.0, 0.35 + wingFlap * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Honey-gold body (#F5B82E)
  ctx.fillStyle = '#F5B82E';
  ctx.beginPath();
  ctx.ellipse(0, 0, 5.4, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dark stripes (#1C2B1E) clipped to body contour
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, 5.3, 3.3, 0, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = '#1C2B1E';
  ctx.fillRect(-1.0, -4, 1.45, 8);
  ctx.fillRect(-3.6, -4, 1.35, 8);
  // Subtle head cap
  ctx.beginPath();
  ctx.arc(4.8, 0, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Crisp subtle contour so bees remain legible on cream background
  ctx.strokeStyle = 'rgba(28, 43, 30, 0.24)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.ellipse(0, 0, 5.4, 3.4, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

export function LandingPage({ onSignIn, authError }: LandingPageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const wordPerchRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const [typedWord, setTypedWord] = useState('');
  const typedWordRef = useRef('');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [activeSpelledWord, setActiveSpelledWord] = useState<string>('');
  const [srAnnouncement, setSrAnnouncement] = useState('');

  // Mutable simulation bridge refs so event handlers interact synchronously with the RAF loop
  const simActionsRef = useRef<{
    triggerDemoLand: () => void;
    setCustomWord: (word: string) => void;
  }>({
    triggerDemoLand: () => {},
    setCustomWord: () => {},
  });

  // Track prefers-reduced-motion live
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(mq.matches);
    update();
    if (mq.addEventListener) {
      mq.addEventListener('change', update);
      return () => mq.removeEventListener('change', update);
    }
    mq.addListener(update);
    return () => mq.removeListener(update);
  }, []);

  // Main Canvas Simulation (topological boids + spatial grid + reduced-motion static honeycomb)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    let headerRect: RectBox | null = null;
    let perchRect: RectBox = {
      left: width * 0.1,
      top: height * 0.28,
      right: width * 0.9,
      bottom: height * 0.28 + 96,
      width: width * 0.8,
      height: 96,
    };
    let cardRect: RectBox | null = null;

    const toRectBox = (el: HTMLElement | null): RectBox | null => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      };
    };

    const syncLayoutRects = () => {
      headerRect = toRectBox(headerRef.current);
      cardRect = toRectBox(cardRef.current);
      const measuredPerch = toRectBox(wordPerchRef.current);
      if (measuredPerch && measuredPerch.height > 0) {
        perchRect = measuredPerch;
      } else {
        perchRect = {
          left: width * 0.1,
          top: height * 0.26,
          right: width * 0.9,
          bottom: height * 0.26 + 96,
          width: width * 0.8,
          height: 96,
        };
      }
    };

    let bees: Bee[] = [];
    let demoIndex = 0;
    let mode: SwarmMode = 'swarm';
    let currentWord = '';
    let currentFontSize = 48;
    let currentWordWidth = 220;
    let swarmTimer = INITIAL_LAND_DELAY_SEC;
    let holdTimer = 0;
    let landElapsed = 0;
    let simTime = 0;

    // Spatial grid (reused every frame to avoid allocations)
    let gridCols = 1;
    let gridRows = 1;
    let grid: number[][] = [];

    const rebuildGridBuckets = () => {
      gridCols = Math.max(1, Math.ceil(width / CELL_SIZE));
      gridRows = Math.max(1, Math.ceil(height / CELL_SIZE));
      const total = gridCols * gridRows;
      if (grid.length !== total) {
        grid = Array.from({ length: total }, () => []);
      }
    };

    const ensureBeeCount = () => {
      const target = computeTargetBeeCount(width, height);
      const carrierTarget = Math.max(18, Math.round(target * 0.14));
      while (bees.length < target) {
        const idx = bees.length;
        bees.push(createBee(width, height, idx, idx < carrierTarget));
      }
      if (bees.length > target) {
        // Prefer removing unassigned non-carrier bees first
        for (let i = bees.length - 1; i >= 0 && bees.length > target; i--) {
          if (bees[i].slotIndex === -1 && !bees[i].isAmbientCarrier) {
            bees.splice(i, 1);
          }
        }
        if (bees.length > target) {
          bees.length = target;
        }
      }
    };

    const releaseLandedBees = (gentleImpulse = true) => {
      for (let i = 0; i < bees.length; i++) {
        const b = bees[i];
        if (b.slotIndex !== -1) {
          b.slotIndex = -1;
          if (!b.isAmbientCarrier) {
            b.letter = null;
          }
          if (gentleImpulse) {
            const liftAngle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.8;
            const speed = 95 + Math.random() * 55;
            b.vx = Math.cos(liftAngle) * speed;
            b.vy = Math.sin(liftAngle) * speed;
          }
        }
      }
      currentWord = '';
      setActiveSpelledWord('');
    };

    const assignWordToBees = (word: string, nextMode: 'landing' | 'typed') => {
      const clean = word.toLowerCase().replace(/[^a-z]/g, '').slice(0, MAX_TYPED_LENGTH);
      if (!clean) {
        releaseLandedBees(true);
        mode = 'swarm';
        swarmTimer = AUTO_LAND_INTERVAL_SEC;
        return;
      }

      syncLayoutRects();
      const layout = measureWordSlots(ctx, clean, perchRect, width);
      currentFontSize = layout.fontSize;
      currentWordWidth = layout.totalWidth;

      // Preserve currently assigned bees whose slot index & letter still match
      const slotOwners: Array<number | null> = new Array(clean.length).fill(null);
      const usedBeeIndices = new Set<number>();

      for (let i = 0; i < bees.length; i++) {
        const b = bees[i];
        if (
          b.slotIndex >= 0 &&
          b.slotIndex < clean.length &&
          b.letter === clean[b.slotIndex] &&
          slotOwners[b.slotIndex] === null
        ) {
          slotOwners[b.slotIndex] = i;
          usedBeeIndices.add(i);
          b.targetX = layout.slots[b.slotIndex].x;
          b.targetY = layout.slots[b.slotIndex].y;
        }
      }

      // Release bees from dropped or changed slots
      for (let i = 0; i < bees.length; i++) {
        if (!usedBeeIndices.has(i) && bees[i].slotIndex !== -1) {
          const b = bees[i];
          b.slotIndex = -1;
          if (!b.isAmbientCarrier) b.letter = null;
          const liftAngle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
          b.vx = Math.cos(liftAngle) * 105;
          b.vy = Math.sin(liftAngle) * 105;
        }
      }

      // Recruit bees for open slots (prefer bees already carrying the matching letter nearby)
      for (let s = 0; s < clean.length; s++) {
        if (slotOwners[s] !== null) continue;
        const slot = layout.slots[s];
        let bestIdx = -1;
        let bestScore = Infinity;

        for (let i = 0; i < bees.length; i++) {
          if (usedBeeIndices.has(i)) continue;
          const b = bees[i];
          const dist = Math.hypot(b.x - slot.x, b.y - slot.y);
          const letterBonus = b.letter === slot.ch ? 0.55 : b.isAmbientCarrier ? 0.85 : 1.0;
          const score = dist * letterBonus;
          if (score < bestScore) {
            bestScore = score;
            bestIdx = i;
          }
        }

        if (bestIdx !== -1) {
          const chosen = bees[bestIdx];
          usedBeeIndices.add(bestIdx);
          slotOwners[s] = bestIdx;
          chosen.slotIndex = s;
          chosen.letter = slot.ch;
          chosen.targetX = slot.x;
          chosen.targetY = slot.y;
        }
      }

      currentWord = clean;
      mode = nextMode;
      landElapsed = 0;
      holdTimer = HOLD_DURATION_SEC;
      setActiveSpelledWord(clean);
    };

    const repositionAssignedSlots = () => {
      if (!currentWord) return;
      const layout = measureWordSlots(ctx, currentWord, perchRect, width);
      currentFontSize = layout.fontSize;
      currentWordWidth = layout.totalWidth;
      for (let i = 0; i < bees.length; i++) {
        const b = bees[i];
        if (b.slotIndex >= 0 && b.slotIndex < layout.slots.length) {
          b.targetX = layout.slots[b.slotIndex].x;
          b.targetY = layout.slots[b.slotIndex].y;
        }
      }
    };

    // Static honeycomb draw for prefers-reduced-motion
    const drawStaticHoneycomb = () => {
      syncLayoutRects();
      ctx.clearRect(0, 0, width, height);

      const wordToShow = currentWord || DEMO_WORDS[demoIndex % DEMO_WORDS.length];
      const layout = measureWordSlots(ctx, wordToShow, perchRect, width);

      // Draw resting bees on a subtle hexagonal honeycomb lattice
      const hexStepX = width < 520 ? 52 : 62;
      const hexStepY = Math.round(hexStepX * 0.866);
      const wordCenterX = perchRect.left + perchRect.width * 0.5;
      const wordCenterY = perchRect.top + perchRect.height * 0.55;
      const wordRx = Math.max(layout.totalWidth * 0.56 + 34, 120);
      const wordRy = 48;

      let rowIdx = 0;
      for (let y = 34; y < height - 24; y += hexStepY) {
        const offsetX = rowIdx % 2 === 0 ? 0 : hexStepX * 0.5;
        for (let x = 28 + offsetX; x < width - 20; x += hexStepX) {
          // Keep the word perch airspace clear
          const nx = (x - wordCenterX) / wordRx;
          const ny = (y - wordCenterY) / wordRy;
          if (nx * nx + ny * ny < 1) continue;

          const cardAtt = computeRectAttenuation(x, y, cardRect, 0.14, 24);
          const headAtt = computeRectAttenuation(x, y, headerRect, 0.22, 24);
          const alpha = 0.55 * Math.min(cardAtt, headAtt);
          const restingAngle = ((rowIdx + Math.round(x / hexStepX)) % 2 === 0 ? -0.18 : 0.18);
          drawBeeBody(ctx, x, y, restingAngle, 0.9, 0, alpha);
        }
        rowIdx++;
      }

      // Draw spelled word already landed with resting bees perched above each letter
      ctx.save();
      ctx.font = `800 ${layout.fontSize}px "Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let i = 0; i < layout.slots.length; i++) {
        const slot = layout.slots[i];
        // Soft honey underline dot
        ctx.fillStyle = 'rgba(245, 184, 46, 0.55)';
        ctx.beginPath();
        ctx.arc(slot.x, slot.y + layout.fontSize * 0.44, 3.2, 0, Math.PI * 2);
        ctx.fill();

        // Crisp display letter
        ctx.fillStyle = '#1C2B1E';
        ctx.fillText(slot.ch, slot.x, slot.y);

        // Resting bee perched neatly above the letter
        drawBeeBody(
          ctx,
          slot.x + layout.fontSize * 0.16,
          slot.y - layout.fontSize * 0.52,
          -0.22,
          0.95,
          0,
          0.95
        );
      }
      ctx.restore();
    };

    const resizeCanvas = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      syncLayoutRects();
      rebuildGridBuckets();
      ensureBeeCount();
      repositionAssignedSlots();

      if (reducedMotion) {
        drawStaticHoneycomb();
      }
    };

    resizeCanvas();

    // Resync layout rects if the sign-in card resizes (e.g., authError toggles) or webfont finishes loading
    const handleLayoutShift = () => {
      syncLayoutRects();
      repositionAssignedSlots();
      if (reducedMotion) drawStaticHoneycomb();
    };
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleLayoutShift) : null;
    if (resizeObserver) {
      if (cardRef.current) resizeObserver.observe(cardRef.current);
      if (wordPerchRef.current) resizeObserver.observe(wordPerchRef.current);
      if (headerRef.current) resizeObserver.observe(headerRef.current);
    }
    let fontsCancelled = false;
    if (document.fonts && document.fonts.ready) {
      void document.fonts.ready.then(() => {
        if (!fontsCancelled) handleLayoutShift();
      });
    }

    // Wire imperative actions for Land button and keyboard typing
    simActionsRef.current = {
      triggerDemoLand: () => {
        const nextWord = DEMO_WORDS[demoIndex % DEMO_WORDS.length];
        demoIndex = (demoIndex + 1) % DEMO_WORDS.length;
        if (reducedMotion) {
          currentWord = nextWord;
          setActiveSpelledWord(nextWord);
          drawStaticHoneycomb();
        } else {
          // Clear any previous word first so fresh bees glide into the new word
          releaseLandedBees(true);
          assignWordToBees(nextWord, 'landing');
        }
        setSrAnnouncement(`Bees spelled ${nextWord}`);
      },
      setCustomWord: (word: string) => {
        if (reducedMotion) {
          currentWord = word;
          setActiveSpelledWord(word || DEMO_WORDS[demoIndex % DEMO_WORDS.length]);
          drawStaticHoneycomb();
        } else if (!word) {
          releaseLandedBees(true);
          mode = 'swarm';
          swarmTimer = AUTO_LAND_INTERVAL_SEC;
        } else {
          assignWordToBees(word, 'typed');
        }
      },
    };

    if (reducedMotion) {
      currentWord = DEMO_WORDS[0];
      setActiveSpelledWord(DEMO_WORDS[0]);
      drawStaticHoneycomb();
      window.addEventListener('resize', resizeCanvas);
      return () => {
        fontsCancelled = true;
        resizeObserver?.disconnect();
        window.removeEventListener('resize', resizeCanvas);
      };
    }

    // Pointer avoidance state (window-level so canvas stays pointer-events-none)
    const pointer = { x: -9999, y: -9999, active: false };

    const handlePointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        pointer.x = e.touches[0].clientX;
        pointer.y = e.touches[0].clientY;
        pointer.active = true;
      }
    };

    const handleTouchEnd = () => {
      pointer.active = false;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    window.addEventListener('blur', handlePointerLeave);
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    window.addEventListener('resize', resizeCanvas);

    // Reusable scratch buffers for 7-nearest-neighbour topological search
    const topIdx = new Int32Array(NEIGHBOUR_COUNT);
    const topDistSq = new Float64Array(NEIGHBOUR_COUNT);

    const findTopologicalNeighbours = (beeIndex: number): number => {
      const self = bees[beeIndex];
      const cx = Math.max(0, Math.min(gridCols - 1, Math.floor(self.x / CELL_SIZE)));
      const cy = Math.max(0, Math.min(gridRows - 1, Math.floor(self.y / CELL_SIZE)));

      let count = 0;
      let worstPos = 0;
      let worstDistSq = -1;
      const maxRing = Math.max(gridCols, gridRows);

      for (let ring = 0; ring <= maxRing; ring++) {
        // Early-exit: if we already have K neighbours and the closest possible point in this ring is farther
        if (count === NEIGHBOUR_COUNT && ring >= 2) {
          const minRingDist = (ring - 1) * CELL_SIZE;
          if (minRingDist * minRingDist >= worstDistSq) break;
        }

        const minY = Math.max(0, cy - ring);
        const maxY = Math.min(gridRows - 1, cy + ring);
        const minX = Math.max(0, cx - ring);
        const maxX = Math.min(gridCols - 1, cx + ring);

        for (let gy = minY; gy <= maxY; gy++) {
          for (let gx = minX; gx <= maxX; gx++) {
            if (ring > 0 && gx > minX && gx < maxX && gy > minY && gy < maxY) continue;
            const bucket = grid[gy * gridCols + gx];
            for (let k = 0; k < bucket.length; k++) {
              const otherIdx = bucket[k];
              if (otherIdx === beeIndex) continue;
              const other = bees[otherIdx];
              if (other.slotIndex !== -1) continue; // Landed bees leave the flocking graph
              const dx = other.x - self.x;
              const dy = other.y - self.y;
              const dSq = dx * dx + dy * dy;

              if (count < NEIGHBOUR_COUNT) {
                topIdx[count] = otherIdx;
                topDistSq[count] = dSq;
                if (dSq > worstDistSq) {
                  worstDistSq = dSq;
                  worstPos = count;
                }
                count++;
              } else if (dSq < worstDistSq) {
                topIdx[worstPos] = otherIdx;
                topDistSq[worstPos] = dSq;
                // Recompute worst slot among the 7
                worstDistSq = topDistSq[0];
                worstPos = 0;
                for (let m = 1; m < NEIGHBOUR_COUNT; m++) {
                  if (topDistSq[m] > worstDistSq) {
                    worstDistSq = topDistSq[m];
                    worstPos = m;
                  }
                }
              }
            }
          }
        }
      }
      return count;
    };

    let rafId = 0;
    let lastTimestamp = performance.now();
    let isPaused = document.hidden;

    const stepAndRender = (now: number) => {
      if (isPaused) return;
      rafId = window.requestAnimationFrame(stepAndRender);

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTimestamp) / 1000));
      lastTimestamp = now;
      simTime += dt;

      // Update Landing / Hold / Liftoff State Machine
      if (mode === 'swarm') {
        swarmTimer -= dt;
        if (swarmTimer <= 0) {
          const nextWord = DEMO_WORDS[demoIndex % DEMO_WORDS.length];
          demoIndex = (demoIndex + 1) % DEMO_WORDS.length;
          assignWordToBees(nextWord, 'landing');
        }
      } else if (mode === 'landing') {
        landElapsed += dt;
        let allSettled = true;
        for (let i = 0; i < bees.length; i++) {
          const b = bees[i];
          if (b.slotIndex !== -1 && Math.hypot(b.targetX - b.x, b.targetY - b.y) > 10) {
            allSettled = false;
            break;
          }
        }
        if (allSettled || landElapsed > 1.15) {
          mode = 'landed';
          holdTimer = HOLD_DURATION_SEC;
        }
      } else if (mode === 'landed') {
        holdTimer -= dt;
        if (holdTimer <= 0) {
          releaseLandedBees(true);
          mode = 'swarm';
          swarmTimer = AUTO_LAND_INTERVAL_SEC;
        }
      }

      // Populate spatial grid with active bees
      for (let i = 0; i < grid.length; i++) {
        grid[i].length = 0;
      }
      for (let i = 0; i < bees.length; i++) {
        const b = bees[i];
        const gx = Math.max(0, Math.min(gridCols - 1, Math.floor(b.x / CELL_SIZE)));
        const gy = Math.max(0, Math.min(gridRows - 1, Math.floor(b.y / CELL_SIZE)));
        grid[gy * gridCols + gx].push(i);
      }

      // Gently drifting flock center so the murmuration ripples across the viewport
      const isWordActive = mode !== 'swarm' && currentWord.length > 0;
      const wordCenterX = perchRect.left + perchRect.width * 0.5;
      const wordCenterY = perchRect.top + perchRect.height * 0.55;
      const orbitRx = Math.max(currentWordWidth * 0.5 + 84, 150);
      const orbitRy = 76;

      const flockAttractorX = width * 0.5 + Math.sin(simTime * 0.27) * width * 0.16;
      const flockAttractorY = height * 0.44 + Math.cos(simTime * 0.21) * height * 0.12;

      const sepRadius = 28;
      const minSpeed = 58;
      const maxSpeed = 162;
      const maxAccel = 340;
      const margin = 46;

      // Step every bee
      for (let i = 0; i < bees.length; i++) {
        const b = bees[i];
        b.wingPhase += dt * b.wingSpeed;

        if (b.slotIndex !== -1) {
          // Assigned letter-bee: smoothly glide into word slot and hover gently
          const bobY = Math.sin(simTime * 3.1 + b.bobPhase) * 2.2 * b.landProgress;
          const dx = b.targetX - b.x;
          const dy = b.targetY + bobY - b.y;
          const dist = Math.hypot(dx, dy);

          // Spring-damped glide
          const springK = 14.5;
          const damping = 0.82;
          b.vx = (b.vx + dx * springK * dt) * Math.pow(damping, dt * 60);
          b.vy = (b.vy + dy * springK * dt) * Math.pow(damping, dt * 60);

          // Subtle gentle breeze if pointer brushes near a landed letter
          if (pointer.active) {
            const pdx = b.x - pointer.x;
            const pdy = b.y - pointer.y;
            const pDist = Math.hypot(pdx, pdy);
            if (pDist > 1 && pDist < POINTER_AVOID_RADIUS * 0.85) {
              const push = (1 - pDist / (POINTER_AVOID_RADIUS * 0.85)) * 28;
              b.vx += (pdx / pDist) * push * dt * 10;
              b.vy += (pdy / pDist) * push * dt * 10;
            }
          }

          b.x += b.vx * dt;
          b.y += b.vy * dt;

          const nearTarget = dist < 56 ? 1 - dist / 56 : 0;
          const targetProgress = Math.max(0.12, Math.min(1, nearTarget * 1.15));
          b.landProgress += (targetProgress - b.landProgress) * Math.min(1, dt * 7.5);

          // Smoothly rotate toward a playful resting perch angle (-0.2 rad) as it settles
          const flightAngle = Math.atan2(b.vy, b.vx);
          const restAngle = -0.22 + Math.sin(simTime * 2.4 + b.bobPhase) * 0.08;
          const desiredAngle =
            b.landProgress > 0.65 ? restAngle : flightAngle;
          const angleDiff = Math.atan2(
            Math.sin(desiredAngle - b.angle),
            Math.cos(desiredAngle - b.angle)
          );
          b.angle += angleDiff * Math.min(1, dt * 9);
          continue;
        }

        // Free-flying bee: decay any residual landProgress back to 0
        if (b.landProgress > 0.005) {
          b.landProgress *= Math.pow(0.84, dt * 60);
        } else {
          b.landProgress = 0;
        }

        const nCount = findTopologicalNeighbours(i);
        let sepX = 0;
        let sepY = 0;
        let aliX = 0;
        let aliY = 0;
        let cohX = 0;
        let cohY = 0;

        for (let k = 0; k < nCount; k++) {
          const other = bees[topIdx[k]];
          const dSq = topDistSq[k];
          const dist = Math.sqrt(dSq) || 0.001;

          aliX += other.vx;
          aliY += other.vy;
          cohX += other.x;
          cohY += other.y;

          if (dist < sepRadius) {
            const strength = (sepRadius - dist) / sepRadius;
            sepX += ((b.x - other.x) / dist) * strength;
            sepY += ((b.y - other.y) / dist) * strength;
          }
        }

        let ax = 0;
        let ay = 0;

        if (nCount > 0) {
          // Alignment (creates rippling murmuration turns)
          aliX /= nCount;
          aliY /= nCount;
          ax += (aliX - b.vx) * 1.45;
          ay += (aliY - b.vy) * 1.45;

          // Cohesion (keeps flock unified)
          cohX = cohX / nCount - b.x;
          cohY = cohY / nCount - b.y;
          ax += cohX * 0.72;
          ay += cohY * 0.72;

          // Separation (prevents clumping)
          ax += sepX * 265;
          ay += sepY * 265;
        }

        if (isWordActive) {
          // Non-letter bees orbit loosely around the landed word
          const rx = b.x - wordCenterX;
          const ry = b.y - wordCenterY;
          const normDist = Math.hypot(rx / orbitRx, ry / orbitRy) || 0.001;

          // Radial spring toward ellipse perimeter (~1.05..1.35)
          const radialDelta = 1.15 - normDist;
          ax += (rx / orbitRx) * radialDelta * 130;
          ay += (ry / orbitRy) * radialDelta * 130;

          // Gentle counterclockwise tangential swirl
          const tangentX = -(ry / orbitRy);
          const tangentY = rx / orbitRx;
          ax += tangentX * 88;
          ay += tangentY * 88;
        } else {
          // Soft pull toward drifting screen centre so the flock stays gracefully in view
          const toCx = flockAttractorX - b.x;
          const toCy = flockAttractorY - b.y;
          ax += toCx * 0.34;
          ay += toCy * 0.34;

          // Subtle wave curl so turns ripple organically through the cloud
          const wave = Math.sin(b.x * 0.0055 + simTime * 0.9) + Math.cos(b.y * 0.006 - simTime * 0.7);
          ax += Math.cos(wave) * 28;
          ay += Math.sin(wave) * 28;
        }

        // Soft edge containment
        if (b.x < margin) ax += (margin - b.x) * 6.5;
        else if (b.x > width - margin) ax -= (b.x - (width - margin)) * 6.5;
        if (b.y < margin) ay += (margin - b.y) * 6.5;
        else if (b.y > height - margin) ay -= (b.y - (height - margin)) * 6.5;

        // Pointer avoidance within ~80px
        if (pointer.active) {
          const pdx = b.x - pointer.x;
          const pdy = b.y - pointer.y;
          const pDist = Math.hypot(pdx, pdy);
          if (pDist > 0.5 && pDist < POINTER_AVOID_RADIUS) {
            const factor = 1 - pDist / POINTER_AVOID_RADIUS;
            const force = factor * factor * 560;
            ax += (pdx / pDist) * force;
            ay += (pdy / pDist) * force;
          }
        }

        // Clamp acceleration for fluid organic turning
        const aMag = Math.hypot(ax, ay);
        if (aMag > maxAccel) {
          ax = (ax / aMag) * maxAccel;
          ay = (ay / aMag) * maxAccel;
        }

        b.vx += ax * dt;
        b.vy += ay * dt;

        // Clamp speed
        const speed = Math.hypot(b.vx, b.vy) || 1;
        if (speed < minSpeed) {
          b.vx = (b.vx / speed) * minSpeed;
          b.vy = (b.vy / speed) * minSpeed;
        } else if (speed > maxSpeed) {
          b.vx = (b.vx / speed) * maxSpeed;
          b.vy = (b.vy / speed) * maxSpeed;
        }

        b.x += b.vx * dt;
        b.y += b.vy * dt;

        // Smooth heading angle
        const targetAngle = Math.atan2(b.vy, b.vx);
        const diff = Math.atan2(Math.sin(targetAngle - b.angle), Math.cos(targetAngle - b.angle));
        b.angle += diff * Math.min(1, dt * 10);
      }

      // Render frame
      ctx.clearRect(0, 0, width, height);

      // Pass 1: Free-flying bees (and subtle ambient carried letters)
      for (let i = 0; i < bees.length; i++) {
        const b = bees[i];
        if (b.slotIndex !== -1) continue;

        const cardAtt = computeRectAttenuation(b.x, b.y, cardRect, 0.16, 28);
        const headAtt = computeRectAttenuation(b.x, b.y, headerRect, 0.28, 24);
        const alpha = 0.88 * Math.min(cardAtt, headAtt);
        const wingFlap = Math.sin(b.wingPhase);

        drawBeeBody(ctx, b.x, b.y, b.angle, b.scale, wingFlap, alpha);

        if (b.letter) {
          ctx.save();
          ctx.globalAlpha = alpha * 0.82;
          ctx.font = '700 10px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          // Small soft pollen drop carrying the letter
          ctx.fillStyle = 'rgba(254, 245, 223, 0.9)';
          ctx.beginPath();
          ctx.arc(b.x, b.y + 10.5, 6.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#1C2B1E';
          ctx.fillText(b.letter, b.x, b.y + 10.8);
          ctx.restore();
        }
      }

      // Pass 2: Landed / landing letter-bees rendered crisply above the sign-in card
      for (let i = 0; i < bees.length; i++) {
        const b = bees[i];
        if (b.slotIndex === -1 || !b.letter) continue;

        const p = b.landProgress;
        const eased = p * p * (3 - 2 * p);
        const letterSize = 11 + (currentFontSize - 11) * eased;
        const wingFlap = Math.sin(b.wingPhase);

        // Soft honey pollen dot beneath each landed letter
        if (eased > 0.2) {
          ctx.save();
          ctx.globalAlpha = eased * 0.65;
          ctx.fillStyle = '#F5B82E';
          ctx.beginPath();
          ctx.arc(b.x, b.y + letterSize * 0.46, 3.1 * eased, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Display letter scaling smoothly into place
        ctx.save();
        ctx.globalAlpha = 0.72 + 0.28 * eased;
        ctx.font = `800 ${letterSize.toFixed(1)}px "Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#1C2B1E';
        ctx.fillText(b.letter, b.x, b.y);
        ctx.restore();

        // The bee glides up to perch playfully on the upper-right corner of its letter
        const beeOffsetX = eased * (letterSize * 0.16);
        const beeOffsetY = -eased * (letterSize * 0.54) + (1 - eased) * -10;
        drawBeeBody(
          ctx,
          b.x + beeOffsetX,
          b.y + beeOffsetY,
          b.angle,
          b.scale * (0.95 + 0.08 * eased),
          wingFlap,
          0.96
        );
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        isPaused = true;
        window.cancelAnimationFrame(rafId);
      } else {
        isPaused = false;
        lastTimestamp = performance.now();
        rafId = window.requestAnimationFrame(stepAndRender);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    if (!isPaused) {
      lastTimestamp = performance.now();
      rafId = window.requestAnimationFrame(stepAndRender);
    }

    return () => {
      fontsCancelled = true;
      resizeObserver?.disconnect();
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('blur', handlePointerLeave);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [reducedMotion]);

  // Keyboard listener: type a-z (max 12 chars) to spell with the swarm; Backspace removes; Escape releases
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.tagName === 'SELECT' ||
          active.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        const hadWord = typedWordRef.current.length > 0;
        typedWordRef.current = '';
        setTypedWord('');
        simActionsRef.current.setCustomWord('');
        if (hadWord) {
          setSrAnnouncement('Bees released back to the swarm');
        }
        return;
      }

      if (e.key === 'Backspace') {
        if (!typedWordRef.current) return;
        e.preventDefault();
        const next = typedWordRef.current.slice(0, -1);
        typedWordRef.current = next;
        setTypedWord(next);
        simActionsRef.current.setCustomWord(next);
        setSrAnnouncement(next ? `Spelling ${next}` : 'Bees released back to the swarm');
        return;
      }

      if (/^[a-zA-Z]$/.test(e.key)) {
        if (typedWordRef.current.length >= MAX_TYPED_LENGTH) return;
        const next = typedWordRef.current + e.key.toLowerCase();
        typedWordRef.current = next;
        setTypedWord(next);
        simActionsRef.current.setCustomWord(next);
        setSrAnnouncement(`Spelling ${next}`);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleLandClick = useCallback(() => {
    typedWordRef.current = '';
    setTypedWord('');
    simActionsRef.current.triggerDemoLand();
  }, []);

  const handleReleaseTyped = useCallback(() => {
    typedWordRef.current = '';
    setTypedWord('');
    simActionsRef.current.setCustomWord('');
    setSrAnnouncement('Bees released back to the swarm');
  }, []);

  return (
    <div className="relative min-h-dvh w-full overflow-hidden bg-[#FBFDF7] text-[#1C2B1E] flex flex-col justify-between selection:bg-[#F5B82E]/30">
      {/* Full-viewport murmuration canvas behind content */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 z-0 w-full h-full pointer-events-none"
      />

      {/* Screen-reader announcement for interactive spelling / Land */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {srAnnouncement}
      </div>

      {/* Top Header: Title + One-Line Subtitle */}
      <header
        ref={headerRef}
        className="relative z-10 w-full max-w-xl mx-auto px-5 pt-10 sm:pt-14 text-center"
      >
        <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#1C2B1E] text-balance">
          MeadowBee
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-[#516354] leading-relaxed text-balance">
          Spelling practice for our family, one honeyed word at a time.
        </p>
      </header>

      {/* Main Stage: Word Landing Airspace + Centered Sign-in Card */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-4">
        {/* Reserved airspace directly above the sign-in card where letter-bees land */}
        <div
          ref={wordPerchRef}
          aria-hidden="true"
          className="w-full max-w-2xl h-24 sm:h-28 mb-4 sm:mb-6 flex items-center justify-center pointer-events-none"
        />

        {/* Centered Sign-in Card */}
        <div
          ref={cardRef}
          className="w-full max-w-sm bg-white/95 backdrop-blur-[2px] border border-[#DCE5D5] rounded-3xl p-6 sm:p-7 shadow-[0_8px_30px_rgba(28,43,30,0.05)] text-center"
        >
          <button
            type="button"
            onClick={onSignIn}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-[#1C2B1E] text-white text-sm font-semibold hover:bg-[#2E4632] active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A7D4F]"
          >
            <Cloud className="w-4 h-4 text-[#F5B82E] shrink-0" aria-hidden="true" />
            <span>Sign in with Google</span>
          </button>

          <p className="mt-3.5 text-xs text-[#516354] leading-relaxed">
            Invite-only. Ask the family admin if you can&apos;t get in.
          </p>

          {authError && (
            <p role="alert" className="mt-3 text-xs font-medium text-[#B4432E] leading-relaxed">
              {authError}
            </p>
          )}
        </div>

        {/* Quiet Swarm Interaction Controls below card (touch-friendly >= 44px) */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handleLandClick}
            aria-label={
              activeSpelledWord
                ? `Land another word with the bees (currently ${activeSpelledWord})`
                : 'Land a word with the bees'
            }
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-white/85 border border-[#DCE5D5] text-xs font-semibold text-[#1C2B1E] hover:bg-[#FEF5DF] hover:border-[#F5B82E] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A7D4F]"
          >
            <Flower2 className="w-3.5 h-3.5 text-[#2A7D4F] shrink-0" aria-hidden="true" />
            <span>Land</span>
          </button>

          {typedWord && (
            <button
              type="button"
              onClick={handleReleaseTyped}
              className="inline-flex items-center gap-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-white/85 border border-[#DCE5D5] text-xs font-medium text-[#516354] hover:text-[#1C2B1E] hover:bg-[#F2F6EC] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A7D4F]"
            >
              <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Release</span>
            </button>
          )}
        </div>

        <p className="hidden sm:block mt-2 text-[11px] text-[#516354]">
          {typedWord ? 'Backspace to edit · Esc to release' : 'Type any word to spell with the swarm'}
        </p>
      </main>

      {/* Tiny Footer */}
      <footer className="relative z-10 w-full px-4 py-4 pb-safe text-center">
        <p className="text-[11px] text-[#516354]">
          Word clues from Merriam-Webster&apos;s dictionaries.
        </p>
      </footer>
    </div>
  );
}

export default LandingPage;
