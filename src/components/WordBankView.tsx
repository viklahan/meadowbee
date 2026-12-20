import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ListOrdered,
  Pencil,
  Search,
  Shuffle,
  Star,
  Upload,
  Volume2,
} from 'lucide-react';
import type { BeeTier, PracticeMode, WordEntry } from '../types';
import { useFamily } from '../context/FamilyContext';
import { useWordBank } from '../hooks/useWordBank';
import {
  getTierCounts,
  getWordBankCoverageStats,
  OFFICIAL_LIST_INFO,
  TOTAL_WORD_COUNT,
  WORD_BANK,
  WORD_LIST_SUMMARY,
} from '../data/wordBank';
import { TIER_META } from '../data/badgesAndRanks';
import { asmrAudio } from '../utils/asmrAudio';
import { speakWord } from '../utils/speechEngine';
import { PersonalListImportModal } from './PersonalListImportModal';
import { WordCardDetailModal } from './WordCardDetailModal';
import { Tooltip } from './Tooltip';
import wordbankLibraryBannerImg from '../assets/images/wordbank_library_banner_1797802873721.jpg';
import wordbankCardBotanicalImg from '../assets/images/wordbank_card_botanical_1797802871436.jpg';

const PAGE_SIZE = 36;

/** Adaptive size for the stylish transparent word-print background so short & long words both look balanced. */
function getCardWordPrintSizeClass(word: string): string {
  const len = word.trim().length;
  if (len <= 5) return 'text-[3.4rem]';
  if (len <= 8) return 'text-[2.75rem]';
  if (len <= 11) return 'text-[2.2rem]';
  if (len <= 15) return 'text-[1.75rem]';
  return 'text-[1.4rem]';
}

function getCardWordPrintTintClass(tier: BeeTier): string {
  switch (tier) {
    case 'one_bee':
      return 'text-[#2A7D4F]/[0.075] dark:text-[#6EE7B7]/[0.065] group-hover:text-[#2A7D4F]/[0.11] dark:group-hover:text-[#6EE7B7]/[0.095]';
    case 'two_bee':
      return 'text-[#B86E08]/[0.08] dark:text-[#FBBF24]/[0.07] group-hover:text-[#B86E08]/[0.12] dark:group-hover:text-[#FBBF24]/[0.10]';
    case 'three_bee':
      return 'text-[#1F6899]/[0.08] dark:text-[#7DD3FC]/[0.07] group-hover:text-[#1F6899]/[0.12] dark:group-hover:text-[#7DD3FC]/[0.10]';
  }
}

/** Deterministic seeded Fisher-Yates shuffle so clicking Randomize produces a fresh randomized order. */
function shuffleWithSeed<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = seed >>> 0;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

interface WordBankViewProps {
  onPracticeWord: (mode: PracticeMode, words: WordEntry[]) => void;
}

export const WordBankView: React.FC<WordBankViewProps> = ({ onPracticeWord }) => {
  const { activeChild, progressMap, toggleFocusWord, wordOverrides } = useFamily();
  const { version: wordBankVersion } = useWordBank();
  const [tierFilter, setTierFilter] = useState<'all' | BeeTier>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'mastered' | 'practicing' | 'focus' | 'edited'>('all');
  const [queryText, setQueryText] = useState('');
  const [shuffleSeed, setShuffleSeed] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [selectedCard, setSelectedCard] = useState<{ wordId: string; startInEditMode: boolean } | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [bannerImgFailed, setBannerImgFailed] = useState(false);
  const [cardBgImgFailed, setCardBgImgFailed] = useState(false);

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

    const matched = WORD_BANK.filter((entry) => {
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

    return shuffleSeed !== null ? shuffleWithSeed(matched, shuffleSeed) : matched;
  }, [
    activeChild.focusWordIds,
    progressMap,
    queryText,
    shuffleSeed,
    statusFilter,
    tierFilter,
    wordBankVersion,
    wordOverrides,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage]
  );

  const handleRandomize = () => {
    asmrAudio.playPaperFlip();
    const nextSeed = ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1;
    setShuffleSeed(nextSeed);
    setPage(1);
  };

  const handleResetOrder = () => {
    asmrAudio.playWoodTap(2);
    setShuffleSeed(null);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Header with Airy Translucent Botanical Library Backdrop */}
      <section className="relative overflow-hidden rounded-3xl border border-[#DCE5D5] dark:border-[#2D4234] bg-[#FBFDF7] dark:bg-[#18251C] p-5 sm:p-7">
        {!bannerImgFailed && (
          <img
            src={wordbankLibraryBannerImg}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setBannerImgFailed(true)}
            className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-right opacity-[0.28] dark:opacity-[0.14]"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#FBFDF7]/95 via-[#FBFDF7]/80 to-[#FBFDF7]/35 dark:from-[#18251C]/96 dark:via-[#18251C]/86 dark:to-[#18251C]/50"
        />
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-[#516354] dark:text-[#A9BBA8] mb-1">
              MeadowBee · Part of Beuk Studio · {WORD_LIST_SUMMARY}
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0] text-balance">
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
              {shuffleSeed !== null ? ' · Randomized' : ''}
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
      </section>

      {/* Controls Bar */}
      <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3.5">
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

        {/* Tier Tabs, Status Filter & Randomize Controls */}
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

          <Tooltip content="Shuffle the word list into a fresh random order">
            <button
              type="button"
              onClick={handleRandomize}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                shuffleSeed !== null
                  ? 'bg-[#E09114] text-white hover:bg-[#C27A0A]'
                  : 'bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C] text-[#8A5A0A] dark:text-[#FDE68A] hover:bg-[#FCEBBF] dark:hover:bg-[#3F3119]'
              }`}
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>{shuffleSeed !== null ? 'Shuffle Again' : 'Randomize'}</span>
            </button>
          </Tooltip>

          {shuffleSeed !== null && (
            <Tooltip content="Return to standard list order">
              <button
                type="button"
                onClick={handleResetOrder}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ListOrdered className="w-3.5 h-3.5" />
                <span>List Order</span>
              </button>
            </Tooltip>
          )}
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
              setShuffleSeed(null);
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
                onClick={() => {
                  asmrAudio.playPaperFlip();
                  setSelectedCard({ wordId: entry.id, startInEditMode: false });
                }}
                className="group relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4 hover:border-[#B6C7AC] dark:hover:border-[#496953] transition-colors cursor-pointer"
              >
                {/* Layer 1: Ultra-light botanical watercolor stationery wash */}
                {!cardBgImgFailed && (
                  <img
                    src={wordbankCardBotanicalImg}
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() => setCardBgImgFailed(true)}
                    className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-[0.34] dark:opacity-[0.07] group-hover:opacity-[0.46] dark:group-hover:opacity-[0.11] transition-opacity duration-200"
                  />
                )}

                {/* Layer 2: Stylish ultra-transparent editorial letterpress print of the word itself */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute inset-0 overflow-hidden flex items-end justify-end pr-2 pb-1.5"
                >
                  <div
                    className={`-rotate-[7deg] translate-y-1 flex flex-col items-end transition-all duration-200 group-hover:scale-[1.03] ${getCardWordPrintTintClass(entry.tier)}`}
                  >
                    <span
                      className={`font-serif italic font-bold tracking-[-0.03em] leading-none whitespace-nowrap ${getCardWordPrintSizeClass(entry.word)}`}
                    >
                      {entry.word}
                    </span>
                    <span className="mt-1 h-[1.5px] w-16 bg-current opacity-55 rounded-full" />
                  </div>
                </div>

                {/* Foreground Crisp Card Content */}
                <div className="relative z-10 flex flex-col justify-between gap-3 h-full">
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
                          className="w-8 h-8 rounded-lg bg-[#FEF5DF]/95 dark:bg-[#2E2514] text-[#C27A0A] dark:text-[#F5B82E] hover:bg-[#FCEBBF] dark:hover:bg-[#46371B] flex items-center justify-center cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </Tooltip>
                      <Tooltip content="Edit definition, sentence, or word history">
                        <button
                          type="button"
                          aria-label={`Edit ${entry.word} card`}
                          onClick={(e) => {
                            e.stopPropagation();
                            asmrAudio.playWoodTap(2);
                            setSelectedCard({ wordId: entry.id, startInEditMode: true });
                          }}
                          className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                            isEdited
                              ? 'bg-[#E8F5EC] dark:bg-[#152E21] text-[#2A7D4F] dark:text-[#4ADE80]'
                              : 'bg-[#F2F6EC]/95 dark:bg-[#203025] text-[#516354] dark:text-[#A9BBA8] hover:text-[#2A7D4F] dark:hover:text-[#4ADE80]'
                          }`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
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
                              : 'bg-[#F2F6EC]/95 dark:bg-[#203025] text-[#516354] dark:text-[#A9BBA8] hover:text-[#E09114]'
                          }`}
                        >
                          <Star className="w-3.5 h-3.5" fill={isStarred ? 'currentColor' : 'none'} />
                        </button>
                      </Tooltip>
                    </div>
                  </div>

                  <p className="text-xs text-[#3F5142] dark:text-[#B8C9B7] line-clamp-2 leading-relaxed">
                    {entry.definition || (
                      <span className="italic text-[#516354] dark:text-[#A9BBA8]">
                        Tap word to view clues, add a sentence, or edit details.
                      </span>
                    )}
                  </p>

                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#516354] dark:text-[#A9BBA8] pt-2 border-t border-[#EDF3E7]/90 dark:border-[#24362A]">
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
      {selectedCard && (
        <WordCardDetailModal
          wordId={selectedCard.wordId}
          startInEditMode={selectedCard.startInEditMode}
          onPracticeWord={onPracticeWord}
          onClose={() => setSelectedCard(null)}
        />
      )}

      {showImportModal && (
        <PersonalListImportModal onClose={() => setShowImportModal(false)} />
      )}
    </div>
  );
};
