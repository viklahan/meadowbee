import React from 'react';
import { OFFICIAL_LIST_YEAR } from '../data/officialList';
import { useWordBank } from '../hooks/useWordBank';

/**
 * Explains why the official list isn't showing. Renders nothing when it's loaded.
 */
export const OfficialListNotice: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { status } = useWordBank();
  if (status === 'not-listed') {
    return (
      <p className={`text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed ${className}`}>
        The official {OFFICIAL_LIST_YEAR} <em>Words of the Champions</em> list is available to anyone signed in with a
        verified Google account. Sign out and sign back in with Google to load it.
      </p>
    );
  }
  if (status === 'offline') {
    return (
      <p className={`text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed ${className}`}>
        Couldn&apos;t load the official {OFFICIAL_LIST_YEAR} list right now, and this device has no saved copy yet.
        Practising with the hand-written words until you&apos;re back online.
      </p>
    );
  }
  return null;
};
