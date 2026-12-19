import React from 'react';

/**
 * Marks an example sentence MeadowBee made up from a template (no dictionary sentence was
 * available), so it isn't mistaken for a dictionary example (V, 2026-12-19).
 */
export const PracticeSentenceTag: React.FC<{ show: boolean }> = ({ show }) =>
  show ? (
    <span
      title="No dictionary example was available, so MeadowBee made up this practice sentence."
      className="ml-1.5 not-italic text-[10px] font-semibold uppercase tracking-wide text-[#7B8B7D] dark:text-[#8CA38D]"
    >
      practice sentence
    </span>
  ) : null;
