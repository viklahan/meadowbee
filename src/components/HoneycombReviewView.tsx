import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Flame,
  Layers,
  Mic,
  Play,
  RotateCw,
  Shuffle,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { KidRevisionItem, PracticeMode, WordEntry } from '../types';
import { useFamily } from '../context/FamilyContext';
import { ASSETS, COMEBACK_MASTERY_BONUS } from '../data/badgesAndRanks';
import { buildKidRevisionList, buildRevisionQueue } from '../utils/memoryTricks';
import { speakText } from '../utils/speechEngine';
import { asmrAudio } from '../utils/asmrAudio';
import { StorybookImage } from './MeadowArtwork';
import { GiftIconSvg } from './GiftArtwork';
import { MemoryTrickCard } from './MemoryTrickCard';
import { HelpTip, Tooltip } from './Tooltip';

interface HoneycombReviewViewProps {
  onLaunchPractice: (mode: PracticeMode, words: WordEntry[], label: string) => void;
  onStartFullRevision: (params: {
    orderedWords: WordEntry[];
    wrongWordIds: string[];
    wrongCount: number;
    rightCount: number;
  }) => void;
  onBack: () => void;
}

const MODE_LABELS: Record<PracticeMode, string> = {
  voice_bee: 'Voice Bee',
  flashcards: 'Flash Cards',
  scramble: 'Letter Scramble',
};

/**
 * Renders the child's wrong spelling with subtle letter-by-letter mismatch cues against the target word.
 */
const AnswerDiffDisplay: React.FC<{ kidAnswer: string; correctWord: string }> = ({
  kidAnswer,
  correctWord,
}) => {
  const cleanKid = kidAnswer.toLowerCase();
  const cleanTarget = correctWord.toLowerCase();
  if (!cleanKid) {
    return <span className="italic text-[#A63A24]/80">missed attempt</span>;
  }

  return (
    <span className="font-mono font-bold tracking-wide">
      {cleanKid.split('').map((ch, idx) => {
        const matchesPos = cleanTarget[idx] === ch;
        return (
          <span
            key={`${idx}_${ch}`}
            className={
              matchesPos
                ? 'text-[#7C3120]'
                : 'text-[#C62828] underline decoration-[#D95B43] decoration-2 underline-offset-2'
            }
          >
            {ch}
          </span>
        );
      })}
    </span>
  );
};

export const HoneycombReviewView: React.FC<HoneycombReviewViewProps> = ({
  onLaunchPractice,
  onStartFullRevision,
  onBack,
}) => {
  const { activeChild, progressMap, customWordLists } = useFamily();
  const [filterMode, setFilterMode] = useState<'all' | 'red' | 'green'>('all');
  const [includeAllRight, setIncludeAllRight] = useState(false);

  const revisionItems = useMemo(
    () => buildKidRevisionList(activeChild, progressMap, customWordLists),
    [activeChild, progressMap, customWordLists]
  );

  const counts = useMemo(() => {
    let red = 0;
    let green = 0;
    for (const item of revisionItems) {
      if (item.isRed) red += 1;
      else green += 1;
    }
    return { red, green, total: revisionItems.length };
  }, [revisionItems]);

  const revisionQueue = useMemo(
    () => buildRevisionQueue(revisionItems, includeAllRight),
    [revisionItems, includeAllRight]
  );

  const visibleItems = useMemo(() => {
    if (filterMode === 'red') return revisionItems.filter((item) => item.isRed);
    if (filterMode === 'green') return revisionItems.filter((item) => !item.isRed);
    return revisionItems;
  }, [revisionItems, filterMode]);

  const handleStartFullRevision = () => {
    if (revisionQueue.orderedWords.length === 0) return;
    asmrAudio.playHoneyPlop();
    onStartFullRevision({
      orderedWords: revisionQueue.orderedWords,
      wrongWordIds: revisionQueue.wrongWordIds,
      wrongCount: revisionQueue.wrongWords.length,
      rightCount: revisionQueue.rightWords.length,
    });
  };

  const handlePracticeSingleWord = (item: KidRevisionItem, mode: PracticeMode) => {
    asmrAudio.playWoodTap(4);
    onLaunchPractice(mode, [item.entry], `Revision Practice · ${item.entry.word}`);
  };

  return (
    <div className="space-y-8">
      {/* Top Navigation & Header Banner */}
      <section className="bg-white border border-[#DCE5D5] rounded-3xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#516354] hover:text-[#1C2B1E] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Daily Meadow</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[#516354]">
              MeadowBee · Part of Beuk Studio · Kid Revision List &amp; Honeycomb Review
            </span>
            <HelpTip
              align="left"
              text="Every spelling answer you enter is saved under your account. Red words are ones you missed—tap Start Revision to run all Red (wrong) words first, then Green (right) words, across all 3 Bee Rounds!"
            />
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C2B1E] tracking-tight">
            {activeChild.name}’s Answer Revision List
          </h1>

          <p className="text-sm text-[#516354] leading-relaxed">
            Review every answer you’ve provided—<strong className="text-[#A63A24]">Red words</strong> show your exact spelling mistake alongside a Memory Trick. Tap{' '}
            <strong className="text-[#1C2B1E]">Start Revision</strong> to practice wrong words first, then right words across all 3 Bee Rounds and earn{' '}
            <span className="font-mono font-bold text-[#9A5F08]">
              +{COMEBACK_MASTERY_BONUS} bonus pts
            </span>{' '}
            for every Red word you flip to Green!
          </p>
        </div>

        <div className="flex items-center gap-4 shrink-0 self-start lg:self-center">
          <div className="bg-[#FEF5DF] border border-[#EFE0B8] rounded-2xl px-4 py-3 text-left">
            <div className="text-[11px] font-semibold text-[#8A5A0A]">Red → Green Comeback</div>
            <div className="font-mono text-xl font-extrabold text-[#1C2B1E] tabular-nums mt-0.5">
              +{COMEBACK_MASTERY_BONUS} pts / word
            </div>
          </div>
          <div className="relative w-18 h-18 hidden sm:block shrink-0 animate-float-gentle">
            <div className="w-18 h-18 rounded-full overflow-hidden border-2 border-[#E09114] bg-[#FEF5DF]">
              <StorybookImage
                src={ASSETS.mascotZinnia}
                alt="Zinnia Bee"
                className="w-full h-full object-cover"
              />
            </div>
            {activeChild.equippedCostumeId && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-8 h-8 pointer-events-none">
                <GiftIconSvg giftId={activeChild.equippedCostumeId} className="w-8 h-8" />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3 Glanceable Kid Answer Status Metrics */}
      <section className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white border border-[#F2C3B7] rounded-2xl p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#A63A24]">
            <Flame className="w-3.5 h-3.5 text-[#D95B43]" />
            <span>Red · Wrong</span>
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-bold text-[#A63A24] tabular-nums mt-1">
            {counts.red}
          </div>
          <div className="text-[11px] text-[#516354] mt-0.5">Revised first in Start Revision</div>
        </div>

        <div className="bg-white border border-[#C6E5D0] rounded-2xl p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2A7D4F]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#2A7D4F]" />
            <span>Green · Right</span>
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-bold text-[#2A7D4F] tabular-nums mt-1">
            {counts.green}
          </div>
          <div className="text-[11px] text-[#516354] mt-0.5">Confirmed after Red words</div>
        </div>

        <div className="bg-white border border-[#DCE5D5] rounded-2xl p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C2B1E]">
            <RotateCw className="w-3.5 h-3.5 text-[#E09114]" />
            <span>Total Answered</span>
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-bold text-[#1C2B1E] tabular-nums mt-1">
            {counts.total}
          </div>
          <div className="text-[11px] text-[#516354] mt-0.5">Saved on {activeChild.name}’s profile</div>
        </div>
      </section>

      {revisionItems.length === 0 ? (
        /* Cheerful Empty State */
        <section className="bg-white border border-[#DCE5D5] rounded-3xl p-8 sm:p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#E8F5EC] border border-[#C6E5D0] text-[#2A7D4F] flex items-center justify-center mx-auto">
            <Sparkles className="w-7 h-7" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1C2B1E]">
              No Answers Logged Yet!
            </h2>
            <p className="text-sm text-[#516354] leading-relaxed">
              Once {activeChild.name} practices any word in Flash Cards, Letter Scramble, or Voice Spelling Bee, every answer will appear here—Red for wrong attempts and Green for clean spellings—ready for 3-Round Revision!
            </p>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-2xl bg-[#E09114] text-white font-display font-bold text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer"
          >
            <span>Practice Today’s Words</span>
          </button>
        </section>
      ) : (
        <>
          {/* Guided 3-Bee-Round "Start Revision" Banner */}
          <section className="bg-[#FEF5DF]/80 border-2 border-[#E09114] rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#8A5A0A]">
                <RotateCw className="w-4 h-4 text-[#E09114]" />
                <span>3-Round Guided Revision · Wrong First, Then Right</span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1C2B1E]">
                Run All 3 Bee Rounds in Order
              </h2>
              <p className="text-xs sm:text-sm text-[#516354] leading-relaxed">
                Practice{' '}
                <strong className="text-[#A63A24] font-mono tabular-nums">
                  {revisionQueue.wrongWords.length} Red (wrong)
                </strong>{' '}
                word{revisionQueue.wrongWords.length === 1 ? '' : 's'} first, then{' '}
                <strong className="text-[#2A7D4F] font-mono tabular-nums">
                  {revisionQueue.rightWords.length} Green (right)
                </strong>{' '}
                word{revisionQueue.rightWords.length === 1 ? '' : 's'} across{' '}
                <strong className="text-[#1C2B1E]">1. Flash Cards</strong> →{' '}
                <strong className="text-[#1C2B1E]">2. Letter Scramble</strong> →{' '}
                <strong className="text-[#1C2B1E]">3. Voice Spelling Bee</strong>.
              </p>

              {counts.green > 10 && (
                <div className="inline-flex p-1 bg-white rounded-xl border border-[#EFE0B8] mt-1">
                  <button
                    type="button"
                    onClick={() => {
                      asmrAudio.playWoodTap(2);
                      setIncludeAllRight(false);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      !includeAllRight ? 'bg-[#1C2B1E] text-white' : 'text-[#516354]'
                    }`}
                  >
                    All Red + 10 Recent Green ({counts.red + Math.min(10, counts.green)})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      asmrAudio.playWoodTap(3);
                      setIncludeAllRight(true);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      includeAllRight ? 'bg-[#1C2B1E] text-white' : 'text-[#516354]'
                    }`}
                  >
                    All Red + All Green ({counts.total})
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleStartFullRevision}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-4 min-h-[52px] rounded-2xl bg-[#E09114] text-white font-display font-extrabold text-base hover:bg-[#C27A0A] transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-[0_6px_18px_rgba(224,145,20,0.25)]"
            >
              <Play className="w-5 h-5" fill="currentColor" />
              <span>Start Revision ({revisionQueue.orderedWords.length} words)</span>
            </button>
          </section>

          {/* Filter Bar */}
          <section className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 bg-[#F2F6EC] rounded-xl border border-[#DCE5D5]">
              {(
                [
                  { id: 'all', label: `All Answers (${counts.total})` },
                  { id: 'red', label: `Red · Wrong (${counts.red})` },
                  { id: 'green', label: `Green · Right (${counts.green})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    asmrAudio.playWoodTap(2);
                    setFilterMode(tab.id);
                  }}
                  className={`px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    filterMode === tab.id
                      ? tab.id === 'red'
                        ? 'bg-[#D95B43] text-white'
                        : tab.id === 'green'
                          ? 'bg-[#2A7D4F] text-white'
                          : 'bg-white text-[#1C2B1E] shadow-xs'
                      : 'text-[#516354] hover:text-[#1C2B1E]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <span className="text-xs text-[#516354]">
              Red words stay at the top until spelled cleanly on Try 1.
            </span>
          </section>

          {/* Word-by-Word Answer Comparison Cards */}
          {visibleItems.length === 0 ? (
            <div className="bg-white border border-[#DCE5D5] rounded-2xl p-8 text-center text-sm text-[#516354]">
              {filterMode === 'red'
                ? 'Zero Red words right now—every answered word is Green!'
                : 'No Green words yet—spell a word cleanly on Try 1 to turn it Green!'}
            </div>
          ) : (
            <section className="grid md:grid-cols-2 gap-5">
              {visibleItems.map((item) => {
                const modeLabel = item.lastMode ? MODE_LABELS[item.lastMode] : 'Spelling Practice';
                return (
                  <article
                    key={item.entry.id}
                    className={`bg-white rounded-2xl p-5 flex flex-col justify-between gap-4 border-2 ${
                      item.isRed ? 'border-[#F2C3B7]' : 'border-[#C6E5D0]'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-xl font-extrabold text-[#1C2B1E]">
                              {item.entry.word}
                            </h3>
                            <Tooltip content="Hear this word pronounced clearly">
                              <button
                                type="button"
                                aria-label={`Pronounce ${item.entry.word}`}
                                onClick={() => speakText(item.entry.word)}
                                className="w-8 h-8 rounded-lg bg-[#F2F6EC] border border-[#DCE5D5] text-[#2A7D4F] hover:bg-[#E7EFE0] flex items-center justify-center cursor-pointer"
                              >
                                <Volume2 className="w-4 h-4" />
                              </button>
                            </Tooltip>
                          </div>
                          <div className="text-xs text-[#516354] font-mono tabular-nums mt-0.5">
                            {item.sourceLabel} · {modeLabel} · {item.accuracyPct}% accuracy
                          </div>
                        </div>

                        {item.isRed ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FCECE8] border border-[#F2C3B7] text-[#A63A24] text-[11px] font-bold shrink-0">
                            <AlertCircle className="w-3.5 h-3.5 text-[#D95B43]" />
                            <span>Red · Revise</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E8F5EC] border border-[#C6E5D0] text-[#2A7D4F] text-[11px] font-bold shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#2A7D4F]" />
                            <span>Green · Right</span>
                          </span>
                        )}
                      </div>

                      {/* Kid's Provided Answer Comparison Box */}
                      {item.isRed ? (
                        <div className="rounded-xl bg-[#FCECE8]/75 border border-[#F2C3B7] p-3 grid grid-cols-2 gap-3 text-xs">
                          <div>
                            <div className="text-[10px] font-semibold uppercase tracking-wide text-[#A63A24]">
                              {activeChild.name}’s Answer
                            </div>
                            <div className="mt-0.5 text-sm break-all">
                              <AnswerDiffDisplay
                                kidAnswer={item.wrongAnswer || item.kidAnswer}
                                correctWord={item.entry.word}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] font-semibold uppercase tracking-wide text-[#2A7D4F]">
                              Correct Spelling
                            </div>
                            <div className="mt-0.5 text-sm font-mono font-bold text-[#2A7D4F] break-all">
                              {item.entry.word}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-xl bg-[#E8F5EC]/70 border border-[#C6E5D0] p-3 flex items-center justify-between gap-3 text-xs">
                          <div>
                            <span className="text-[#516354]">{activeChild.name}’s Answer: </span>
                            <span className="font-mono font-bold text-[#2A7D4F]">
                              {item.kidAnswer || item.entry.word}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] font-semibold text-[#2A7D4F] tabular-nums">
                            {item.progress.streak}x streak
                          </span>
                        </div>
                      )}

                      <p className="text-xs text-[#516354] leading-relaxed">
                        {item.entry.definition ? (
                          <>
                            {item.entry.partOfSpeech && <span className="italic">{item.entry.partOfSpeech} — </span>}
                            {item.entry.definition}
                          </>
                        ) : (
                          <span className="italic">Definition not loaded yet.</span>
                        )}
                      </p>

                      {item.isRed && <MemoryTrickCard entry={item.entry} trick={item.trick} compact />}
                    </div>

                    {/* Single-Word Instant Practice Row */}
                    <div className="pt-3 border-t border-[#EDF3E7] flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-[#516354]">
                        Practice this word now:
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handlePracticeSingleWord(item, 'flashcards')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-lg bg-[#E8F5EC] text-[#2A7D4F] text-xs font-semibold hover:bg-[#D8EEDF] cursor-pointer"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>Cards</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePracticeSingleWord(item, 'scramble')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-lg bg-[#E9F4FB] text-[#1F6899] text-xs font-semibold hover:bg-[#D7EAF7] cursor-pointer"
                        >
                          <Shuffle className="w-3.5 h-3.5" />
                          <span>Scramble</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePracticeSingleWord(item, 'voice_bee')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-lg bg-[#FEF5DF] text-[#8A5A0A] text-xs font-semibold hover:bg-[#FBEBC2] cursor-pointer"
                        >
                          <Mic className="w-3.5 h-3.5" />
                          <span>Voice</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </>
      )}
    </div>
  );
};
