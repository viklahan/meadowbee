import { useCallback, useEffect, useRef, useState } from 'react';

export const SCRIPPS_REGULAR_SECONDS = 120;
export const SCRIPPS_FINISH_SECONDS = 30;
export const SCRIPPS_TOTAL_SECONDS = SCRIPPS_REGULAR_SECONDS + SCRIPPS_FINISH_SECONDS;

export type ScrippsClockPhase = 'regular' | 'finish' | 'expired';

export interface ScrippsClockState {
  phase: ScrippsClockPhase;
  /** Seconds displayed on the stage clock (2:00→0:01 during Regular Time, 0:30→0:01 during Finish Time, 0:00 when expired). */
  displaySeconds: number;
  /** Formatted MM:SS string for the current phase. */
  displayFormatted: string;
  /** Total remaining seconds across the full 2:30 clock (150→0). */
  totalRemaining: number;
  /** Official Scripps rule: pronouncer questions/clues are locked during the final 0:30 Finish Time. */
  cluesLocked: boolean;
  /** 1.0 → 0.0 ratio for the active phase bar. */
  progressRatio: number;
  /** Short plain-language phase label. */
  phaseLabel: string;
}

export function formatClockMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function getScrippsClockState(totalRemainingSeconds: number): ScrippsClockState {
  const clamped = Math.max(0, Math.min(SCRIPPS_TOTAL_SECONDS, Math.floor(totalRemainingSeconds)));
  if (clamped <= 0) {
    return {
      phase: 'expired',
      displaySeconds: 0,
      displayFormatted: '0:00',
      totalRemaining: 0,
      cluesLocked: true,
      progressRatio: 0,
      phaseLabel: 'Time Up',
    };
  }
  if (clamped <= SCRIPPS_FINISH_SECONDS) {
    return {
      phase: 'finish',
      displaySeconds: clamped,
      displayFormatted: formatClockMmSs(clamped),
      totalRemaining: clamped,
      cluesLocked: true,
      progressRatio: clamped / SCRIPPS_FINISH_SECONDS,
      phaseLabel: 'Finish Time',
    };
  }
  const regularLeft = clamped - SCRIPPS_FINISH_SECONDS;
  return {
    phase: 'regular',
    displaySeconds: regularLeft,
    displayFormatted: formatClockMmSs(regularLeft),
    totalRemaining: clamped,
    cluesLocked: false,
    progressRatio: regularLeft / SCRIPPS_REGULAR_SECONDS,
    phaseLabel: 'Regular Time',
  };
}

export interface UseScrippsClockOptions {
  enabled: boolean;
  paused?: boolean;
  /** Change this value whenever a new word/turn starts to reset the 2:00 + 0:30 clock. */
  resetKey: string | number;
  onEnterFinishTime?: () => void;
  onExpire?: () => void;
}

export interface UseScrippsClockResult extends ScrippsClockState {
  reset: () => void;
}

export function useScrippsClock(options: UseScrippsClockOptions): UseScrippsClockResult {
  const { enabled, paused = false, resetKey, onEnterFinishTime, onExpire } = options;
  const [totalRemaining, setTotalRemaining] = useState(SCRIPPS_TOTAL_SECONDS);

  const onFinishRef = useRef(onEnterFinishTime);
  const onExpireRef = useRef(onExpire);
  const finishFiredRef = useRef(false);
  const expireFiredRef = useRef(false);

  useEffect(() => {
    onFinishRef.current = onEnterFinishTime;
  }, [onEnterFinishTime]);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  const reset = useCallback(() => {
    finishFiredRef.current = false;
    expireFiredRef.current = false;
    setTotalRemaining(SCRIPPS_TOTAL_SECONDS);
  }, []);

  useEffect(() => {
    reset();
  }, [resetKey, enabled, reset]);

  useEffect(() => {
    if (!enabled || paused || totalRemaining <= 0) return;
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.querySelector('[aria-modal="true"]')) {
        return;
      }
      setTotalRemaining((prev) => {
        if (prev <= 0) return 0;
        const next = prev - 1;
        if (prev > SCRIPPS_FINISH_SECONDS && next <= SCRIPPS_FINISH_SECONDS && !finishFiredRef.current) {
          finishFiredRef.current = true;
          window.setTimeout(() => {
            onFinishRef.current?.();
          }, 0);
        }
        if (next <= 0 && !expireFiredRef.current) {
          expireFiredRef.current = true;
          window.setTimeout(() => {
            onExpireRef.current?.();
          }, 0);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [enabled, paused, totalRemaining]);

  const state = getScrippsClockState(totalRemaining);
  return { ...state, reset };
}
