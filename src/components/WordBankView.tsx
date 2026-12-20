import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  RotateCcw,
  Search,
  Star,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import type { BeeTier, PracticeMode, WordEntry } from '../types';
import { useFamily } from '../context/FamilyContext';
import { useWordBank } from '../hooks/useWordBank';
import {
  getTierCounts,
  getWordBankCoverageStats,
  getWordById,
  OFFICIAL_LIST_INFO,
  TOTAL_WORD_COUNT,
  WORD_BANK,
  WORD_LIST_SUMMARY,
} from '../data/wordBank';
import { TIER_META } from '../data/badgesAndRanks';
import { asmrAudio } from '../utils/asmrAudio';
import { speakWord } from '../utils/speechEngine';
import { WordCluePanel } from './WordCluePanel';
import { PersonalListImportModal } from './PersonalListImportModal';
import { Tooltip } from './Tooltip';

const PAGE_SIZE = 36;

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

interface WordBankViewProps {
  onPracticeWord: (mode: PracticeMode, words: WordEntry[]) => void;
}

export const WordBankView: React.FC<WordBankViewProps> = ({ onPracticeWord }) => {
  const {
    activeChild,
    progressMap,
    toggleFocusWord,
    wordOverrides,
    saveWordOverride,
    resetWordOverride,
  } = useFamily();
  const { version: wordBankVersion } = useWordBank();
  const [tierFilter, setTierFilter] = useState<'all' | BeeTier>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'mastered' | 'practicing' | 'focus' | 'edited'>('all');
  const [queryText, setQueryText] = useState('');
  const [page, setPage] = useState(1);
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [isEditingWord, setIsEditingWord] = useState(false);
  const [editDraft, setEditDraft] = useState<WordEditDraft | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editFeedback, setEditFeedback] = useState<string | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);

  useEffect(() => {
    if (!editFeedback) return;
    const t = window.setTimeout(() => setEditFeedback(null), 2800);
    return () => window.clearTimeout(t);
  }, [editFeedback]);

  const selectedWord = useMemo(() => {
    void wordBankVersion;
    if (!selectedWordId) return null;
    return getWordById(selectedWordId) ?? null;
  }, [selectedWordId, wordBankVersion]);

  const editedCount = useMemo(() => Object.keys(wordOverrides).length, [wordOverrides]);

  const tierCounts = useMemo(() => {
    void wordBankVersion;
    return getTierCounts();
  }, [wordBankVersion]);

  const coverageStats = useMemo(() => {
    void wordBankVersion;
    return getWordBankCoverageStats();
  }, [wordBankVersion]);

  const filtered = useMemo(() => {
    void wordBankVersion;
    const q = queryText.trim().toLowerCase();
    const focusSet = new Set(activeChild.focusWordIds);

    return WORD_BANK.filter((entry) => {
      if (tierFilter !== 'all' && entry.tier !== tierFilter) return false;

      if (statusFilter === 'focus' && !focusSet.has(entry.id)) return false;
      if (statusFilter === 'mastered' && progressMap[entry.id]?.status !== 'mastered') return false;
      if (statusFilter === 'practicing' && progressMap[entry.id]?.status !== 'practicing') return false;
      if (statusFilter === 'edited' && !wordOverrides[entry.id]) return false;

      if (q) {
        return (
          entry.word.toLowerCase().includes(q) ||
          entry.origin.toLowerCase().includes(q) ||
          entry.definition.toLowerCase().includes(q) ||
          entry.sentence.toLowerCase().includes(q) ||
          entry.wordHistory.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activeChild.focusWordIds, progressMap, queryText, statusFilter, tierFilter, wordBankVersion, wordOverrides]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage]
  );

  const handleOpenCard = (entry: WordEntry) => {
    asmrAudio.playPaperFlip();
    setSelectedWordId(entry.id);
    setIsEditingWord(false);
    setEditDraft(null);
    setEditFeedback(null);
  };

  const handleCloseCard = () => {
    setSelectedWordId(null);
    setIsEditingWord(false);
    setEditDraft(null);
    setEditFeedback(null);
  };

  const handleStartEdit = () => {
    if (!selectedWord) return;
    asmrAudio.playWoodTap(2);
    setEditDraft(createDraftFromEntry(selectedWord));
    setIsEditingWord(true);
    setEditFeedback(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWord || !editDraft || savingEdit) return;
    setSavingEdit(true);
    try {
      await saveWordOverride({
        wordId: selectedWord.id,
        word: selectedWord.word,
        partOfSpeech: editDraft.partOfSpeech,
        pronunciation: editDraft.pronunciation,
        syllables: editDraft.syllables,
        origin: editDraft.origin,
        definition: editDraft.definition,
        sentence: editDraft.sentence,
        wordHistory: editDraft.wordHistory,
      });
      asmrAudio.playSuccessChime(2);
      setIsEditingWord(false);
      setEditDraft(null);
      setEditFeedback('Saved to your parent account!');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleResetToDefault = async () => {
    if (!selectedWord || savingEdit) return;
    setSavingEdit(true);
    try {
      await resetWordOverride(selectedWord.id);
      asmrAudio.playWoodTap(1);
      setIsEditingWord(false);
      setEditDraft(null);
      setEditFeedback('Restored original dictionary entry.');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-[#516354] dark:text-[#A9BBA8] mb-1">
            MeadowBee · Part of Beuk Studio · {WORD_LIST_SUMMARY}
          </div>
          <h1 className="font-display text-3xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
            Spelling Word Explorer
          </h1>
          <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-1 font-mono tabular-nums">
            {coverageStats.total.toLocaleString()} loaded words · {coverageStats.withDefinition.toLocaleString()} definitions · {coverageStats.withSentence.toLocaleString()} real sentences · {coverageStats.withHistory.toLocaleString()} histories
            {editedCount > 0 ? ` · ${editedCount} family edits` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="text-xs text-[#516354] dark:text-[#A9BBA8] font-mono tabular-nums">
            Showing {filtered.length.toLocaleString()} matching words
          </div>
          <Tooltip content="Upload a .CSV or .TXT file or paste up to 100 personal spelling words">
            <button
              type="button"
              onClick={() => {
                asmrAudio.playHoneyPlop();
                setShowImportModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Personal List</span>
            </button>
          </Tooltip>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#516354] dark:text-[#A9BBA8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => {
              setQueryText(e.target.value);
              setPage(1);
            }}
            placeholder="Search word, origin (Greek, French...), or meaning"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm text-[#1C2B1E] dark:text-[#F2F7F0] placeholder:text-[#7B8B7D] focus:outline-none focus:border-[#2A7D4F]"
          />
        </div>

        {/* Tier Segmented Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap max-w-full items-center gap-1 p-1 bg-[#F2F6EC] dark:bg-[#203025] rounded-xl border border-[#DCE5D5] dark:border-[#2D4234]">
            {(
              [
                { id: 'all', label: `All (${TOTAL_WORD_COUNT.toLocaleString()})` },
                { id: 'one_bee', label: `One Bee (${tierCounts.one_bee.toLocaleString()})` },
                { id: 'two_bee', label: `Two Bee (${tierCounts.two_bee.toLocaleString()})` },
                { id: 'three_bee', label: `Three Bee (${tierCounts.three_bee.toLocaleString()})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  asmrAudio.playWoodTap(2);
                  setTierFilter(t.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  tierFilter === t.id
                    ? 'bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] shadow-xs'
                    : 'text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by mastery status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as typeof statusFilter);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] cursor-pointer"
          >
            <option value="all">All Statuses</option>
            <option value="focus">Starred for Daily List</option>
            <option value="practicing">Practicing</option>
            <option value="mastered">Mastered</option>
            <option value="edited">
              {editedCount > 0 ? `Edited by Family (${editedCount})` : 'Edited by Family'}
            </option>
          </select>
        </div>
      </div>

      {/* Word Cards Grid */}
      {pageItems.length === 0 ? (
        <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-10 text-center">
          <p className="text-sm text-[#516354] dark:text-[#A9BBA8] mb-3">No words matched your current filter.</p>
          <button
            type="button"
            onClick={() => {
              setQueryText('');
              setTierFilter('all');
              setStatusFilter('all');
              setPage(1);
            }}
            className="px-4 py-2 rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {pageItems.map((entry) => {
            const wp = progressMap[entry.id];
            const isStarred = activeChild.focusWordIds.includes(entry.id);
            const isEdited = Boolean(wordOverrides[entry.id]);
            const meta = TIER_META[entry.tier];
            return (
              <div
                key={entry.id}
                onClick={() => handleOpenCard(entry)}
                className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4 hover:border-[#B6C7AC] dark:hover:border-[#496953] transition-colors cursor-pointer flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-display text-xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] truncate">
                      {entry.word}
                    </div>
                    <div className="font-mono text-xs text-[#516354] dark:text-[#A9BBA8]">
                      {entry.contentSource === 'official' && !entry.pronunciation
                        ? (OFFICIAL_LIST_INFO?.year ? `Official ${OFFICIAL_LIST_INFO.year} list` : 'Official list')
                        : [entry.pronunciation && `/${entry.pronunciation}/`, entry.syllables].filter(Boolean).join(' · ')}
                      {entry.alternateSpellings?.length ? ` · also ${entry.alternateSpellings.join(', ')}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <Tooltip content="Hear pronunciation">
                      <button
                        type="button"
                        aria-label={`Pronounce ${entry.word}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          void speakWord(entry.word, { audioUrl: entry.audioUrl });
                        }}
                        className="w-8 h-8 rounded-lg bg-[#FEF5DF] dark:bg-[#2E2514] text-[#C27A0A] dark:text-[#F5B82E] hover:bg-[#FCEBBF] dark:hover:bg-[#46371B] flex items-center justify-center cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </Tooltip>
                    <Tooltip
                      content={
                        isStarred ? 'Remove from Daily Focus List' : 'Pin to Daily Focus List'
                      }
                    >
                      <button
                        type="button"
                        aria-label={isStarred ? `Remove ${entry.word} from daily focus` : `Star ${entry.word} for daily list`}
                        onClick={(e) => {
                          e.stopPropagation();
                          asmrAudio.playWoodTap(4);
                          void toggleFocusWord(activeChild.id, entry.id);
                        }}
                        className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                          isStarred
                            ? 'bg-[#E09114] text-white'
                            : 'bg-[#F2F6EC] dark:bg-[#203025] text-[#516354] dark:text-[#A9BBA8] hover:text-[#E09114]'
                        }`}
                      >
                        <Star className="w-3.5 h-3.5" fill={isStarred ? 'currentColor' : 'none'} />
                      </button>
                    </Tooltip>
                  </div>
                </div>

                <p className="text-xs text-[#516354] dark:text-[#A9BBA8] line-clamp-2 leading-relaxed">
                  {entry.definition || (
                    <span className="italic">
                      Tap word to view clues, add a sentence, or edit details.
                    </span>
                  )}
                </p>

                <div className="flex items-center justify-between gap-2 text-[11px] text-[#516354] dark:text-[#A9BBA8] pt-2 border-t border-[#EDF3E7] dark:border-[#24362A]">
                  <span className="truncate">
                    {[meta.shortLabel, `List #${entry.listNumber}`, entry.origin, isEdited ? 'Edited' : '']
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  <span className="font-semibold text-[#2A7D4F] dark:text-[#4ADE80] shrink-0">
                    {wp?.status === 'mastered' ? 'Mastered' : wp?.status === 'practicing' ? 'Practicing' : `+${meta.basePoints} pts`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] disabled:opacity-45 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Previous</span>
          </button>

          <span className="font-mono text-xs text-[#516354] dark:text-[#A9BBA8] tabular-nums">
            Page {safePage} of {totalPages}
          </span>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] disabled:opacity-45 cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Detailed Word Story & Inline Editor Modal */}
      {selectedWord && (
        <div
          className="fixed inset-0 z-50 bg-[#1C2B1E]/45 dark:bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={handleCloseCard}
        >
          <div
            className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <div className="min-w-0">
                <div className="text-xs font-medium text-[#516354] dark:text-[#A9BBA8] mb-1">
                  {TIER_META[selectedWord.tier].label} · List #{selectedWord.listNumber} · +{TIER_META[selectedWord.tier].basePoints} pts
                  {wordOverrides[selectedWord.id] ? ' · Edited for your family' : ''}
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0] break-words">
                  {selectedWord.word}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!isEditingWord && (
                  <Tooltip content="Edit definition, sentence, word history, or pronunciation for your parent account">
                    <button
                      type="button"
                      onClick={handleStartEdit}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[40px] rounded-xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
                      <span>Edit Card</span>
                    </button>
                  </Tooltip>
                )}
                <button
                  type="button"
                  aria-label="Close word details"
                  onClick={handleCloseCard}
                  className="w-10 h-10 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {editFeedback && (
              <div
                role="status"
                aria-live="polite"
                className="mb-4 px-4 py-2.5 rounded-xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#A7D7B8] dark:border-[#2E6246] text-xs font-semibold text-[#2A7D4F] dark:text-[#4ADE80] flex items-center gap-2"
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>{editFeedback}</span>
              </div>
            )}

            {isEditingWord && editDraft ? (
              <form onSubmit={handleSaveEdit} className="space-y-4">
                <p className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                  Changes save to your parent account and update this word across Word Bank, Daily List, Voice Bee, and printable study sheets.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm text-[#1C2B1E] dark:text-[#F2F7F0] placeholder:text-[#7B8B7D] focus:outline-none focus:border-[#2A7D4F]"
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
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm text-[#1C2B1E] dark:text-[#F2F7F0] placeholder:text-[#7B8B7D] focus:outline-none focus:border-[#2A7D4F]"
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
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm font-mono text-[#1C2B1E] dark:text-[#F2F7F0] placeholder:text-[#7B8B7D] focus:outline-none focus:border-[#2A7D4F]"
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
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm font-mono text-[#1C2B1E] dark:text-[#F2F7F0] placeholder:text-[#7B8B7D] focus:outline-none focus:border-[#2A7D4F]"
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm text-[#1C2B1E] dark:text-[#F2F7F0] placeholder:text-[#7B8B7D] focus:outline-none focus:border-[#2A7D4F] resize-y"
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
                    placeholder={`Write a natural sentence using “${selectedWord.word}”`}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm text-[#1C2B1E] dark:text-[#F2F7F0] placeholder:text-[#7B8B7D] focus:outline-none focus:border-[#2A7D4F] resize-y"
                  />
                  <span className="block text-[11px] text-[#516354] dark:text-[#A9BBA8]">
                    Tip: Include “{selectedWord.word}” in the sentence — quiz modes automatically mask it while reading it aloud.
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm text-[#1C2B1E] dark:text-[#F2F7F0] placeholder:text-[#7B8B7D] focus:outline-none focus:border-[#2A7D4F] resize-y"
                  />
                </label>

                <div className="pt-4 border-t border-[#DCE5D5] dark:border-[#2D4234] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    {wordOverrides[selectedWord.id] && (
                      <button
                        type="button"
                        disabled={savingEdit}
                        onClick={() => void handleResetToDefault()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#FCECE8] dark:bg-[#331B18] border border-[#F2C3B7] dark:border-[#66332B] text-xs font-semibold text-[#9F3620] dark:text-[#FCA5A5] hover:bg-[#F9DDD5] dark:hover:bg-[#47241F] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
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
                        setIsEditingWord(false);
                        setEditDraft(null);
                      }}
                      className="px-4 py-2.5 min-h-[44px] rounded-xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingEdit}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <Check className="w-4 h-4" />
                      <span>{savingEdit ? 'Saving...' : 'Save Changes'}</span>
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              <>
                <WordCluePanel entry={selectedWord} quizMode={false} />

                <div className="mt-6 pt-5 border-t border-[#DCE5D5] dark:border-[#2D4234] flex flex-wrap items-center justify-between gap-3">
                  <Tooltip
                    content={
                      activeChild.focusWordIds.includes(selectedWord.id)
                        ? 'Remove this word from your Daily Focus List'
                        : 'Pin this word to the top of your Daily List'
                    }
                  >
                    <button
                      type="button"
                      onClick={() => {
                        asmrAudio.playWoodTap(4);
                        void toggleFocusWord(activeChild.id, selectedWord.id);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#1C2B1E] dark:text-[#F2F7F0] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] cursor-pointer"
                    >
                      <Star
                        className="w-4 h-4 text-[#E09114]"
                        fill={activeChild.focusWordIds.includes(selectedWord.id) ? 'currentColor' : 'none'}
                      />
                      <span>
                        {activeChild.focusWordIds.includes(selectedWord.id)
                          ? 'Starred in Daily List'
                          : 'Add to Daily Focus List'}
                      </span>
                    </button>
                  </Tooltip>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const target = selectedWord;
                        handleCloseCard();
                        const neighbors = WORD_BANK.filter(
                          (w) => w.tier === target.tier && w.id !== target.id
                        ).slice(0, 4);
                        onPracticeWord('voice_bee', [target, ...neighbors]);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-[#E09114] text-white text-xs font-semibold hover:bg-[#C27A0A] cursor-pointer whitespace-nowrap"
                    >
                      Spell in Voice Bee
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const target = selectedWord;
                        handleCloseCard();
                        const neighbors = WORD_BANK.filter(
                          (w) => w.tier === target.tier && w.id !== target.id
                        ).slice(0, 4);
                        onPracticeWord('scramble', [target, ...neighbors]);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] cursor-pointer whitespace-nowrap"
                    >
                      Scramble Tiles
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {showImportModal && (
        <PersonalListImportModal onClose={() => setShowImportModal(false)} />
      )}
    </div>
  );
};
