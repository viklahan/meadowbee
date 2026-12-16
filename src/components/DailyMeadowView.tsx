import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Flame,
  Layers,
  Mic,
  Puzzle,
  Sparkles,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import type { BeeTier, PracticeMode, WordEntry } from '../types';
import { useFamily } from '../context/FamilyContext';
import { buildDailyWordList, getTierCounts, TOTAL_WORD_COUNT } from '../data/wordBank';
import { ASSETS, getMeadowRank, TIER_META } from '../data/badgesAndRanks';
import { asmrAudio } from '../utils/asmrAudio';
import { speakText } from '../utils/speechEngine';
import { ChildAvatarIcon, StorybookImage } from './MeadowArtwork';
import { GiftIconSvg } from './GiftArtwork';
import { WordCluePanel } from './WordCluePanel';
import { Tooltip } from './Tooltip';

interface DailyMeadowViewProps {
  onStartMode: (mode: PracticeMode, customWords?: WordEntry[]) => void;
}

export const DailyMeadowView: React.FC<DailyMeadowViewProps> = ({ onStartMode }) => {
  const { activeChild, childrenList, selectChild, progressMap, updateChildProfile } = useFamily();
  const [inspectWord, setInspectWord] = useState<WordEntry | null>(null);

  const dailyWords = useMemo(
    () => buildDailyWordList(activeChild, progressMap),
    [activeChild, progressMap]
  );

  const tierCounts = useMemo(() => getTierCounts(), []);
  const rank = getMeadowRank(activeChild.points);
  const completedTodayCount = activeChild.dailyCompletedWordIds.length;
  const dailyPct = Math.min(100, Math.round((completedTodayCount / activeChild.dailyGoal) * 100));

  const rankProgressPct = rank.nextPoints
    ? Math.min(
        100,
        Math.round(((activeChild.points - rank.minPoints) / (rank.nextPoints - rank.minPoints)) * 100)
      )
    : 100;

  const handleTierSwitch = (tier: BeeTier) => {
    asmrAudio.playWoodTap(tier === 'one_bee' ? 1 : tier === 'two_bee' ? 3 : 5);
    void updateChildProfile(activeChild.id, { activeTier: tier });
  };

  const activeTierMeta = TIER_META[activeChild.activeTier];

  return (
    <div className="space-y-8">
      {/* Sunny Storybook Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[#DCE5D5] bg-white">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Content */}
          <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-between gap-6">
            <div>
              {/* Child switcher & clean inline metadata (Zero-pill discipline) */}
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div className="flex items-center gap-3">
                  <ChildAvatarIcon avatarId={activeChild.avatarId} size="md" />
                  <div>
                    <div className="text-xs font-medium text-[#516354]">
                      Active Speller · {activeTierMeta.label} · {TOTAL_WORD_COUNT.toLocaleString()} Practice Words
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="font-display text-lg font-bold text-[#1C2B1E]">
                        Hi, {activeChild.name}!
                      </span>
                      {childrenList.length > 1 && (
                        <select
                          aria-label="Switch child profile"
                          value={activeChild.id}
                          onChange={(e) => {
                            asmrAudio.playHoneyPlop();
                            selectChild(e.target.value);
                          }}
                          className="text-xs font-semibold text-[#2A7D4F] bg-[#F2F6EC] border border-[#DCE5D5] rounded-lg px-2 py-1 cursor-pointer"
                        >
                          {childrenList.map((c) => (
                            <option key={c.id} value={c.id}>
                              Switch: {c.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold tracking-tight text-[#1C2B1E] leading-[1.12] text-balance mb-3">
                Ready to spell your sunny daily words?
              </h1>
              <p className="text-base text-[#516354] max-w-xl leading-relaxed">
                Listen to pronunciation, uncover each word’s history, hear it in a sentence, and earn Spelling Points for every correct word.
              </p>
            </div>

            {/* Primary CTA + Secondary Mini-Game Shortcuts */}
            <div className="flex flex-wrap items-center gap-3">
              <Tooltip content="Spell aloud using your microphone or letter pad (+5 Voice Bee bonus)">
                <button
                  type="button"
                  onClick={() => {
                    asmrAudio.playHoneyPlop();
                    onStartMode('voice_bee', dailyWords);
                  }}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 min-h-[50px] rounded-2xl bg-[#E09114] text-white font-display font-bold text-base hover:bg-[#C27A0A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Mic className="w-5 h-5" />
                  <span>Start Voice Spelling Bee</span>
                </button>
              </Tooltip>

              <Tooltip content="Hear each word pronounced and type the spelling to advance">
                <button
                  type="button"
                  onClick={() => {
                    asmrAudio.playPaperFlip();
                    onStartMode('flashcards', dailyWords);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-3.5 min-h-[50px] rounded-2xl bg-[#F2F6EC] text-[#1C2B1E] border border-[#DCE5D5] font-semibold text-sm hover:bg-[#E7EFE0] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Layers className="w-4 h-4 text-[#2A7D4F]" />
                  <span>Flash Cards</span>
                </button>
              </Tooltip>

              <Tooltip content="Arrange scrambled wooden letter tiles to build each word">
                <button
                  type="button"
                  onClick={() => {
                    asmrAudio.playWoodTap(3);
                    onStartMode('scramble', dailyWords);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-3.5 min-h-[50px] rounded-2xl bg-[#F2F6EC] text-[#1C2B1E] border border-[#DCE5D5] font-semibold text-sm hover:bg-[#E7EFE0] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Puzzle className="w-4 h-4 text-[#C27A0A]" />
                  <span>Letter Scramble</span>
                </button>
              </Tooltip>
            </div>
          </div>

          {/* Right Storybook Illustration Split */}
          <div className="lg:col-span-5 relative min-h-[240px] lg:min-h-full bg-[#FEF5DF]">
            <StorybookImage
              src={ASSETS.heroBackdrop}
              alt="Sunlit storybook wildflower meadow with beehive under flowering apple tree"
              className="w-full h-full object-cover"
              fallbackLabel="Sunny Storybook Meadow"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1C2B1E]/65 via-transparent to-transparent flex items-end p-5">
              <div className="flex items-center gap-3 bg-white/95 backdrop-blur-sm rounded-2xl p-3 border border-[#EFE0B8] w-full">
                <div className="relative w-12 h-12 shrink-0 animate-float-gentle">
                  <div className="w-12 h-12 rounded-full overflow-hidden border border-[#E09114] bg-[#FEF5DF]">
                    <StorybookImage
                      src={ASSETS.mascotZinnia}
                      alt="Zinnia Bee"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {activeChild.equippedCostumeId && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-7 h-7 pointer-events-none">
                      <GiftIconSvg giftId={activeChild.equippedCostumeId} className="w-7 h-7" />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold text-[#1C2B1E]">
                    Zinnia Bee’s Tip
                  </div>
                  <p className="text-xs text-[#516354] leading-snug">
                    Finish today’s {activeChild.dailyGoal} words for a <span className="font-mono font-bold text-[#C27A0A]">+50 pt</span> bouquet bonus!
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column Kid Progress & Points Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Tooltip content="Earn +10 to +30 points for every correct spelling, plus streak multipliers!" className="w-full">
          <div className="w-full p-5 rounded-2xl bg-white border border-[#DCE5D5]">
            <div className="flex items-center justify-between text-xs font-medium text-[#516354] mb-1">
              <span>Spelling Points</span>
              <Star className="w-4 h-4 text-[#E09114]" />
            </div>
            <div className="font-mono text-2xl sm:text-3xl font-bold text-[#1C2B1E] tabular-nums">
              {activeChild.points.toLocaleString()}
            </div>
            <div className="text-xs text-[#2A7D4F] font-medium mt-1 tabular-nums">
              +{activeChild.todayPoints} earned today
            </div>
          </div>
        </Tooltip>

        <Tooltip content="Complete all daily words to unlock a +50 pt Daily Bouquet Bonus!" className="w-full">
          <div className="w-full p-5 rounded-2xl bg-white border border-[#DCE5D5]">
            <div className="flex items-center justify-between text-xs font-medium text-[#516354] mb-1">
              <span>Today’s Bouquet</span>
              <Sparkles className="w-4 h-4 text-[#2A7D4F]" />
            </div>
            <div className="font-mono text-2xl sm:text-3xl font-bold text-[#1C2B1E] tabular-nums">
              {Math.min(completedTodayCount, activeChild.dailyGoal)} / {activeChild.dailyGoal}
            </div>
            <div className="w-full h-2 bg-[#EDF3E7] rounded-full overflow-hidden mt-2">
              <div
                className="h-full bg-[#2A7D4F] rounded-full transition-all duration-300"
                style={{ width: `${dailyPct}%` }}
              />
            </div>
          </div>
        </Tooltip>

        <Tooltip content="Practice at least one word each day to keep your sunny streak growing" className="w-full">
          <div className="w-full p-5 rounded-2xl bg-white border border-[#DCE5D5]">
            <div className="flex items-center justify-between text-xs font-medium text-[#516354] mb-1">
              <span>Meadow Streak</span>
              <Flame className="w-4 h-4 text-[#D95B43]" />
            </div>
            <div className="font-mono text-2xl sm:text-3xl font-bold text-[#1C2B1E] tabular-nums">
              {activeChild.streakDays} {activeChild.streakDays === 1 ? 'day' : 'days'}
            </div>
            <div className="text-xs text-[#516354] mt-1 tabular-nums">
              Best combo: {activeChild.bestCombo} in a row
            </div>
          </div>
        </Tooltip>

        <Tooltip content="Level up your Meadow Rank from Clover Sprout to Meadow Champion as points grow" className="w-full">
          <div className="w-full p-5 rounded-2xl bg-white border border-[#DCE5D5]">
            <div className="flex items-center justify-between text-xs font-medium text-[#516354] mb-1">
              <span>Meadow Rank</span>
              <Award className="w-4 h-4 text-[#1F6899]" />
            </div>
            <div className="font-display text-xl font-bold text-[#1C2B1E] truncate">
              {rank.name}
            </div>
            <div className="w-full h-2 bg-[#FEF5DF] rounded-full overflow-hidden mt-2">
              <div
                className="h-full bg-[#E09114] rounded-full transition-all duration-300"
                style={{ width: `${rankProgressPct}%` }}
              />
            </div>
            <div className="text-xs text-[#516354] mt-1 tabular-nums">
              {rank.nextPoints ? `${rank.nextPoints - activeChild.points} pts to next rank` : 'Top Meadow Rank!'}
            </div>
          </div>
        </Tooltip>
      </section>

      {/* Bee Tier Selector (One Bee / Two Bee / Three Bee) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#1C2B1E]">
              Choose Your Spelling Bee Level
            </h2>
            <p className="text-sm text-[#516354]">
              Practice words organized from beginner to champion.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(['one_bee', 'two_bee', 'three_bee'] as BeeTier[]).map((tier) => {
            const meta = TIER_META[tier];
            const isSelected = activeChild.activeTier === tier;
            return (
              <button
                key={tier}
                type="button"
                onClick={() => handleTierSwitch(tier)}
                className={`text-left p-5 rounded-2xl border transition-all cursor-pointer flex items-center gap-4 ${
                  isSelected
                    ? 'bg-white border-2 border-[#E09114] shadow-[0_6px_20px_rgba(224,145,20,0.12)]'
                    : 'bg-white border-[#DCE5D5] hover:border-[#B6C7AC]'
                }`}
              >
                <div className="w-14 h-14 rounded-full overflow-hidden border border-[#E5CFA0] bg-[#FEF5DF] shrink-0">
                  <StorybookImage
                    src={meta.badgeImage}
                    alt={meta.label}
                    className="w-full h-full object-cover scale-105"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-lg font-bold text-[#1C2B1E]">
                      {meta.label}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#C27A0A] tabular-nums">
                      +{meta.basePoints} pts/word
                    </span>
                  </div>
                  <p className="text-xs text-[#516354] mt-0.5 line-clamp-2">{meta.subtitle}</p>
                  <div className="text-xs font-mono text-[#516354] mt-1 tabular-nums">
                    {tierCounts[tier].toLocaleString()} words{isSelected ? ' · Active' : ''}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Today's Daily Word List */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#1C2B1E]">
              Today’s Daily Word List
            </h2>
            <p className="text-sm text-[#516354]">
              Tap any word to hear pronunciation, read the history of the word, and see it in a sentence.
            </p>
          </div>
          <div className="text-xs font-medium text-[#516354] tabular-nums">
            Showing {dailyWords.length} personalized {activeTierMeta.label} words
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-3.5">
          {dailyWords.map((entry, idx) => {
            const wp = progressMap[entry.id];
            const isDoneToday = activeChild.dailyCompletedWordIds.includes(entry.id);
            const isFocus = activeChild.focusWordIds.includes(entry.id);
            const tierMeta = TIER_META[entry.tier];

            return (
              <div
                key={entry.id}
                className="bg-white border border-[#DCE5D5] rounded-2xl p-4 sm:p-5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-4 gap-y-3 min-w-0 hover:border-[#B6C7AC] transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono text-sm font-bold shrink-0 ${
                      isDoneToday
                        ? 'bg-[#E8F5EC] text-[#2A7D4F]'
                        : 'bg-[#F2F6EC] text-[#516354]'
                    }`}
                  >
                    {isDoneToday ? <CheckCircle2 className="w-5 h-5" /> : idx + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="font-display text-xl font-bold text-[#1C2B1E]">
                        {entry.word}
                      </span>
                      <span className="font-mono text-xs text-[#516354]">
                        /{entry.pronunciation}/
                      </span>
                    </div>
                    <div
                      className="text-xs text-[#516354] mt-0.5 truncate"
                      title="Mastered = spelled right on the first try, or right twice. Practicing = still learning it. Parent Focus = a grown-up picked this word for you."
                    >
                      {entry.partOfSpeech} · {entry.origin}
                      {wp?.status === 'mastered' ? ' · Mastered' : wp?.status === 'practicing' ? ' · Practicing' : ''}
                      {isFocus ? ' · Parent Focus' : ''} · +{tierMeta.basePoints} pts
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Tooltip content="Hear pronunciation aloud">
                    <button
                      type="button"
                      aria-label={`Hear pronunciation of ${entry.word}`}
                      onClick={() => {
                        asmrAudio.playHoneyPlop();
                        speakText(entry.word);
                      }}
                      className="w-10 h-10 rounded-xl bg-[#FEF5DF] text-[#C27A0A] hover:bg-[#FCEBBF] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </Tooltip>
                  <Tooltip content="See pronunciation, word history & example sentence">
                    <button
                      type="button"
                      onClick={() => {
                        asmrAudio.playPaperFlip();
                        setInspectWord(entry);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#F2F6EC] text-[#1C2B1E] text-xs font-semibold hover:bg-[#E6EFE0] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#2A7D4F]" />
                      <span>Word Story</span>
                    </button>
                  </Tooltip>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Word Story Modal (Pronunciation, History of the Word, Word in a Sentence) */}
      {inspectWord && (
        <div
          className="fixed inset-0 z-50 bg-[#1C2B1E]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setInspectWord(null)}
        >
          <div
            className="bg-white border border-[#DCE5D5] rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <div className="text-xs font-medium text-[#516354] mb-1">
                  {TIER_META[inspectWord.tier].label}
                </div>
                <h3 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1C2B1E]">
                  {inspectWord.word}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close word story"
                onClick={() => setInspectWord(null)}
                className="w-10 h-10 rounded-xl bg-[#F2F6EC] text-[#516354] hover:text-[#1C2B1E] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <WordCluePanel entry={inspectWord} quizMode={false} />

            <div className="mt-6 pt-5 border-t border-[#DCE5D5] flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  const target = inspectWord;
                  setInspectWord(null);
                  onStartMode('voice_bee', [target, ...dailyWords.filter((w) => w.id !== target.id).slice(0, 4)]);
                }}
                className="px-5 py-2.5 rounded-xl bg-[#E09114] text-white font-semibold text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer"
              >
                Spell This Word Aloud
              </button>
              <button
                type="button"
                onClick={() => setInspectWord(null)}
                className="px-4 py-2.5 rounded-xl bg-[#F2F6EC] text-[#1C2B1E] font-semibold text-sm hover:bg-[#E7EFE0] transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
