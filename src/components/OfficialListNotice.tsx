import React from 'react';
import { useFamily } from '../context/FamilyContext';
import { OFFICIAL_LIST_YEAR } from '../data/officialList';
import { useWordBank } from '../hooks/useWordBank';

/**
 * Explains why the official list isn't showing. Renders nothing when it's loaded.
 * The email is shown so the parent can send it to the family admin to be invited.
 */
export const OfficialListNotice: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { status } = useWordBank();
  const { user } = useFamily();
  if (status === 'not-listed') {
    return (
      <p className={`text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed ${className}`}>
        The official {OFFICIAL_LIST_YEAR} <em>Words of the Champions</em> list is invite-only. To get it, ask the
        family admin to add <strong className="break-all">{user?.email ?? 'your sign-in email'}</strong>, then sign out
        and back in.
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
