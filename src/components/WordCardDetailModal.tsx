import React, { useEffect, useMemo, useState } from 'react';
import { Check, Pencil, RotateCcw, Star, X } from 'lucide-react';
import type { PracticeMode, WordEntry } from '../types';
import { useFamily } from '../context/FamilyContext';
import { useWordBank } from '../hooks/useWordBank';
import { getWordById, WORD_BANK } from '../data/wordBank';
import { TIER_META } from '../data/badgesAndRanks';
import { asmrAudio } from '../utils/asmrAudio';
import { WordCluePanel } from './WordCluePanel';
import { MemoryTrickCard } from './MemoryTrickCard';
import { Tooltip } from './Tooltip';
import { drawFreshRandomWords } from '../utils/wordShuffle';
import wordbankCardBotanicalImg from '../assets/images/wordbank_card_botanical_1797802871436.jpg';

interface WordEditDraft {
  partOfSpeech: string;
  pronunciation: string;
  syllables: string;
  origin: string;
  definition: string;
  sentence: string;
  wordHistory: string;
}

function createDraftFromEntry(entry: WordEntry): WordEditDraft {
  return {
    partOfSpeech: entry.partOfSpeech || '',
    pronunciation: entry.pronunciation || '',
    syllables: entry.syllables || '',
    origin: entry.origin || '',
    definition: entry.definition || '',
    sentence: entry.sentence || '',
    wordHistory: entry.wordHistory || '',
  };
}

interface WordCardDetailModalProps {
  wordId: string;
  fallbackEntry?: WordEntry | null;
  startInEditMode?: boolean;
  showMemoryTrick?: boolean;
  showFocusButton?: boolean;
  practiceNeighbors?: WordEntry[];
  onPracticeWord?: (mode: PracticeMode, words: WordEntry[]) => void;
  onClose: () => void;
}

export const WordCardDetailModal: React.FC<WordCardDetailModalProps> = ({
  wordId,
  fallbackEntry = null,
  startInEditMode = false,
  showMemoryTrick = false,
  showFocusButton = true,
  practiceNeighbors,
  onPracticeWord,
  onClose,
}) => {
  const {
    user,
    activeChild,
    toggleFocusWord,
    wordOverrides,
    saveWordOverride,
    resetWordOverride,
  } = useFamily();
  const { version: wordBankVersion } = useWordBank();

  const entry = useMemo(() => {
    void wordBankVersion;
    return getWordById(wordId) ?? fallbackEntry;
  }, [wordId, fallbackEntry, wordBankVersion]);

  const [isEditing, setIsEditing] = useState(startInEditMode);
  const [editDraft, setEditDraft] = useState<WordEditDraft | null>(() =>
    startInEditMode && entry ? createDraftFromEntry(entry) : null
  );
  const [savingEdit, setSavingEdit] = useState(false);
  const [editFeedback, setEditFeedback] = useState<string | null>(null);
  const [headerBgFailed, setHeaderBgFailed] = useState(false);

  useEffect(() => {
    if (startInEditMode && entry) {
      setEditDraft(createDraftFromEntry(entry));
      setIsEditing(true);
    } else {
      setIsEditing(false);
      setEditDraft(null);
    }
    setEditFeedback(null);
  }, [wordId, startInEditMode]);

  useEffect(() => {
    if (!editFeedback) return;
    const t = window.setTimeout(() => setEditFeedback(null), 3200);
    return () => window.clearTimeout(t);
  }, [editFeedback]);

  if (!entry) return null;

  const isEdited = Boolean(wordOverrides[entry.id]);
  const isStarred = activeChild.focusWordIds.includes(entry.id);
  const tierMeta = TIER_META[entry.tier];

  const handleStartEdit = () => {
    asmrAudio.playWoodTap(2);
    setEditDraft(createDraftFromEntry(entry));
    setIsEditing(true);
    setEditFeedback(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDraft || savingEdit) return;
    setSavingEdit(true);
    try {
      await saveWordOverride({
        wordId: entry.id,
        word: entry.word,
        partOfSpeech: editDraft.partOfSpeech,
        pronunciation: editDraft.pronunciation,
        syllables: editDraft.syllables,
        origin: editDraft.origin,
        definition: editDraft.definition,
        sentence: editDraft.sentence,
        wordHistory: editDraft.wordHistory,
      });
      asmrAudio.playSuccessChime(2);
      setIsEditing(false);
      setEditDraft(null);
      setEditFeedback(
        user
          ? `Saved to your parent account (${user.email || 'Cloud Sync'}).`
          : 'Saved on this device. Sign in to your parent account to sync across devices.'
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleResetToDefault = async () => {
    if (savingEdit) return;
    setSavingEdit(true);
    try {
      await resetWordOverride(entry.id);
      asmrAudio.playWoodTap(1);
      setIsEditing(false);
      setEditDraft(null);
      setEditFeedback('Restored original dictionary entry.');
    } finally {
      setSavingEdit(false);
    }
  };

  const buildPracticeBatch = () => {
    const pool = practiceNeighbors && practiceNeighbors.length > 0 ? practiceNeighbors : WORD_BANK;
    const candidates = pool.filter((w) => w.tier === entry.tier && w.id !== entry.id);
    const neighbors = drawFreshRandomWords(candidates, 4, {
      poolKey: `wordcard_neighbors:${entry.tier}`,
    });
    return [entry, ...neighbors];
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Word card for ${entry.word}`}
      className="fixed inset-0 z-50 bg-[#1C2B1E]/45 dark:bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl max-w-2xl w-full shadow-xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Soft botanical & transparent word-print header band */}
        <div className="relative overflow-hidden rounded-t-3xl px-5 pt-5 pb-4 sm:px-7 sm:pt-7 sm:pb-5 border-b border-[#EDF3E7] dark:border-[#24362A]">
          {!headerBgFailed && (
            <img
              src={wordbankCardBotanicalImg}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              onError={() => setHeaderBgFailed(true)}
              className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-[0.38] dark:opacity-[0.07]"
            />
          )}
          {!isEditing && (
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute inset-0 overflow-hidden flex items-center justify-end pr-6"
            >
              <span className="-rotate-[6deg] font-serif italic font-bold tracking-[-0.03em] leading-none whitespace-nowrap text-[3.5rem] sm:text-[4.5rem] text-[#2A7D4F]/[0.065] dark:text-[#6EE7B7]/[0.06]">
                {entry.word}
              </span>
            </div>
          )}

          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-medium text-[#516354] dark:text-[#A9BBA8] mb-0.5">
                {tierMeta.label} · List #{entry.listNumber} · +{tierMeta.basePoints} pts
                {isEdited ? ' · Edited for your family' : ''}
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0] break-words">
                {entry.word}
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!isEditing && (
                <Tooltip content="Edit definition, sentence, word history, or pronunciation">
                  <button
                    type="button"
                    onClick={handleStartEdit}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit Card</span>
                  </button>
                </Tooltip>
              )}
              <button
                type="button"
                aria-label="Close word details"
                onClick={onClose}
                className="w-10 h-10 rounded-xl bg-[#F2F6EC]/95 dark:bg-[#203025] text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-7 pt-4 sm:pt-5">

        {editFeedback && (
          <div
            role="status"
            aria-live="polite"
            className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#A7D7B8] dark:border-[#2E6246] text-xs font-semibold text-[#2A7D4F] dark:text-[#4ADE80] flex items-center gap-2"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{editFeedback}</span>
          </div>
        )}

        {isEditing && editDraft ? (
          <form onSubmit={handleSaveEdit} className="space-y-3.5">
            <p className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
              {user
                ? `Changes save to your parent account (${user.email || 'Cloud Sync'}) and immediately update Word Bank, Daily List, Voice Bee, and printable study sheets.`
                : 'Changes save on this device right away and sync to your parent account once you sign in with Google.'}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  Part of Speech
                </span>
                <input
                  type="text"
                  maxLength={48}
                  value={editDraft.partOfSpeech}
                  onChange={(e) => setEditDraft({ ...editDraft, partOfSpeech: e.target.value })}
                  placeholder="e.g. noun, verb, adjective"
                  className="w-full px-3 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm text-[#1C2B1E] dark:text-[#F2F7F0] placeholder:text-[#7B8B7D] focus:outline-none focus:border-[#2A7D4F]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  Language Origin
                </span>
                <input
                  type="text"
                  maxLength={120}
                  value={editDraft.origin}
                  onChange={(e) => setEditDraft({ ...editDraft, origin: e.target.value })}
                  placeholder="e.g. Old English, Greek, French"
                  className="w-full px-3 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm text-[#1C2B1E] dark:text-[#F2F7F0] placeholder:text-[#7B8B7D] focus:outline-none focus:border-[#2A7D4F]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  Pronunciation
                </span>
                <input
                  type="text"
                  maxLength={80}
                  value={editDraft.pronunciation}
                  onChange={(e) => setEditDraft({ ...editDraft, pronunciation: e.target.value })}
                  placeholder="e.g. KLOH-ver"
                  className="w-full px-3 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm font-mono text-[#1C2B1E] dark:text-[#F2F7F0] placeholder:text-[#7B8B7D] focus:outline-none focus:border-[#2A7D4F]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  Syllables
                </span>
                <input
                  type="text"
                  maxLength={80}
                  value={editDraft.syllables}
                  onChange={(e) => setEditDraft({ ...editDraft, syllables: e.target.value })}
                  placeholder="e.g. clo·ver"
                  className="w-full px-3 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm font-mono text-[#1C2B1E] dark:text-[#F2F7F0] placeholder:text-[#7B8B7D] focus:outline-none focus:border-[#2A7D4F]"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  Definition / Meaning
                </span>
                <span className="text-[11px] font-mono text-[#7B8B7D] tabular-nums">
                  {editDraft.definition.length}/500
                </span>
              </div>
              <textarea
                rows={2}
                maxLength={500}
                value={editDraft.definition}
                onChange={(e) => setEditDraft({ ...editDraft, definition: e.target.value })}
                placeholder="Clear, kid-friendly definition of the word"
                className="w-full px-3 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm text-[#1C2B1E] dark:text-[#F2F7F0] placeholder:text-[#7B8B7D] focus:outline-none focus:border-[#2A7D4F] resize-y"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  Word in a Sentence
                </span>
                <span className="text-[11px] font-mono text-[#7B8B7D] tabular-nums">
                  {editDraft.sentence.length}/400
                </span>
              </div>
              <textarea
                rows={2}
                maxLength={400}
                value={editDraft.sentence}
                onChange={(e) => setEditDraft({ ...editDraft, sentence: e.target.value })}
                placeholder={`Write a natural sentence using “${entry.word}”`}
                className="w-full px-3 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm text-[#1C2B1E] dark:text-[#F2F7F0] placeholder:text-[#7B8B7D] focus:outline-none focus:border-[#2A7D4F] resize-y"
              />
              <span className="block text-[11px] text-[#516354] dark:text-[#A9BBA8]">
                Tip: Include “{entry.word}” in the sentence — quiz modes automatically mask it while reading it aloud.
              </span>
            </label>

            <label className="block space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  Word History / Etymology
                </span>
                <span className="text-[11px] font-mono text-[#7B8B7D] tabular-nums">
                  {editDraft.wordHistory.length}/600
                </span>
              </div>
              <textarea
                rows={3}
                maxLength={600}
                value={editDraft.wordHistory}
                onChange={(e) => setEditDraft({ ...editDraft, wordHistory: e.target.value })}
                placeholder="Where the word comes from or a helpful historical note"
                className="w-full px-3 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm text-[#1C2B1E] dark:text-[#F2F7F0] placeholder:text-[#7B8B7D] focus:outline-none focus:border-[#2A7D4F] resize-y"
              />
            </label>

            <div className="pt-3.5 border-t border-[#DCE5D5] dark:border-[#2D4234] flex flex-wrap items-center justify-between gap-3">
              <div>
                {isEdited && (
                  <button
                    type="button"
                    disabled={savingEdit}
                    onClick={() => void handleResetToDefault()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] rounded-xl bg-[#FCECE8] dark:bg-[#331B18] border border-[#F2C3B7] dark:border-[#66332B] text-xs font-semibold text-[#9F3620] dark:text-[#FCA5A5] hover:bg-[#F9DDD5] dark:hover:bg-[#47241F] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset to Default</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => {
                    asmrAudio.playWoodTap(1);
                    setIsEditing(false);
                    setEditDraft(null);
                  }}
                  className="px-4 py-2 min-h-[42px] rounded-xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex items-center gap-1.5 px-5 py-2 min-h-[42px] rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <Check className="w-4 h-4" />
                  <span>{savingEdit ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </div>
            </div>
          </form>
        ) : (
          <>
            <div className="space-y-4">
              <WordCluePanel entry={entry} quizMode={false} />
              {showMemoryTrick && <MemoryTrickCard entry={entry} compact />}
            </div>

            <div className="mt-5 pt-4 border-t border-[#DCE5D5] dark:border-[#2D4234] flex flex-wrap items-center justify-between gap-3">
              {showFocusButton ? (
                <Tooltip
                  content={
                    isStarred
                      ? 'Remove this word from your Daily Focus List'
                      : 'Pin this word to the top of your Daily List'
                  }
                >
                  <button
                    type="button"
                    onClick={() => {
                      asmrAudio.playWoodTap(4);
                      void toggleFocusWord(activeChild.id, entry.id);
                    }}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#1C2B1E] dark:text-[#F2F7F0] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] cursor-pointer"
                  >
                    <Star
                      className="w-4 h-4 text-[#E09114]"
                      fill={isStarred ? 'currentColor' : 'none'}
                    />
                    <span>{isStarred ? 'Starred in Daily List' : 'Add to Daily Focus'}</span>
                  </button>
                </Tooltip>
              ) : (
                <div />
              )}

              <div className="flex flex-wrap items-center gap-2">
                {onPracticeWord && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const batch = buildPracticeBatch();
                        onClose();
                        onPracticeWord('voice_bee', batch);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#E09114] text-white text-xs font-semibold hover:bg-[#C27A0A] cursor-pointer whitespace-nowrap"
                    >
                      Spell in Voice Bee
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const batch = buildPracticeBatch();
                        onClose();
                        onPracticeWord('scramble', batch);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] cursor-pointer whitespace-nowrap"
                    >
                      Scramble Tiles
                    </button>
                  </>
                )}
              </div>
            </div>
          </>
        )}
        </div>
      </div>
    </div>
  );
};
