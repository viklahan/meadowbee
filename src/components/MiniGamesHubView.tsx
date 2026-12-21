import React, { useMemo, useState } from 'react';
import { BookOpen, Layers, Mic, Puzzle, Shapes, Sparkles, Trophy, Users, Volume2 } from 'lucide-react';
import type { BeeTier, PracticeMode, WordEntry } from '../types';
import { useFamily } from '../context/FamilyContext';
import { buildDailyWordList, WORD_BANK_BY_TIER } from '../data/wordBank';
import { COMEBACK_MASTERY_BONUS, TIER_META } from '../data/badgesAndRanks';
import { asmrAudio } from '../utils/asmrAudio';
import {
  buildKidRevisionList,
  buildMiniRounds,
  getAssignedSchoolLists,
  getCustomListEntries,
  MINI_ROUND_SIZE,
} from '../utils/memoryTricks';
import { MiniRoundPicker } from './MiniRoundPicker';
import { SoftCardBackdrop, type SoftCardVariant } from './SoftCardBackdrop';
import { Tooltip } from './Tooltip';
import { useWordBank } from '../hooks/useWordBank';
import gameVoiceBeeImg from '../assets/images/game_voice_bee_1797799286105.jpg';
import gameLetterScrambleImg from '../assets/images/game_letter_scramble_1797799286786.jpg';
import gameFlashcardsImg from '../assets/images/game_flashcards_1797799288185.jpg';
import gamePatternBuilderImg from '../assets/images/game_pattern_builder_1797799287321.jpg';
import gameMockBeeStageImg from '../assets/images/game_mock_bee_stage_1797799287703.jpg';
import gameFamilyBeeNightImg from '../assets/images/game_family_bee_night_1797799288179.jpg';
import { drawFreshRandomWords, shuffleWords } from '../utils/wordShuffle';

interface MiniGamesHubViewProps {
  onLaunchGame: (
    mode: PracticeMode,
    words: WordEntry[],
    returnTo?: 'daily' | 'review',
    redrawDeck?: () => WordEntry[]
  ) => void;
  onLaunchPatternBuilder: (words?: WordEntry[]) => void;
  onLaunchMockBee: () => void;
  onLaunchFamilyBee: () => void;
  onOpenHoneycombReview: () => void;
}

export const MiniGamesHubView: React.FC<MiniGamesHubViewProps> = ({
  onLaunchGame,
  onLaunchPatternBuilder,
  onLaunchMockBee,
  onLaunchFamilyBee,
  onOpenHoneycombReview,
}) => {
  const { activeChild, progressMap, customWordLists, settings, toggleSound } = useFamily();
  const [deckSource, setDeckSource] = useState<string>('daily');
  const [selectedMiniRoundId, setSelectedMiniRoundId] = useState<string>('round_1');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const markImageFailed = (key: string) => {
    setFailedImages((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  const { version: wordBankVersion } = useWordBank();
  const dailyWords = useMemo(
    () => buildDailyWordList(activeChild, progressMap),
    [activeChild, progressMap, wordBankVersion]
  );

  const assignedSchoolLists = useMemo(
    () => getAssignedSchoolLists(customWordLists, activeChild.id),
    [customWordLists, activeChild.id]
  );

  const revisionItems = useMemo(
    () => buildKidRevisionList(activeChild, progressMap, customWordLists),
    [activeChild, progressMap, customWordLists]
  );

  const redRevisionItems = useMemo(
    () => revisionItems.filter((item) => item.isRed),
    [revisionItems]
  );

  const selectedSchoolListEntries = useMemo(() => {
    if (!deckSource.startsWith('school:')) return null;
    const listId = deckSource.slice('school:'.length);
    const list = assignedSchoolLists.find((l) => l.id === listId);
    if (!list) return null;
    return getCustomListEntries(list, activeChild.activeTier);
  }, [activeChild.activeTier, assignedSchoolLists, deckSource]);

  const selectedSchoolMiniRounds = useMemo(() => {
    if (!selectedSchoolListEntries || selectedSchoolListEntries.length <= MINI_ROUND_SIZE) {
      return [];
    }
    return buildMiniRounds(selectedSchoolListEntries, progressMap, MINI_ROUND_SIZE);
  }, [progressMap, selectedSchoolListEntries]);

  /**
   * Builds a freshly randomized deck at launch time (and on every Play Again click),
   * never serving the same alphabetical slice twice in a row.
   */
  const drawDeckForCurrentSource = (): WordEntry[] => {
    if (deckSource === 'daily') {
      return shuffleWords(dailyWords);
    }
    if (deckSource === 'honeycomb') {
      const pool = redRevisionItems.length > 0 ? redRevisionItems : revisionItems;
      const entries = pool.length > 0 ? pool.map((d) => d.entry) : dailyWords;
      return drawFreshRandomWords(entries, Math.min(12, entries.length), {
        poolKey: `minigame:honeycomb:${activeChild.id}`,
        progressMap,
        preferUnmastered: false,
      });
    }
    if (selectedSchoolListEntries) {
      if (selectedSchoolMiniRounds.length > 0) {
        const activeRound =
          selectedSchoolMiniRounds.find((r) => r.id === selectedMiniRoundId) ||
          selectedSchoolMiniRounds[0];
        return shuffleWords(activeRound.entries);
      }
      return shuffleWords(selectedSchoolListEntries);
    }
    const tierKey = deckSource as BeeTier;
    const pool = WORD_BANK_BY_TIER[tierKey] || WORD_BANK_BY_TIER.one_bee;
    return drawFreshRandomWords(pool, 8, {
      poolKey: `minigame:${activeChild.id}:${tierKey}`,
      progressMap,
      preferUnmastered: true,
    });
  };

  const activeTierMeta =
    TIER_META[
      deckSource === 'one_bee' || deckSource === 'two_bee' || deckSource === 'three_bee'
        ? deckSource
        : activeChild.activeTier
    ];

  const games: Array<{
    mode: PracticeMode;
    title: string;
    subtitle: string;
    pointsLine: string;
    icon: React.ReactNode;
    accentBg: string;
    accentText: string;
    cta: string;
    imageSrc: string;
    imageAlt: string;
    cardVariant: SoftCardVariant;
  }> = [
    {
      mode: 'voice_bee',
      title: 'Voice Spelling Bee',
      subtitle:
        'Step up to Zinnia Bee’s stage! Hear pronunciation, request Word History or a Sentence clue, and spell aloud letter by letter.',
      pointsLine: `+${activeTierMeta.basePoints + 5} pts/word · +5 Voice Bee bonus · up to 2x Combo`,
      icon: <Mic className="w-5 h-5" />,
      accentBg: '#FEF5DF',
      accentText: '#C27A0A',
      cta: 'Play Voice Bee',
      imageSrc: gameVoiceBeeImg,
      imageAlt: 'Zinnia Bee smiling beside a vintage brass microphone on a sunlit clover meadow stage',
      cardVariant: 'honey',
    },
    {
      mode: 'scramble',
      title: 'Letter Scramble',
      subtitle:
        'Snap warm wooden letter tiles into place with cozy ASMR wood clicks, gentle syllable hints, and zero stressful timers.',
      pointsLine: `+${activeTierMeta.basePoints} pts/word · +${activeTierMeta.firstTryBonus} first-try bonus · up to 2x Combo`,
      icon: <Puzzle className="w-5 h-5" />,
      accentBg: '#E8F5EC',
      accentText: '#2A7D4F',
      cta: 'Play Letter Scramble',
      imageSrc: gameLetterScrambleImg,
      imageAlt: 'Carved honey-oak wooden puzzle tiles and acorns arranged on a sage picnic cloth in a sunny meadow',
      cardVariant: 'bouquet',
    },
    {
      mode: 'flashcards',
      title: 'Animated Flash Cards',
      subtitle:
        'Hear each word pronounced without seeing the spelling—flip for masked sentence and word history clues, type it right, and advance!',
      pointsLine: `+${activeTierMeta.basePoints} pts/word · +${activeTierMeta.firstTryBonus} first-try bonus · up to 2x Combo`,
      icon: <Layers className="w-5 h-5" />,
      accentBg: '#E9F4FB',
      accentText: '#1F6899',
      cta: 'Play Flash Cards',
      imageSrc: gameFlashcardsImg,
      imageAlt: 'Illustrated botanical flash cards floating above a sunlit wooden desk beside an open meadow window',
      cardVariant: 'sky',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header & Deck Picker */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-[#516354] dark:text-[#A9BBA8] mb-1">
            MeadowBee · Part of Beuk Studio · Interactive Spelling Meadow
          </div>
          <h1 className="font-display text-3xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
            Choose a Spelling Mini-Game
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Tooltip content="Toggle gentle wood clicks, page flips, and celebration chimes">
            <button
              type="button"
              onClick={toggleSound}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D] cursor-pointer"
            >
              <Volume2 className={`w-4 h-4 ${settings.soundEnabled ? 'text-[#2A7D4F] dark:text-[#4ADE80]' : 'text-[#8A998C] dark:text-[#8CA38D]'}`} />
              <span>ASMR Sounds: {settings.soundEnabled ? 'On' : 'Muted'}</span>
            </button>
          </Tooltip>

          <div className="inline-flex flex-wrap max-w-full items-center gap-1 p-1 bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] rounded-xl">
            {[
              { id: 'daily', label: `Daily List (${dailyWords.length})` },
              { id: 'one_bee', label: 'One Bee' },
              { id: 'two_bee', label: 'Two Bee' },
              { id: 'three_bee', label: 'Three Bee' },
              ...(redRevisionItems.length > 0
                ? [{ id: 'honeycomb', label: `Red Revision (${redRevisionItems.length})` }]
                : []),
              ...assignedSchoolLists.map((list) => ({
                id: `school:${list.id}`,
                label: `${list.title} (${list.words.length})`,
              })),
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  asmrAudio.playWoodTap(2);
                  setDeckSource(opt.id);
                  setSelectedMiniRoundId('round_1');
                }}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  deckSource === opt.id
                    ? 'bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] shadow-xs'
                    : 'text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
                }`}
              >
                {opt.id.startsWith('school:') && <BookOpen className="w-3 h-3 text-[#2A7D4F] dark:text-[#4ADE80]" />}
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Auto-Split 10-Word Mini-Round Selector when a large Personal/School List is picked */}
      {selectedSchoolListEntries && selectedSchoolListEntries.length > MINI_ROUND_SIZE && (
        <div className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4 sm:p-5">
          <SoftCardBackdrop variant="botanical" intensity="subtle" />
          <div className="relative z-10">
            <MiniRoundPicker
              entries={selectedSchoolListEntries}
              progressMap={progressMap}
              selectedRoundId={selectedMiniRoundId}
              onSelectRound={(roundId) => setSelectedMiniRoundId(roundId)}
              onLaunch={(mode, words) =>
                onLaunchGame(mode, shuffleWords(words), 'daily', () => shuffleWords(words))
              }
            />
          </div>
        </div>
      )}

      {/* Kid Revision List & 3-Round Revision Callout */}
      <div className="relative overflow-hidden bg-[#FEF5DF]/70 dark:bg-[#2E2514]/80 border border-[#EFE0B8] dark:border-[#5A461C] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SoftCardBackdrop variant="honey" intensity="medium" />
        <div className="relative z-10 space-y-0.5">
          <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
            <Sparkles className="w-4 h-4 text-[#E09114]" />
            <span>{activeChild.name}’s Answer Revision List &amp; 3-Round Mode</span>
          </div>
          <p className="text-xs text-[#516354] dark:text-[#A9BBA8]">
            {redRevisionItems.length > 0
              ? `${redRevisionItems.length} Red (wrong) word${redRevisionItems.length === 1 ? '' : 's'} ready to revise first—run all 3 Bee Rounds and earn +${COMEBACK_MASTERY_BONUS} pts per Red→Green comeback!`
              : `View every spelling answer you’ve given and launch a 3-Round Revision (Flash Cards → Scramble → Voice Bee) anytime.`}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenHoneycombReview}
          className="relative z-10 px-4 py-2.5 min-h-[40px] rounded-xl bg-white dark:bg-[#18251C] border border-[#EFE0B8] dark:border-[#5A461C] text-[#8A5A0A] dark:text-[#FDE68A] text-xs font-bold hover:bg-[#FFF9E8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Open Revision List
        </button>
      </div>

      {/* 4 Core Mini-Game Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {games.map((g) => (
          <div
            key={g.mode}
            className="group bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl overflow-hidden flex flex-col hover:border-[#B6C7AC] dark:hover:border-[#496953] transition-colors"
          >
            {/* Storybook 16:9 Illustration Header */}
            <div
              className="relative aspect-[16/9] w-full overflow-hidden border-b border-[#EDF3E7] dark:border-[#24362A]"
              style={{ backgroundColor: g.accentBg }}
            >
              {!failedImages[g.mode] ? (
                <img
                  src={g.imageSrc}
                  alt={g.imageAlt}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => markImageFailed(g.mode)}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 ease-out"
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center"
                  style={{ color: g.accentText }}
                >
                  {g.icon}
                </div>
              )}
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/20 to-transparent"
                aria-hidden="true"
              />
            </div>

            <div className="relative overflow-hidden flex-1 flex flex-col justify-between">
              <SoftCardBackdrop variant={g.cardVariant} intensity="medium" />
              <div className="relative z-10 p-6 pb-4 space-y-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: g.accentBg, color: g.accentText }}
                  >
                    {g.icon}
                  </div>
                  <h2 className="font-display text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] text-balance">
                    {g.title}
                  </h2>
                </div>
                <p className="text-sm text-[#516354] dark:text-[#A9BBA8] leading-relaxed">{g.subtitle}</p>
              </div>

              <div className="relative z-10 px-6 pb-6 pt-2 space-y-4">
                <div className="pt-4 border-t border-[#EDF3E7] dark:border-[#24362A] text-xs font-mono tabular-nums text-[#516354] dark:text-[#A9BBA8]">
                  {g.pointsLine}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    asmrAudio.playHoneyPlop();
                    onLaunchGame(g.mode, drawDeckForCurrentSource(), 'daily', drawDeckForCurrentSource);
                  }}
                  className="w-full py-3.5 px-5 rounded-xl bg-[#1C2B1E] text-white dark:bg-[#F5B82E] dark:text-[#1C2B1E] font-display font-bold text-sm hover:bg-[#2A7D4F] dark:hover:bg-[#FBBF24] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {g.cta}
                </button>
              </div>
            </div>
          </div>
        ))}

        {/* 4th Core Mini-Game: Pattern Builder (Tricky Spots) */}
        <div className="group bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl overflow-hidden flex flex-col hover:border-[#B6C7AC] dark:hover:border-[#496953] transition-colors">
          <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-[#EDF3E7] dark:border-[#24362A] bg-[#F3EDFB] dark:bg-[#231C30]">
            {!failedImages['pattern_builder'] ? (
              <img
                src={gamePatternBuilderImg}
                alt="Bluebell Owl inspecting geometric lavender and wood mosaic tiles with a brass magnifying glass"
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => markImageFailed('pattern_builder')}
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 ease-out"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[#6D3FB8]">
                <Shapes className="w-8 h-8" />
              </div>
            )}
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/20 to-transparent"
              aria-hidden="true"
            />
          </div>

          <div className="relative overflow-hidden flex-1 flex flex-col justify-between">
            <SoftCardBackdrop variant="sunbeam" intensity="medium" />
            <div className="relative z-10 p-6 pb-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-[#F3EDFB] text-[#6D3FB8]">
                  <Shapes className="w-5 h-5" />
                </div>
                <h2 className="font-display text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] text-balance">
                  Pattern Builder
                </h2>
              </div>
              <p className="text-sm text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                Train your spelling eye on tricky spots — double letters, silent letters, vowel teams, soft C/G, and classical endings.
              </p>
            </div>

            <div className="relative z-10 px-6 pb-6 pt-2 space-y-4">
              <div className="pt-4 border-t border-[#EDF3E7] dark:border-[#24362A] text-xs font-mono tabular-nums text-[#516354] dark:text-[#A9BBA8]">
                7 orthographic pattern filters · +{activeTierMeta.basePoints} pts/word · first-try streaks
              </div>
              <button
                type="button"
                onClick={() => {
                  asmrAudio.playHoneyPlop();
                  // For tier selections, pass undefined so PatternBuilder draws fresh from the full tier pool
                  // across all 7 orthographic pattern families; for daily/school/honeycomb, pass the freshly shuffled set.
                  const wordsForPattern =
                    deckSource === 'one_bee' || deckSource === 'two_bee' || deckSource === 'three_bee'
                      ? WORD_BANK_BY_TIER[deckSource]
                      : drawDeckForCurrentSource();
                  onLaunchPatternBuilder(wordsForPattern);
                }}
                className="w-full py-3.5 px-5 rounded-xl bg-[#1C2B1E] text-white dark:bg-[#F5B82E] dark:text-[#1C2B1E] font-display font-bold text-sm hover:bg-[#2A7D4F] dark:hover:bg-[#FBBF24] transition-colors cursor-pointer whitespace-nowrap"
              >
                Play Pattern Builder
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Competition & Family Stage Section */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
            Competition &amp; Family Stage
          </h2>
          <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-0.5">
            Official Scripps 2:00 Regular + 0:30 Finish Time stage practice and living-room family nights.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="group bg-[#FEF5DF]/65 dark:bg-[#2E2514]/70 border border-[#EFE0B8] dark:border-[#5A461C] rounded-3xl overflow-hidden flex flex-col">
            <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-[#EFE0B8] dark:border-[#5A461C] bg-[#FEF5DF] dark:bg-[#2E2514]">
              {!failedImages['mock_bee'] ? (
                <img
                  src={gameMockBeeStageImg}
                  alt="Golden honeybee trophy cup and brass hourglass on a sunlit garden spelling bee stage with cheering woodland friends"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => markImageFailed('mock_bee')}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 ease-out"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#C27A0A] dark:text-[#F5B82E]">
                  <Trophy className="w-8 h-8" />
                </div>
              )}
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/20 to-transparent"
                aria-hidden="true"
              />
            </div>

            <div className="relative overflow-hidden flex-1 flex flex-col justify-between">
              <SoftCardBackdrop variant="honey" intensity="medium" />
              <div className="relative z-10 p-6 pb-4 space-y-2.5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#18251C] border border-[#EFE0B8] dark:border-[#5A461C] flex items-center justify-center text-[#C27A0A] dark:text-[#F5B82E] shrink-0">
                    <Trophy className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] text-balance">
                    Mock Spelling Bee Stage
                  </h3>
                </div>
                <p className="text-sm text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                  Survival or 10-Word Stage Mock with official Scripps 2:00 + 0:30 clock, hidden letter counts, and a downloadable Champion Certificate PNG.
                </p>
              </div>
              <div className="relative z-10 px-6 pb-6 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    asmrAudio.playHoneyPlop();
                    onLaunchMockBee();
                  }}
                  className="w-full py-3.5 px-5 rounded-xl bg-[#E09114] text-white font-display font-bold text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Enter Mock Bee Stage
                </button>
              </div>
            </div>
          </div>

          <div className="group bg-[#E8F5EC]/75 dark:bg-[#152E21]/75 border border-[#C6E5D0] dark:border-[#28543C] rounded-3xl overflow-hidden flex flex-col">
            <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-[#C6E5D0] dark:border-[#28543C] bg-[#E8F5EC] dark:bg-[#152E21]">
              {!failedImages['family_bee'] ? (
                <img
                  src={gameFamilyBeeNightImg}
                  alt="Woodland friends gathered around a cozy cottage wooden table playing a family spelling board game with warm mugs"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => markImageFailed('family_bee')}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 ease-out"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#2A7D4F] dark:text-[#4ADE80]">
                  <Users className="w-8 h-8" />
                </div>
              )}
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/20 to-transparent"
                aria-hidden="true"
              />
            </div>

            <div className="relative overflow-hidden flex-1 flex flex-col justify-between">
              <SoftCardBackdrop variant="bouquet" intensity="medium" />
              <div className="relative z-10 p-6 pb-4 space-y-2.5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#18251C] border border-[#C6E5D0] dark:border-[#28543C] flex items-center justify-center text-[#2A7D4F] dark:text-[#4ADE80] shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] text-balance">
                    Pass-and-Play Family Bee Night
                  </h3>
                </div>
                <p className="text-sm text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                  2–4 players share one screen with privacy handoffs, fair per-player Bee Tier handicaps (kids vs. parents), and a Winner Certificate!
                </p>
              </div>
              <div className="relative z-10 px-6 pb-6 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    asmrAudio.playHoneyPlop();
                    onLaunchFamilyBee();
                  }}
                  className="w-full py-3.5 px-5 rounded-xl bg-[#2A7D4F] text-white font-display font-bold text-sm hover:bg-[#226640] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Host Family Bee Night
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Points System Guide */}
      <section className="relative overflow-hidden bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6">
        <SoftCardBackdrop variant="honey" intensity="subtle" />
        <div className="relative z-10 flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-[#E09114]" />
          <h3 className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
            How Spelling Points Work
          </h3>
        </div>
        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs text-[#516354] dark:text-[#A9BBA8]">
          <div>
            <div className="font-mono font-bold text-[#1C2B1E] dark:text-[#F2F7F0] mb-0.5">One / Two / Three Bee</div>
            <p>Earn +10, +20, or +30 base points for every word spelled accurately.</p>
          </div>
          <div>
            <div className="font-mono font-bold text-[#1C2B1E] dark:text-[#F2F7F0] mb-0.5">First-Try & Voice Bonuses</div>
            <p>Nail a word on try one for +5 to +10 extra points, plus +5 for spelling aloud in Voice Bee.</p>
          </div>
          <div>
            <div className="font-mono font-bold text-[#1C2B1E] dark:text-[#F2F7F0] mb-0.5">Combo Multipliers</div>
            <p>Spell 3 in a row for a 1.5x point boost, or 5 in a row to double (2x) every word!</p>
          </div>
          <div>
            <div className="font-mono font-bold text-[#1C2B1E] dark:text-[#F2F7F0] mb-0.5">Daily Bouquet Bonus</div>
            <p>Finish all words in your Daily Word List to collect a +50 pt sunshine bonus.</p>
          </div>
        </div>
      </section>
    </div>
  );
};
