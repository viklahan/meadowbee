import React, { useMemo, useState } from 'react';
import { Layers, Mic, Puzzle, Sparkles, Volume2 } from 'lucide-react';
import type { BeeTier, PracticeMode, WordEntry } from '../types';
import { useFamily } from '../context/FamilyContext';
import { buildDailyWordList, WORD_BANK_BY_TIER } from '../data/wordBank';
import { TIER_META } from '../data/badgesAndRanks';
import { asmrAudio } from '../utils/asmrAudio';
import { Tooltip } from './Tooltip';

interface MiniGamesHubViewProps {
  onLaunchGame: (mode: PracticeMode, words: WordEntry[]) => void;
}

export const MiniGamesHubView: React.FC<MiniGamesHubViewProps> = ({ onLaunchGame }) => {
  const { activeChild, progressMap, settings, toggleSound } = useFamily();
  const [deckSource, setDeckSource] = useState<'daily' | BeeTier>('daily');

  const dailyWords = useMemo(
    () => buildDailyWordList(activeChild, progressMap),
    [activeChild, progressMap]
  );

  const selectedWords = useMemo(() => {
    if (deckSource === 'daily') return dailyWords;
    const pool = WORD_BANK_BY_TIER[deckSource];
    // Take a fresh rotating slice of 8 words from the selected tier
    const unmastered = pool.filter((w) => progressMap[w.id]?.status !== 'mastered');
    const source = unmastered.length >= 8 ? unmastered : pool;
    return source.slice(0, 8);
  }, [dailyWords, deckSource, progressMap]);

  const activeTierMeta = TIER_META[deckSource === 'daily' ? activeChild.activeTier : deckSource];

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
          <div className="text-xs font-medium text-[#516354] mb-1">
            Interactive Spelling Meadow · Earn Spelling Points on Every Correct Word
          </div>
          <h1 className="font-display text-3xl font-extrabold text-[#1C2B1E]">
            Choose a Spelling Mini-Game
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Tooltip content="Toggle gentle wood clicks, page flips, and celebration chimes">
            <button
              type="button"
              onClick={toggleSound}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#DCE5D5] text-xs font-semibold text-[#1C2B1E] hover:bg-[#F2F6EC] cursor-pointer"
            >
              <Volume2 className={`w-4 h-4 ${settings.soundEnabled ? 'text-[#2A7D4F]' : 'text-[#8A998C]'}`} />
              <span>ASMR Sounds: {settings.soundEnabled ? 'On' : 'Muted'}</span>
            </button>
          </Tooltip>

          <div className="inline-flex flex-wrap max-w-full items-center gap-1 p-1 bg-[#F2F6EC] border border-[#DCE5D5] rounded-xl">
            {(
              [
                { id: 'daily', label: `Daily List (${dailyWords.length})` },
                { id: 'one_bee', label: 'One Bee' },
                { id: 'two_bee', label: 'Two Bee' },
                { id: 'three_bee', label: 'Three Bee' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  asmrAudio.playWoodTap(2);
                  setDeckSource(opt.id);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  deckSource === opt.id
                    ? 'bg-white text-[#1C2B1E] shadow-xs'
                    : 'text-[#516354] hover:text-[#1C2B1E]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 3 Mini-Game Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {games.map((g) => (
          <div
            key={g.mode}
            className="bg-white border border-[#DCE5D5] rounded-3xl p-6 flex flex-col justify-between gap-6 hover:border-[#B6C7AC] transition-colors"
          >
            <div className="space-y-4">
              <div
                className="w-13 h-13 rounded-2xl flex items-center justify-center"
                style={{ backgroundColor: g.accentBg, color: g.accentText }}
              >
                {g.icon}
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold text-[#1C2B1E] mb-2">
                  {g.title}
                </h2>
                <p className="text-sm text-[#516354] leading-relaxed">{g.subtitle}</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="pt-4 border-t border-[#EDF3E7] text-xs font-mono text-[#516354]">
                {g.pointsLine}
              </div>
              <button
                type="button"
                onClick={() => {
                  asmrAudio.playHoneyPlop();
                  onLaunchGame(g.mode, selectedWords);
                }}
                className="w-full py-3.5 px-5 rounded-xl bg-[#1C2B1E] text-white font-display font-bold text-sm hover:bg-[#2A7D4F] transition-colors cursor-pointer"
              >
                {g.cta}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Points System Guide */}
      <section className="bg-[#F2F6EC] border border-[#DCE5D5] rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-[#E09114]" />
          <h3 className="font-display text-base font-bold text-[#1C2B1E]">
            How Spelling Points Work
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs text-[#516354]">
          <div>
            <div className="font-mono font-bold text-[#1C2B1E] mb-0.5">One / Two / Three Bee</div>
            <p>Earn +10, +20, or +30 base points for every word spelled accurately.</p>
          </div>
          <div>
            <div className="font-mono font-bold text-[#1C2B1E] mb-0.5">First-Try & Voice Bonuses</div>
            <p>Nail a word on try one for +5 to +10 extra points, plus +5 for spelling aloud in Voice Bee.</p>
          </div>
          <div>
            <div className="font-mono font-bold text-[#1C2B1E] mb-0.5">Combo Multipliers</div>
            <p>Spell 3 in a row for a 1.5x point boost, or 5 in a row to double (2x) every word!</p>
          </div>
          <div>
            <div className="font-mono font-bold text-[#1C2B1E] mb-0.5">Daily Bouquet Bonus</div>
            <p>Finish all words in your Daily Word List to collect a +50 pt sunshine bonus.</p>
          </div>
        </div>
      </section>
    </div>
  );
};
