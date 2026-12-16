import React, { useCallback, useId, useLayoutEffect, useRef, useState } from 'react';

interface TooltipProps {
  content: string;
  children: React.ReactNode;
  position?: 'top' | 'bottom';
  className?: string;
}

const EDGE_GAP = 8;

/**
 * Accessible meadow tooltip: shows on hover, keyboard focus and touch (tap), clamps
 * itself inside the viewport so it never clips off a phone/tablet edge, and is linked
 * to its trigger with aria-describedby for screen readers.
 */
export const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  position = 'top',
  className = '',
}) => {
  const id = useId();
  const bubbleRef = useRef<HTMLSpanElement | null>(null);
  const [shift, setShift] = useState(0);
  const shiftRef = useRef(0);

  // Nudge horizontally so the bubble stays on screen. Runs on mount/resize too, not just
  // on hover: a hidden (visibility:hidden) bubble still takes part in layout, so an
  // unclamped one near the edge makes the whole page scroll sideways on phones.
  const clampToViewport = useCallback(() => {
    const el = bubbleRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const naturalLeft = rect.left - shiftRef.current;
    const naturalRight = rect.right - shiftRef.current;
    let next = 0;
    if (naturalLeft < EDGE_GAP) next = EDGE_GAP - naturalLeft;
    else if (naturalRight > document.documentElement.clientWidth - EDGE_GAP) next = document.documentElement.clientWidth - EDGE_GAP - naturalRight;
    if (next !== shiftRef.current) {
      shiftRef.current = next;
      setShift(next);
    }
  }, []);

  useLayoutEffect(() => {
    clampToViewport();
    window.addEventListener('resize', clampToViewport);
    return () => window.removeEventListener('resize', clampToViewport);
  }, [clampToViewport, content]);

  const posClasses =
    position === 'bottom' ? 'top-full mt-2 left-1/2' : 'bottom-full mb-2 left-1/2';

  const arrowClasses =
    position === 'bottom' ? '-top-1 border-t border-l' : '-bottom-1 border-b border-r';

  // Attach aria-describedby to the trigger when it's a single element.
  const trigger = React.isValidElement<{ 'aria-describedby'?: string }>(children)
    ? React.cloneElement(children, {
        'aria-describedby': [children.props['aria-describedby'], id].filter(Boolean).join(' '),
      })
    : children;

  return (
    <span
      className={`relative inline-flex group/tip ${className}`}
      onPointerEnter={clampToViewport}
      onFocus={clampToViewport}
    >
      {trigger}
      <span
        ref={bubbleRef}
        id={id}
        role="tooltip"
        style={{ transform: `translateX(calc(-50% + ${shift}px))` }}
        className={`pointer-events-none absolute z-50 ${posClasses} w-max max-w-[min(230px,calc(100vw-16px))] rounded-xl bg-[#1C2B1E] text-[#FBFDF7] border border-[#2F4633] px-3 py-1.5 text-[11px] font-medium leading-snug text-center shadow-lg invisible opacity-0 transition-[opacity,visibility] duration-150 group-hover/tip:visible group-hover/tip:opacity-100 group-has-[:focus-visible]/tip:visible group-has-[:focus-visible]/tip:opacity-100`}
      >
        {content}
        <span
          aria-hidden="true"
          style={{ left: `calc(50% - ${shift}px)` }}
          className={`absolute w-2 h-2 -translate-x-1/2 bg-[#1C2B1E] border-[#2F4633] rotate-45 ${arrowClasses}`}
        />
      </span>
    </span>
  );
};
