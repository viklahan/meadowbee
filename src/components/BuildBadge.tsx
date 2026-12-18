import React from 'react';

interface BuildBadgeProps {
  /** 'corner' floats subtly in the bottom-right corner on desktop; 'inline' fits cleanly inside a footer. */
  variant?: 'corner' | 'inline';
  className?: string;
}

export const BuildBadge: React.FC<BuildBadgeProps> = ({ variant = 'corner', className = '' }) => {
  const info =
    typeof __MEADOWBEE_BUILD__ !== 'undefined'
      ? __MEADOWBEE_BUILD__
      : { number: 0, stamp: '', builtAt: '', shortSha: '' };

  // Only show once at least one successful build has been recorded
  if (!info.number) return null;

  const suffix = info.shortSha ? ` · ${info.shortSha}` : info.stamp ? ` · ${info.stamp}` : '';
  const label = `Build #${info.number}${suffix}`;
  const title = info.builtAt ? `MeadowBee ${label} (built ${info.builtAt})` : `MeadowBee ${label}`;

  if (variant === 'inline') {
    return (
      <span
        title={title}
        className={`font-mono text-[10px] tabular-nums text-[#516354]/75 dark:text-[#A9BBA8]/70 print:hidden ${className}`}
      >
        {label}
      </span>
    );
  }

  return (
    <div
      aria-label={label}
      title={title}
      className={`fixed bottom-1.5 right-3 z-30 hidden md:block pointer-events-none select-none font-mono text-[10px] tabular-nums text-[#516354]/70 dark:text-[#A9BBA8]/60 bg-[#FBFDF7]/75 dark:bg-[#111A14]/75 backdrop-blur-[2px] px-2 py-0.5 rounded-md border border-[#DCE5D5]/60 dark:border-[#2D4234]/60 print:hidden ${className}`}
    >
      {label}
    </div>
  );
};
