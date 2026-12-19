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
import { Tooltip } from './Tooltip';

import { useWordBank } from '../hooks/useWordBank';
interface MiniGamesHubViewProps {
  onLaunchGame: (mode: PracticeMode, words: WordEntry[]) => void;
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

  const selectedWords = useMemo(() => {
    if (deckSource === 'daily') return dailyWords;
    if (deckSource === 'honeycomb') {
      const pool = redRevisionItems.length > 0 ? redRevisionItems : revisionItems;
      return pool.length > 0 ? pool.slice(0, 12).map((d) => d.entry) : dailyWords;
    }
    if (selectedSchoolListEntries) {
      if (selectedSchoolMiniRounds.length > 0) {
        const activeRound =
          selectedSchoolMiniRounds.find((r) => r.id === selectedMiniRoundId) ||
          selectedSchoolMiniRounds[0];
        return activeRound.entries;
      }
      return selectedSchoolListEntries;
    }
    const tierKey = deckSource as BeeTier;
    const pool = WORD_BANK_BY_TIER[tierKey] || WORD_BANK_BY_TIER.one_bee;
    const unmastered = pool.filter((w) => progressMap[w.id]?.status !== 'mastered');
    const source = unmastered.length >= 8 ? unmastered : pool;
    return source.slice(0, 8);
  }, [
    dailyWords,
    deckSource,
    progressMap,
    redRevisionItems,
    revisionItems,
    selectedMiniRoundId,
    selectedSchoolListEntries,
    selectedSchoolMiniRounds,
  ]);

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
  }> = [
    {
      mode: 'voice_bee',
      title: 'Voice Spelling Bee',
      subtitle:
        'Step up to Zinnia Bee’s stage! Hear pronunciation, request Word History or a Sentence clue, and spell aloud letter by letter.',
      pointsLine: `+${activeTierMeta.basePoints + 5} pts/word · +5 Voice Bee bonus · up to 2x Combo`,
      icon: <Mic className="w-6 h-6" />,
      accentBg: '#FEF5DF',
      accentText: '#C27A0A',
      cta: 'Play Voice Bee',
    },
    {
      mode: 'scramble',
      title: 'Letter Scramble',
      subtitle:
        'Snap warm wooden letter tiles into place with cozy ASMR wood clicks, gentle syllable hints, and zero stressful timers.',
      pointsLine: `+${activeTierMeta.basePoints} pts/word · +${activeTierMeta.firstTryBonus} first-try bonus · up to 2x Combo`,
      icon: <Puzzle className="w-6 h-6" />,
      accentBg: '#E8F5EC',
      accentText: '#2A7D4F',
      cta: 'Play Letter Scramble',
    },
    {
      mode: 'flashcards',
      title: 'Animated Flash Cards',
      subtitle:
        'Hear each word pronounced without seeing the spelling—flip for masked sentence and word history clues, type it right, and advance!',
      pointsLine: `+${activeTierMeta.basePoints} pts/word · +${activeTierMeta.firstTryBonus} first-try bonus · up to 2x Combo`,
      icon: <Layers className="w-6 h-6" />,
      accentBg: '#E9F4FB',
      accentText: '#1F6899',
      cta: 'Play Flash Cards',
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
        <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4 sm:p-5">
          <MiniRoundPicker
            entries={selectedSchoolListEntries}
            progressMap={progressMap}
            selectedRoundId={selectedMiniRoundId}
            onSelectRound={(roundId) => setSelectedMiniRoundId(roundId)}
            onLaunch={(mode, words) => onLaunchGame(mode, words)}
          />
        </div>
      )}

      {/* Kid Revision List & 3-Round Revision Callout */}
      <div className="bg-[#FEF5DF]/70 dark:bg-[#2E2514]/80 border border-[#EFE0B8] dark:border-[#5A461C] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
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
          className="px-4 py-2.5 min-h-[40px] rounded-xl bg-white dark:bg-[#18251C] border border-[#EFE0B8] dark:border-[#5A461C] text-[#8A5A0A] dark:text-[#FDE68A] text-xs font-bold hover:bg-[#FFF9E8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Open Revision List
        </button>
      </div>

      {/* 4 Core Mini-Game Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {games.map((g) => (
          <div
            key={g.mode}
            className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl p-6 flex flex-col justify-between gap-6 hover:border-[#B6C7AC] dark:hover:border-[#496953] transition-colors"
          >
            <div className="space-y-4">
              <div
                className="w-13 h-13 rounded-2xl flex items-center justify-center"
                style={{ backgroundColor: g.accentBg, color: g.accentText }}
              >
                {g.icon}
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] mb-2">
                  {g.title}
                </h2>
                <p className="text-sm text-[#516354] dark:text-[#A9BBA8] leading-relaxed">{g.subtitle}</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="pt-4 border-t border-[#EDF3E7] dark:border-[#24362A] text-xs font-mono text-[#516354] dark:text-[#A9BBA8]">
                {g.pointsLine}
              </div>
              <button
                type="button"
                onClick={() => {
                  asmrAudio.playHoneyPlop();
                  onLaunchGame(g.mode, selectedWords);
                }}
                className="w-full py-3.5 px-5 rounded-xl bg-[#1C2B1E] text-white dark:bg-[#F5B82E] dark:text-[#1C2B1E] font-display font-bold text-sm hover:bg-[#2A7D4F] dark:hover:bg-[#FBBF24] transition-colors cursor-pointer"
              >
                {g.cta}
              </button>
            </div>
          </div>
        ))}

        {/* 4th Core Mini-Game: Pattern Builder (Tricky Spots) */}
        <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl p-6 flex flex-col justify-between gap-6 hover:border-[#B6C7AC] dark:hover:border-[#496953] transition-colors">
          <div className="space-y-4">
            <div className="w-13 h-13 rounded-2xl flex items-center justify-center bg-[#F3EDFB] text-[#6D3FB8]">
              <Shapes className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] mb-2">
                Pattern Builder
              </h2>
              <p className="text-sm text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                Train your spelling eye on tricky spots — double letters, silent letters, vowel teams, soft C/G, and classical endings.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="pt-4 border-t border-[#EDF3E7] dark:border-[#24362A] text-xs font-mono text-[#516354] dark:text-[#A9BBA8]">
              7 orthographic pattern filters · +{activeTierMeta.basePoints} pts/word · first-try streaks
            </div>
            <button
              type="button"
              onClick={() => {
                asmrAudio.playHoneyPlop();
                onLaunchPatternBuilder(selectedWords);
              }}
              className="w-full py-3.5 px-5 rounded-xl bg-[#1C2B1E] text-white dark:bg-[#F5B82E] dark:text-[#1C2B1E] font-display font-bold text-sm hover:bg-[#2A7D4F] dark:hover:bg-[#FBBF24] transition-colors cursor-pointer"
            >
              Play Pattern Builder
            </button>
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-[#FEF5DF]/65 dark:bg-[#2E2514]/70 border border-[#EFE0B8] dark:border-[#5A461C] rounded-3xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white dark:bg-[#18251C] border border-[#EFE0B8] dark:border-[#5A461C] flex items-center justify-center text-[#C27A0A] dark:text-[#F5B82E]">
                <Trophy className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-display text-xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  Mock Spelling Bee Stage
                </h3>
                <p className="text-sm text-[#516354] dark:text-[#A9BBA8] mt-1 leading-relaxed">
                  Survival or 10-Word Stage Mock with official Scripps 2:00 + 0:30 clock, hidden letter counts, and a downloadable Champion Certificate PNG.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                asmrAudio.playHoneyPlop();
                onLaunchMockBee();
              }}
              className="w-full py-3.5 px-5 rounded-xl bg-[#E09114] text-white font-display font-bold text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer"
            >
              Enter Mock Bee Stage
            </button>
          </div>

          <div className="bg-[#E8F5EC]/75 dark:bg-[#152E21]/75 border border-[#C6E5D0] dark:border-[#28543C] rounded-3xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white dark:bg-[#18251C] border border-[#C6E5D0] dark:border-[#28543C] flex items-center justify-center text-[#2A7D4F] dark:text-[#4ADE80]">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-display text-xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  Pass-and-Play Family Bee Night
                </h3>
                <p className="text-sm text-[#516354] dark:text-[#A9BBA8] mt-1 leading-relaxed">
                  2–4 players share one screen with privacy handoffs, fair per-player Bee Tier handicaps (kids vs. parents), and a Winner Certificate!
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                asmrAudio.playHoneyPlop();
                onLaunchFamilyBee();
              }}
              className="w-full py-3.5 px-5 rounded-xl bg-[#2A7D4F] text-white font-display font-bold text-sm hover:bg-[#226640] transition-colors cursor-pointer"
            >
              Host Family Bee Night
            </button>
          </div>
        </div>
      </section>

      {/* Points System Guide */}
      <section className="bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-[#E09114]" />
          <h3 className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
            How Spelling Points Work
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs text-[#516354] dark:text-[#A9BBA8]">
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
