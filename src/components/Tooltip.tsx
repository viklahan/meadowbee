import React from 'react';

interface TooltipProps {
  content: string;
  children: React.ReactNode;
  position?: 'top' | 'bottom';
  className?: string;
}

/**
 * Accessible, compositor-only meadow tooltip that reveals cleanly on hover and keyboard focus.
 */
export const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  position = 'top',
  className = '',
}) => {
  const posClasses =
    position === 'bottom'
      ? 'top-full mt-2 left-1/2 -translate-x-1/2'
      : 'bottom-full mb-2 left-1/2 -translate-x-1/2';

  const arrowClasses =
    position === 'bottom'
      ? '-top-1 left-1/2 -translate-x-1/2 border-t border-l'
      : '-bottom-1 left-1/2 -translate-x-1/2 border-b border-r';

  return (
    <span className={`relative inline-flex group/tip ${className}`}>
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none absolute z-50 ${posClasses} w-max max-w-[230px] rounded-xl bg-[#1C2B1E] text-[#FBFDF7] border border-[#2F4633] px-3 py-1.5 text-[11px] font-medium leading-snug text-center shadow-lg opacity-0 scale-95 transition-all duration-150 group-hover/tip:opacity-100 group-hover/tip:scale-100 group-focus-within/tip:opacity-100 group-focus-within/tip:scale-100`}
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
