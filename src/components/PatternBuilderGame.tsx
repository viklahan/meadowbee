import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, Puzzle, RotateCcw, Sparkles, Volume2 } from 'lucide-react';
import type { WordEntry } from '../types';
import { useFamily } from '../context/FamilyContext';
import { useWordBank } from '../hooks/useWordBank';
import { WORD_BANK } from '../data/wordBank';
import { ASSETS, TIER_META } from '../data/badgesAndRanks';
import { asmrAudio } from '../utils/asmrAudio';
import { speakWord, stopSpeaking } from '../utils/speechEngine';
import { preloadWordAudio } from '../utils/liveDictionary';
import {
  PATTERN_FAMILIES,
  buildPatternChallenge,
  classifyWordPatterns,
  type PatternFamilyId,
} from '../utils/spellingPatterns';
import { WordCluePanel } from './WordCluePanel';
import { MemoryTrickCard } from './MemoryTrickCard';
import { CelebrationPetals, StorybookImage } from './MeadowArtwork';
import { WordCardBackdrop } from './WordCardBackdrop';
import { drawFreshRandomWords } from '../utils/wordShuffle';

interface PatternBuilderGameProps {
  /** Optional pre-selected deck (e.g. from Daily Meadow or Parent Hub drill). */
  words?: WordEntry[];
  initialPattern?: PatternFamilyId | 'all';
  onBack: () => void;
  onSwitchMode?: (mode: 'flashcards' | 'scramble' | 'voice_bee') => void;
}

export const PatternBuilderGame: React.FC<PatternBuilderGameProps> = ({
  words: suppliedWords,
  initialPattern = 'all',
  onBack,
  onSwitchMode,
}) => {
  const { activeChild, progressMap, recordWordAttempt, recordPracticeSession } = useFamily();
  const { version: wordBankVersion } = useWordBank();

  const [selectedPattern, setSelectedPattern] = useState<PatternFamilyId | 'all'>(initialPattern);
  const [roundNonce, setRoundNonce] = useState(0);
  const [index, setIndex] = useState(0);
  const [pickedOption, setPickedOption] = useState<string | null>(null);
  const [wrongPicks, setWrongPicks] = useState<string[]>([]);
  const [status, setStatus] = useState<'idle' | 'correct'>('idle');
  const [pointsText, setPointsText] = useState('');
  const [combo, setCombo] = useState(0);
  const [sessionPoints, setSessionPoints] = useState(0);
  const [firstTryCorrectCount, setFirstTryCorrectCount] = useState(0);
  const [completed, setCompleted] = useState(false);

  const startedAtRef = useRef(Date.now());
  const busyRef = useRef(false);
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);

  const deck = useMemo(() => {
    void wordBankVersion;
    void roundNonce;
    const activeTier = activeChild?.activeTier || 'one_bee';

    const source = suppliedWords && suppliedWords.length > 0
      ? suppliedWords
      : WORD_BANK.filter((w) => w.tier === activeTier || activeTier === 'three_bee');

    const matching =
      selectedPattern === 'all'
        ? source.filter((w) => classifyWordPatterns(w).length > 0)
        : source.filter((w) => classifyWordPatterns(w).includes(selectedPattern));

    const pool = matching.length >= 5
      ? matching
      : WORD_BANK.filter((w) =>
          selectedPattern === 'all'
            ? classifyWordPatterns(w).length > 0
            : classifyWordPatterns(w).includes(selectedPattern)
        );

    return drawFreshRandomWords(pool, 10, {
      poolKey: `pattern:${activeChild?.id || 'default'}:${activeTier}:${selectedPattern}`,
      progressMap,
      preferUnmastered: true,
    });
  }, [activeChild?.activeTier, activeChild?.id, progressMap, roundNonce, selectedPattern, suppliedWords, wordBankVersion]);

  const current = deck[index];

  const challenge = useMemo(() => {
    if (!current) return null;
    return buildPatternChallenge(current, selectedPattern);
  }, [current, selectedPattern]);

  useEffect(() => {
    if (!deck.length || completed) return;
    preloadWordAudio(deck.slice(index, index + 5));
  }, [deck, index, completed]);

  useEffect(() => {
    if (!current || completed) return;
    setPickedOption(null);
    setWrongPicks([]);
    setStatus('idle');
    setPointsText('');
    void speakWord(current.word, { audioUrl: current.audioUrl });
    return () => {
      stopSpeaking();
    };
  }, [current, completed]);

  useEffect(() => {
    if (status === 'correct') {
      window.requestAnimationFrame(() => nextBtnRef.current?.focus());
    }
  }, [status]);

  const handleSelectPatternFilter = (pat: PatternFamilyId | 'all') => {
    asmrAudio.playWoodTap(2);
    setSelectedPattern(pat);
    setIndex(0);
    setCombo(0);
    setSessionPoints(0);
    setFirstTryCorrectCount(0);
    setCompleted(false);
    startedAtRef.current = Date.now();
    setRoundNonce((n) => n + 1);
  };

  const handlePickOption = async (opt: string) => {
    if (!current || !challenge || status === 'correct' || busyRef.current) return;
    if (wrongPicks.includes(opt)) return;
    busyRef.current = true;
    try {
      setPickedOption(opt);
      const isCorrect = opt.toLowerCase() === challenge.target.toLowerCase();
      if (isCorrect) {
        const firstTry = wrongPicks.length === 0;
        const nextCombo = firstTry ? combo + 1 : 0;
        asmrAudio.playSuccessChime(Math.max(1, nextCombo));
        const res = await recordWordAttempt({
          entry: current,
          correct: true,
          mode: 'scramble',
          firstTry,
          comboCount: nextCombo,
          submittedAnswer: current.word,
        });
        const earned = res.award.totalPoints + res.dailyBonusAwarded;
        setCombo(nextCombo);
        setSessionPoints((p) => p + earned);
        if (firstTry) setFirstTryCorrectCount((c) => c + 1);
        setPointsText(`+${earned} pts${nextCombo >= 3 ? ` · ${nextCombo}x Combo` : ''}`);
        setStatus('correct');
      } else {
        asmrAudio.playGentleRetry();
        setCombo(0);
        setWrongPicks((prev) => [...prev, opt]);
        await recordWordAttempt({
          entry: current,
          correct: false,
          mode: 'scramble',
          firstTry: false,
          comboCount: 0,
          submittedAnswer: `${challenge.prefix}${opt}${challenge.suffix}`,
        });
      }
    } finally {
      busyRef.current = false;
    }
  };

  const handleNext = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      if (index + 1 >= deck.length) {
        const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
        await recordPracticeSession({
          mode: 'scramble',
          wordsPracticed: deck.length,
          correctCount: firstTryCorrectCount,
          pointsEarned: sessionPoints,
          durationSec,
        });
        setCompleted(true);
      } else {
        asmrAudio.playPaperFlip();
        setIndex((i) => i + 1);
      }
    } finally {
      busyRef.current = false;
    }
  };

  const handlePlayAgain = () => {
    asmrAudio.playHoneyPlop();
    startedAtRef.current = Date.now();
    setIndex(0);
    setCombo(0);
    setSessionPoints(0);
    setFirstTryCorrectCount(0);
    setCompleted(false);
    setRoundNonce((n) => n + 1);
  };

  if (completed) {
    return (
      <div className="max-w-xl mx-auto bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-8 text-center">
        <div className="w-20 h-20 mx-auto mb-4 rounded-full overflow-hidden border-2 border-[#2A7D4F] bg-[#E8F5EC] dark:bg-[#152E21]">
          <StorybookImage src={ASSETS.mascotZinnia} alt="Zinnia Bee celebrating" className="w-full h-full object-cover" />
        </div>
        <h2 className="font-display text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] mb-2">
          Pattern Builder Complete!
        </h2>
        <p className="text-sm text-[#516354] dark:text-[#A9BBA8] mb-6">
          You spotted the tricky spelling patterns across all {deck.length} words!
        </p>

        <div className="grid grid-cols-2 gap-4 mb-6 text-left">
          <div className="p-4 rounded-xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C]">
            <div className="text-xs font-medium text-[#8A5A0A] dark:text-[#FDE68A]">Points Earned</div>
            <div className="font-mono text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-1">
              +{sessionPoints} pts
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C]">
            <div className="text-xs font-medium text-[#2A7D4F] dark:text-[#4ADE80]">First-Try Patterns</div>
            <div className="font-mono text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-1">
              {firstTryCorrectCount} / {deck.length}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={handlePlayAgain}
            className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-[#2A7D4F] text-white font-semibold text-sm hover:bg-[#226640] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Build Another Set</span>
          </button>
          {onSwitchMode && (
            <button
              type="button"
              onClick={() => onSwitchMode('voice_bee')}
              className="px-5 py-3 min-h-[44px] rounded-xl bg-[#E09114] text-white font-semibold text-sm hover:bg-[#C27A0A] cursor-pointer"
            >
              Try Voice Bee
            </button>
          )}
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-3 min-h-[44px] rounded-xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] font-semibold text-sm cursor-pointer"
          >
            Back to Games
          </button>
        </div>
      </div>
    );
  }

  if (!current || !challenge) return null;
  const tierInfo = TIER_META[current.tier];

  return (
    <div className="max-w-3xl mx-auto">
      <CelebrationPetals active={status === 'correct'} />

      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Games Hub</span>
        </button>

        <div className="flex flex-wrap items-center gap-3 text-sm text-[#516354] dark:text-[#A9BBA8]">
          <span className="font-medium text-[#1C2B1E] dark:text-[#F2F7F0] inline-flex items-center gap-1.5">
            <Puzzle className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
            <span>Pattern Builder</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            Word {index + 1} / {deck.length}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono font-semibold text-[#C27A0A] dark:text-[#F5B82E] tabular-nums">
            +{sessionPoints} pts
          </span>
          {combo >= 2 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-semibold text-[#2A7D4F] dark:text-[#4ADE80] tabular-nums">
                {combo}x Combo
              </span>
            </>
          )}
        </div>
      </div>

      {/* Pattern Family Filter Row */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-4 no-scrollbar">
        <button
          type="button"
          onClick={() => handleSelectPatternFilter('all')}
          className={`px-3 py-1.5 min-h-[36px] rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            selectedPattern === 'all'
              ? 'bg-[#2A7D4F] border-[#2A7D4F] text-white'
              : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8]'
          }`}
        >
          All Patterns
        </button>
        {PATTERN_FAMILIES.map((fam) => (
          <button
            key={fam.id}
            type="button"
            onClick={() => handleSelectPatternFilter(fam.id)}
            className={`px-3 py-1.5 min-h-[36px] rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              selectedPattern === fam.id
                ? 'bg-[#2A7D4F] border-[#2A7D4F] text-white'
                : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8]'
            }`}
          >
            {fam.shortLabel}
          </button>
        ))}
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2.5 bg-[#E9F0E2] dark:bg-[#223326] rounded-full overflow-hidden mb-5">
        <div
          className="h-full bg-[#2A7D4F] rounded-full transition-transform duration-300 origin-left"
          style={{ transform: `scaleX(${(index + 1) / deck.length})` }}
        />
      </div>

      {/* Main Puzzle Card */}
      <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6 sm:p-8 shadow-[0_8px_24px_rgba(28,43,30,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[#2A7D4F] dark:text-[#4ADE80]">
              {challenge.familyLabel} · {tierInfo.label}
            </div>
            <h2 className="font-display text-xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] mt-0.5">
              {challenge.clueLabel}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => void speakWord(current.word, { audioUrl: current.audioUrl })}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#2A7D4F] text-white font-semibold text-sm hover:bg-[#226640] cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            <span>Hear Word</span>
          </button>
        </div>

        {/* Word Frame with Blanked Tricky Spot */}
        <div className="relative overflow-hidden my-7 py-6 px-4 rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-center">
          <WordCardBackdrop
            word={status === 'correct' ? current.word : undefined}
            tier={current.tier}
            size="lg"
            align="center-right"
          />
          <div className="relative z-10">
          <div className="font-display text-3xl sm:text-4xl font-extrabold tracking-wide text-[#1C2B1E] dark:text-[#F2F7F0] flex flex-wrap items-center justify-center gap-1">
            {challenge.prefix && <span>{challenge.prefix}</span>}
            <span
              className={`inline-flex items-center justify-center min-w-[68px] px-3 py-1 mx-0.5 rounded-xl border-2 font-mono transition-colors ${
                status === 'correct'
                  ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-[#2A7D4F] text-[#2A7D4F] dark:text-[#4ADE80]'
                  : 'bg-[#FEF5DF] dark:bg-[#2E2514] border-dashed border-[#E09114] text-[#C27A0A] dark:text-[#F5B82E]'
              }`}
            >
              {status === 'correct' ? challenge.target : '_'.repeat(challenge.target.length)}
            </span>
            {challenge.suffix && <span>{challenge.suffix}</span>}
          </div>
          {current.definition && (
            <p className="text-sm text-[#516354] dark:text-[#A9BBA8] mt-3 max-w-lg mx-auto">
              “{current.definition}”
            </p>
          )}
          </div>
        </div>

        {/* Option Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {challenge.options.map((opt) => {
            const isWrong = wrongPicks.includes(opt);
            const isCorrectPick = status === 'correct' && opt === challenge.target;
            return (
              <button
                key={opt}
                type="button"
                disabled={status === 'correct' || isWrong}
                onClick={() => void handlePickOption(opt)}
                className={`py-4 px-3 min-h-[56px] rounded-xl border-2 font-display text-xl font-bold tracking-wider transition-all cursor-pointer ${
                  isCorrectPick
                    ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-[#2A7D4F] text-[#1C2B1E] dark:text-[#F2F7F0]'
                    : isWrong
                    ? 'bg-[#FCECE8] dark:bg-[#331B18] border-[#F2C3B7] dark:border-[#66332B] text-[#A63A24] dark:text-[#FCA5A5] opacity-60 line-through cursor-not-allowed'
                    : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] hover:border-[#E09114] hover:bg-[#FEF5DF] dark:hover:bg-[#2E2514]'
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>

        {/* Feedback or Clues */}
        {status === 'correct' ? (
          <div className="space-y-4">
            <div
              className="p-4 rounded-xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#A7D7B8] dark:border-[#2E6246] flex flex-wrap items-center justify-between gap-3"
              role="status"
              aria-live="polite"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
                <CheckCircle2 className="w-5 h-5 text-[#2A7D4F] dark:text-[#4ADE80] shrink-0" />
                <span>
                  Spot on! <strong>{current.word}</strong> uses “{challenge.target}”.
                </span>
              </div>
              {pointsText && (
                <span className="font-mono text-xs font-bold text-[#2A7D4F] dark:text-[#4ADE80] bg-white dark:bg-[#18251C] px-2.5 py-1 rounded-lg border border-[#A7D7B8] dark:border-[#2E6246]">
                  {pointsText}
                </span>
              )}
            </div>

            <MemoryTrickCard entry={current} compact />

            <div className="flex justify-center pt-1">
              <button
                ref={nextBtnRef}
                type="button"
                onClick={() => void handleNext()}
                className="inline-flex items-center gap-2 px-7 py-3.5 min-h-[48px] rounded-xl bg-[#2A7D4F] text-white font-display font-bold text-base hover:bg-[#226640] cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{index + 1 >= deck.length ? 'Finish Pattern Set' : 'Next Pattern Word'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div>
            {pickedOption && wrongPicks.includes(pickedOption) && (
              <p className="text-center text-xs font-medium text-[#A63A24] dark:text-[#FCA5A5] mb-4" role="status">
                Not “{pickedOption}” — listen closely and try another tile!
              </p>
            )}
            <WordCluePanel key={current.id} entry={current} quizMode={true} defaultOpenClue="none" />
          </div>
        )}
      </div>
    </div>
  );
};
