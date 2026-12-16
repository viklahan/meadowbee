import React, { useEffect, useRef, useState } from 'react';
import { HelpCircle } from 'lucide-react';

interface TooltipProps {
  content: string;
  children: React.ReactNode;
  position?: 'top' | 'bottom';
  align?: 'center' | 'left' | 'right';
  className?: string;
}

/**
 * Accessible, compositor-only meadow tooltip that reveals cleanly on hover and keyboard focus.
 * Supports viewport-safe horizontal alignment (left / center / right).
 */
export const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  position = 'top',
  align = 'center',
  className = '',
}) => {
  const horizClasses =
    align === 'right'
      ? 'right-0'
      : align === 'left'
      ? 'left-0'
      : 'left-1/2 -translate-x-1/2';

  const posClasses =
    position === 'bottom' ? `top-full mt-2 ${horizClasses}` : `bottom-full mb-2 ${horizClasses}`;

  const arrowHorizClasses =
    align === 'right'
      ? 'right-3.5'
      : align === 'left'
      ? 'left-3.5'
      : 'left-1/2 -translate-x-1/2';

  const arrowClasses =
    position === 'bottom'
      ? `-top-1 ${arrowHorizClasses} border-t border-l`
      : `-bottom-1 ${arrowHorizClasses} border-b border-r`;

  return (
    <span className={`relative inline-flex group/tip ${className}`}>
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none absolute z-50 ${posClasses} w-max max-w-[240px] rounded-xl bg-[#1C2B1E] text-[#FBFDF7] border border-[#2F4633] px-3 py-1.5 text-[11px] font-medium leading-snug text-center shadow-lg opacity-0 scale-95 transition-all duration-150 group-hover/tip:opacity-100 group-hover/tip:scale-100 group-focus-within/tip:opacity-100 group-focus-within/tip:scale-100`}
      >
        {content}
        <span
          aria-hidden="true"
          className={`absolute w-2 h-2 bg-[#1C2B1E] border-[#2F4633] rotate-45 ${arrowClasses}`}
        />
      </span>
    </span>
  );
};

interface HelpTipProps {
  text: string;
  label?: string;
  position?: 'top' | 'bottom';
  align?: 'center' | 'left' | 'right';
}

/**
 * Tap- and hover-friendly inline `?` help popover designed for both desktop mice and mobile touchscreens.
 */
export const HelpTip: React.FC<HelpTipProps> = ({
  text,
  label = 'More help',
  position = 'top',
  align = 'center',
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [open]);

  const horizClasses =
    align === 'right'
      ? 'right-0'
      : align === 'left'
      ? 'left-0'
      : 'left-1/2 -translate-x-1/2';

  const posClasses =
    position === 'bottom' ? `top-full mt-2 ${horizClasses}` : `bottom-full mb-2 ${horizClasses}`;

  return (
    <span ref={rootRef} className="relative inline-flex items-center group/helptip">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="w-6 h-6 rounded-full inline-flex items-center justify-center text-[#516354] hover:text-[#2A7D4F] hover:bg-[#E8F5EC] transition-colors cursor-pointer"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      <span
        role="tooltip"
        className={`absolute z-50 ${posClasses} w-60 rounded-xl bg-[#1C2B1E] text-[#FBFDF7] border border-[#2F4633] px-3.5 py-2.5 text-[11px] font-medium leading-relaxed text-left shadow-xl transition-all duration-150 ${
          open
            ? 'opacity-100 scale-100 pointer-events-auto'
            : 'opacity-0 scale-95 pointer-events-none group-hover/helptip:opacity-100 group-hover/helptip:scale-100 group-focus-within/helptip:opacity-100 group-focus-within/helptip:scale-100'
        }`}
      >
        {text}
      </span>
    </span>
  );
};
