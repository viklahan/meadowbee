import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Crown, Delete, Heart, Mic, MicOff, RotateCcw, Sparkles } from 'lucide-react';
import type {
  ActiveRevisionContext,
  StageCompletionSummary,
  StageDefinition,
  WordEntry,
} from '../types';
import { useFamily } from '../context/FamilyContext';
import { ASSETS, TIER_META } from '../data/badgesAndRanks';
import { asmrAudio } from '../utils/asmrAudio';
import {
  createSpeechRecognizer,
  isSpeechRecognitionSupported,
  parseSpokenSpelling,
  speakText,
  stopSpeaking,
} from '../utils/speechEngine';
import { WordCluePanel } from './WordCluePanel';
import { MemoryTrickCard } from './MemoryTrickCard';
import { CelebrationPetals, StorybookImage } from './MeadowArtwork';
import { Tooltip } from './Tooltip';
import { StageResultBanner } from './StageResultBanner';
import { RevisionBanner } from './RevisionBanner';
import { isAcceptedSpelling, spellingKey } from '../utils/spelling';
import { formatWordHistory, getExampleSentence } from '../utils/clueSafety';
import { useLiveWordEntry } from '../hooks/useLiveWordEntry';

const LETTER_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

interface VoiceSpellingBeeProps {
  words: WordEntry[];
  activeStage?: StageDefinition | null;
  revisionContext?: ActiveRevisionContext | null;
  onBack: () => void;
  onSwitchMode: (mode: 'flashcards' | 'scramble') => void;
  onNextStage?: () => void;
}

export const VoiceSpellingBee: React.FC<VoiceSpellingBeeProps> = ({
  words,
  activeStage = null,
  revisionContext = null,
  onBack,
  onSwitchMode,
  onNextStage,
}) => {
  const { recordWordAttempt, recordPracticeSession, recordStageCompletion, recentBadgeUnlock } = useFamily();
  const [index, setIndex] = useState(0);
  const [spelled, setSpelled] = useState('');
  const [rawTranscript, setRawTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [attemptsOnWord, setAttemptsOnWord] = useState(0);
  const [combo, setCombo] = useState(0);
  const [sessionPoints, setSessionPoints] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [bossHearts, setBossHearts] = useState(3);
  const [stageSummary, setStageSummary] = useState<StageCompletionSummary | null>(null);
  const [completed, setCompleted] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: 'idle' | 'success' | 'retry' | 'revealed';
    message: string;
    pointsText?: string;
  }>({ kind: 'idle', message: '' });

  const recognizerRef = useRef<ReturnType<typeof createSpeechRecognizer>>(null);
  const startedAtRef = useRef(Date.now());
  // Synchronous re-entry lock: state-based guards only update after the next render,
  // so a double-click / held Enter could otherwise score or advance twice.
  const busyRef = useRef(false);
  const inputSourceRef = useRef<'manual' | 'voice'>('manual');
  const cleanFirstTryIdsRef = useRef<Set<string>>(new Set());
  const nextWordBtnRef = useRef<HTMLButtonElement | null>(null);
  const micSupported = isSpeechRecognitionSupported();
  const current = words[index];
  const { entry: liveCurrent } = useLiveWordEntry(current ?? null);

  const stopListening = useCallback(() => {
    if (recognizerRef.current) {
      const rec = recognizerRef.current;
      // Detach first so a late result from this recognizer can't write into the next word.
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort();
      } catch {
        // Ignore already-stopped error
      }
      recognizerRef.current = null;
    }
    setIsListening(false);
  }, []);

  useEffect(() => {
    if (!current || completed) return;
    stopListening();
    setSpelled('');
    setRawTranscript('');
    setMicError(null);
    setAttemptsOnWord(0);
    setFeedback({ kind: 'idle', message: '' });
    speakText(current.word);
    return () => {
      stopListening();
      stopSpeaking();
    };
  }, [current, completed, stopListening]);

  const handleToggleMic = () => {
    if (!current || feedback.kind === 'success') return;

    if (isListening) {
      stopListening();
      return;
    }

    stopSpeaking();
    setMicError(null);
    setRawTranscript('');

    const rec = createSpeechRecognizer({
      onStart: () => {
        asmrAudio.playMicReady();
        setIsListening(true);
      },
      onResult: (transcript, isFinal) => {
        setRawTranscript(transcript);
        const parsed = parseSpokenSpelling(transcript, current.word);
        if (parsed) {
          const targetLen = spellingKey(current.word).length;
          const trimmed = parsed.slice(0, targetLen);
          inputSourceRef.current = 'voice';
          setSpelled(trimmed);
          asmrAudio.playWoodTap(trimmed.length);
          if (feedback.kind === 'retry') {
            setFeedback({ kind: 'idle', message: '' });
          }
          if (trimmed.length >= targetLen && (isFinal || isAcceptedSpelling(trimmed, current))) {
            stopListening();
          }
        }
      },
      onError: (code, friendlyMessage) => {
        if (code !== 'aborted' && friendlyMessage) {
          setMicError(friendlyMessage);
        }
        setIsListening(false);
      },
      onEnd: () => {
        setIsListening(false);
      },
    });

    if (!rec) {
      setMicError('This browser does not support voice recognition—use the colorful letter pad below!');
      return;
    }

    recognizerRef.current = rec;
    try {
      rec.start();
    } catch {
      setMicError('Could not start the microphone. You can tap the letter pad below to spell!');
      setIsListening(false);
    }
  };

  const handleAddLetter = useCallback(
    (char: string) => {
      if (!current || feedback.kind === 'success' || feedback.kind === 'revealed') return;
      const targetLen = spellingKey(current.word).length;
      if (recognizerRef.current) stopListening();
      inputSourceRef.current = 'manual';

      // If all boxes were full from a wrong try, typing/tapping a new letter starts a fresh try smoothly
      if (feedback.kind === 'retry' && spelled.length >= targetLen) {
        asmrAudio.playWoodTap(0);
        setSpelled(char.toLowerCase());
        setFeedback({ kind: 'idle', message: '' });
        return;
      }

      if (spelled.length >= targetLen) return;
      asmrAudio.playWoodTap(spelled.length);
      setSpelled((prev) => prev + char.toLowerCase());
      if (feedback.kind === 'retry') {
        setFeedback({ kind: 'idle', message: '' });
      }
    },
    [current, feedback.kind, spelled.length, stopListening]
  );

  const handleBackspace = useCallback(() => {
    if (feedback.kind === 'success' || feedback.kind === 'revealed') return;
    if (recognizerRef.current) stopListening();
    asmrAudio.playWoodTap(0);
    setSpelled((prev) => prev.slice(0, -1));
    if (feedback.kind === 'retry') {
      setFeedback({ kind: 'idle', message: '' });
    }
  }, [feedback.kind, stopListening]);

  const handleSubmitSpelling = useCallback(async () => {
    if (!current || !spelled.trim() || feedback.kind === 'success' || feedback.kind === 'revealed') return;
    if (busyRef.current) return;
    busyRef.current = true;
    stopListening();
    try {

    const cleaned = spelled.toLowerCase().replace(/[^a-z]/g, '');
    const isCorrect = isAcceptedSpelling(cleaned, current);

    if (isCorrect) {
      const nextCombo = combo + 1;
      const firstTry = attemptsOnWord === 0;
      asmrAudio.playSuccessChime(nextCombo);

      if (firstTry) {
        cleanFirstTryIdsRef.current.add(current.id);
      }

      const res = await recordWordAttempt({
        entry: current,
        correct: true,
        mode: 'voice_bee',
        firstTry,
        comboCount: nextCombo,
        submittedAnswer: cleaned,
      });

      const earned = res.award.totalPoints + res.dailyBonusAwarded;
      setCombo(nextCombo);
      setSessionPoints((p) => p + earned);
      setCorrectCount((c) => c + 1);
      const comebackTag = res.award.comebackBonus > 0 ? ` · +${res.award.comebackBonus} Comeback!` : '';
      setFeedback({
        kind: 'success',
        message: firstTry
          ? `Bravo! You spelled "${current.word}" right on the first try!`
          : `Awesome persistence! "${current.word}" is locked into your hive!`,
        pointsText:
          res.award.multiplier > 1
            ? `+${earned} pts · ${res.award.multiplier}x Combo!${comebackTag}`
            : `+${earned} pts${comebackTag || ' (includes +5 Voice Bee bonus)'}`,
      });
    } else {
      asmrAudio.playGentleRetry();
      setCombo(0);
      setAttemptsOnWord((a) => a + 1);
      if (activeStage?.isBoss) {
        setBossHearts((h) => Math.max(0, h - 1));
      }
      await recordWordAttempt({
        entry: current,
        correct: false,
        mode: 'voice_bee',
        firstTry: false,
        comboCount: 0,
        submittedAnswer: cleaned,
      });

      // Encouraging letter-count / starting hint without harsh red buzzer
      const startMatch = cleaned.startsWith(spellingKey(current.word)[0]);
      const hintMsg = !startMatch
        ? `Good try! Listen to the first sound again—this word starts with "${spellingKey(current.word)[0].toUpperCase()}".`
        : cleaned.length !== spellingKey(current.word).length
        ? `So close! "${cleaned}" has ${cleaned.length} letters, while our word has ${spellingKey(current.word).length} letters.`
        : `Almost there! Tap "Slow" to listen carefully to each syllable and try again.`;

      setFeedback({
        kind: 'retry',
        message: hintMsg,
      });
    }
    } finally {
      busyRef.current = false;
    }
  }, [activeStage?.isBoss, attemptsOnWord, combo, current, feedback.kind, recordWordAttempt, spelled, stopListening]);

  // Auto-lock & check as soon as the final letter slot is filled (no manual Check click needed)
  useEffect(() => {
    if (!current || completed || feedback.kind !== 'idle') return;
    const targetLen = spellingKey(current.word).length;
    if (targetLen > 0 && spelled.length === targetLen && (!isListening || inputSourceRef.current === 'manual')) {
      void handleSubmitSpelling();
    }
  }, [completed, current, feedback.kind, handleSubmitSpelling, isListening, spelled.length]);

  // Focus Next Word button only when no foreground badge/modal dialog is covering the game
  useEffect(() => {
    if (completed || recentBadgeUnlock) return;
    if (feedback.kind === 'success' || feedback.kind === 'revealed') {
      const raf = window.requestAnimationFrame(() => {
        if (!document.querySelector('[aria-modal="true"]')) {
          nextWordBtnRef.current?.focus();
        }
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, [completed, feedback.kind, recentBadgeUnlock]);

  // Physical keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (completed || !current || recentBadgeUnlock) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter') {
        if (e.target instanceof HTMLElement && e.target.closest('button, a, select, [role="button"]')) return;
        e.preventDefault();
        if (e.repeat) return;
        if (feedback.kind === 'success' || feedback.kind === 'revealed') {
          void handleNextWord();
        } else {
          void handleSubmitSpelling();
        }
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
        return;
      }
      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        if (e.repeat) return;
        handleAddLetter(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleRevealWord = () => {
    if (!current || busyRef.current) return;
    stopListening();
    asmrAudio.playPaperFlip();
    setCombo(0);
    setSpelled(spellingKey(current.word));
    setFeedback({
      kind: 'revealed',
      message: `This one was tricky! It's spelled ${spellingKey(current.word).toUpperCase().split('').join(' - ')}${spellingKey(current.word) !== current.word.toLowerCase() ? ` (written "${current.word}")` : ''}. It'll come back for practice soon.`,
    });
  };

  const handleNextWord = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      await advanceWord();
    } finally {
      busyRef.current = false;
    }
  };

  const advanceWord = async () => {
    if (index + 1 >= words.length) {
      const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      await recordPracticeSession({
        mode: 'voice_bee',
        wordsPracticed: words.length,
        correctCount,
        pointsEarned: sessionPoints,
        durationSec,
      });
      if (activeStage) {
        const summary = await recordStageCompletion({
          stage: activeStage,
          correctCount,
          totalCount: words.length,
        });
        setStageSummary(summary);
      }
      if (revisionContext) {
        revisionContext.onRoundComplete({
          wordsPracticed: words.length,
          correctCount,
          pointsEarned: sessionPoints,
          cleanFirstTryWordIds: Array.from(cleanFirstTryIdsRef.current),
        });
        return;
      }
      setCompleted(true);
    } else {
      asmrAudio.playPaperFlip();
      setIndex((i) => i + 1);
    }
  };

  const handleRestart = () => {
    asmrAudio.playHoneyPlop();
    startedAtRef.current = Date.now();
    setIndex(0);
    setCombo(0);
    setSessionPoints(0);
    setCorrectCount(0);
    setBossHearts(3);
    setStageSummary(null);
    setCompleted(false);
  };

  if (!words.length) return null;

  if (completed) {
    return (
      <div className="max-w-xl mx-auto bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-8 text-center">
        <div className="w-20 h-20 mx-auto mb-4 rounded-full overflow-hidden border-2 border-[#E09114] bg-[#FEF5DF] dark:bg-[#2E2514]">
          <StorybookImage
            src={ASSETS.mascotZinnia}
            alt="Zinnia Bee cheering"
            className="w-full h-full object-cover"
          />
        </div>
        <h2 className="font-display text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] mb-2">
          Voice Spelling Bee Round Complete!
        </h2>
        <p className="text-sm text-[#516354] dark:text-[#A9BBA8] mb-6">
          Zinnia Bee is buzzing with pride! You completed all {words.length} stage words.
        </p>

        {stageSummary && (
          <StageResultBanner
            summary={stageSummary}
            hasNextStage={Boolean(onNextStage)}
            onNextStage={onNextStage}
            onBackToMap={onBack}
          />
        )}

        <div className="grid grid-cols-2 gap-4 mb-6 text-left">
          <div className="p-4 rounded-xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C]">
            <div className="text-xs font-medium text-[#8A5A0A] dark:text-[#FDE68A]">Spelling Points Earned</div>
            <div className="font-mono text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-1">
              +{sessionPoints} pts
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C]">
            <div className="text-xs font-medium text-[#2A7D4F] dark:text-[#4ADE80]">Words Spelled Right</div>
            <div className="font-mono text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-1">
              {correctCount} / {words.length}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleRestart}
            className="px-5 py-3 rounded-xl bg-[#E09114] text-white font-semibold text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer"
          >
            Spell Another Round
          </button>
          <button
            type="button"
            onClick={() => onSwitchMode('scramble')}
            className="px-5 py-3 rounded-xl bg-[#2A7D4F] text-white font-semibold text-sm hover:bg-[#226640] transition-colors cursor-pointer"
          >
            Play Letter Scramble
          </button>
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-3 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#1C2B1E] dark:text-[#F2F7F0] border border-[#DCE5D5] dark:border-[#2D4234] font-semibold text-sm hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] transition-colors cursor-pointer"
          >
            Back to Meadow
          </button>
        </div>
      </div>
    );
  }

  const tierInfo = TIER_META[current.tier];

  return (
    <div className="max-w-3xl mx-auto">
      <CelebrationPetals active={feedback.kind === 'success'} />

      {revisionContext && (
        <RevisionBanner
          revisionContext={revisionContext}
          currentWord={current}
          currentIndex={index}
          totalWords={words.length}
        />
      )}

      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{revisionContext ? 'Exit Revision' : activeStage ? 'Back to Map' : 'Back to Meadow'}</span>
        </button>

        <div className="flex flex-wrap items-center gap-3 text-sm text-[#516354] dark:text-[#A9BBA8]">
          <span className="font-medium text-[#1C2B1E] dark:text-[#F2F7F0] inline-flex items-center gap-1.5">
            {activeStage?.isBoss && <Crown className="w-4 h-4 text-[#E09114]" />}
            <span>
              {activeStage ? `Stage ${activeStage.number}: ${activeStage.title}` : 'Voice Spelling Bee'}
            </span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            Word {index + 1} / {words.length}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono font-semibold text-[#C27A0A] dark:text-[#F5B82E] tabular-nums">
            +{sessionPoints} pts
          </span>
          {activeStage?.isBoss && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-0.5" role="img" title="Honey Shield: each wrong try on a Boss stage costs a heart" aria-label={`Honey Shield: ${bossHearts} of 3 hearts`}>
                {[1, 2, 3].map((n) => (
                  <Heart
                    key={n}
                    className={`w-3.5 h-3.5 ${n <= bossHearts ? 'text-[#D95B43] dark:text-[#F27E66]' : 'text-[#DCE5D5]'}`}
                    fill={n <= bossHearts ? 'currentColor' : 'none'}
                  />
                ))}
              </span>
            </>
          )}
          {combo >= 2 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-semibold text-[#2A7D4F] dark:text-[#4ADE80] tabular-nums" title="Words right in a row. 3 in a row = 1.5x points, 5 in a row = 2x!">
                {combo}x Combo
              </span>
            </>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2.5 bg-[#E9F0E2] rounded-full overflow-hidden mb-6">
        <div
          className="h-full bg-[#2A7D4F] rounded-full transition-transform duration-300 origin-left"
          style={{ transform: `scaleX(${(index + 1) / words.length})` }}
        />
      </div>

      {/* Stage Card */}
      <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6 sm:p-8 shadow-[0_8px_24px_rgba(28,43,30,0.04)]">
        {/* Pronouncer Header */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-6">
          <div
            className={`w-16 h-16 rounded-full overflow-hidden border-2 border-[#E5C97B] dark:border-[#7A5D24] bg-[#FEF5DF] dark:bg-[#2E2514] shrink-0 ${
              feedback.kind === 'success' ? 'scale-110' : 'animate-float-gentle'
            } transition-transform`}
          >
            <StorybookImage
              src={ASSETS.mascotZinnia}
              alt="Zinnia Bee pronouncer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="text-center sm:text-left">
            <h2 className="font-display text-xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
              Zinnia’s Meadow Stage
            </h2>
            <p className="text-xs text-[#516354] dark:text-[#A9BBA8]">
              {tierInfo.label} · +{tierInfo.basePoints + 5} pts (+{tierInfo.firstTryBonus} first-try bonus) · Say each letter clearly!
            </p>
          </div>
        </div>

        {/* Official Pronouncer Clues (Pronunciation, Sentence, Word History, Definition) */}
        <WordCluePanel key={current.id} entry={current} quizMode={true} defaultOpenClue="none" />

        {/* Live Spelled Letters Display */}
        <div className="my-7">
          <div className="flex flex-wrap items-center justify-center gap-2 min-h-[64px]">
            {Array.from({ length: Math.max(spellingKey(current.word).length, spelled.length) }).map((_, i) => {
              const ch = spelled[i] || '';
              const isSuccess = feedback.kind === 'success';
              return (
                <div
                  key={i}
                  className={`w-11 h-13 sm:w-12 sm:h-14 rounded-xl font-display text-2xl font-bold uppercase flex items-center justify-center transition-all duration-150 ${
                    ch
                      ? isSuccess
                        ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-2 border-[#2A7D4F] text-[#1C2B1E] dark:text-[#F2F7F0]'
                        : 'bg-[#FEF5DF] dark:bg-[#2E2514] border-2 border-[#E09114] text-[#1C2B1E] dark:text-[#F2F7F0]'
                      : 'bg-[#F2F6EC] dark:bg-[#203025] border-2 border-dashed border-[#C7D4BF] dark:border-[#3A5442] text-transparent'
                  }`}
                >
                  {ch || '_'}
                </div>
              );
            })}
          </div>
          {rawTranscript && (
            <p className="text-center text-xs text-[#516354] dark:text-[#A9BBA8] mt-2" title="What the microphone heard. If it's wrong, fix it with the letter pad.">
              Heard: “{rawTranscript}”
            </p>
          )}
        </div>

        {/* Feedback Area */}
        {feedback.kind !== 'idle' && (
          <div className="max-w-xl mx-auto mb-6 space-y-3">
            <div
              className={`p-4 rounded-xl border text-center ${
                feedback.kind === 'success'
                  ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-[#A7D7B8] dark:border-[#2E6246] text-[#1C2B1E] dark:text-[#F2F7F0]'
                  : feedback.kind === 'revealed'
                  ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#EFE0B8] dark:border-[#5A461C] text-[#5C3D05] dark:text-[#FDE68A]'
                  : 'bg-[#FCECE8] dark:bg-[#331B18] border-[#F2C3B7] dark:border-[#66332B] text-[#7F2D1D] dark:text-[#FCA5A5]'
              }`}
              role="status"
              aria-live="polite"
            >
              <div className="flex flex-wrap items-center justify-center gap-2 font-semibold text-sm">
                <span>{feedback.message}</span>
                {feedback.pointsText && (
                  <span className="font-mono font-bold text-[#2A7D4F] dark:text-[#4ADE80] bg-white dark:bg-[#18251C] px-2.5 py-0.5 rounded-lg border border-[#A7D7B8] dark:border-[#2E6246]">
                    {feedback.pointsText}
                  </span>
                )}
              </div>
              {feedback.kind === 'success' && (() => {
                const enriched = liveCurrent ?? current;
                const h = formatWordHistory(enriched, { quizMode: false });
                const s = getExampleSentence(enriched);
                return (
                  <div className="mt-3 pt-3 border-t border-[#C6E5D0] dark:border-[#28543C] text-left text-xs text-[#2B4230] dark:text-[#C6E5D0] space-y-1">
                    {h.hasHistory && (
                      <div>
                        <strong>{h.heading}:</strong> {h.text}
                      </div>
                    )}
                    <div>
                      <strong>Sentence:</strong> “{s.raw}”
                    </div>
                  </div>
                );
              })()}
            </div>

            {feedback.kind === 'retry' && <MemoryTrickCard entry={current} quizSafe={true} />}
            {feedback.kind === 'success' && attemptsOnWord > 0 && (
              <MemoryTrickCard entry={current} compact />
            )}
          </div>
        )}

        {/* Voice Mic Button + Submit Controls */}
        {feedback.kind !== 'success' && feedback.kind !== 'revealed' ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Tooltip
                content={
                  isListening
                    ? 'Stop listening to the microphone'
                    : 'Speak each letter clearly (e.g., C - L - O - V - E - R)'
                }
              >
                <button
                  type="button"
                  onClick={handleToggleMic}
                  className={`inline-flex items-center gap-2.5 px-6 py-3.5 min-h-[52px] rounded-2xl font-display font-bold text-base transition-all cursor-pointer ${
                    isListening
                      ? 'bg-[#D95B43] text-white shadow-[0_0_0_6px_rgba(217,91,67,0.18)]'
                      : 'bg-[#2A7D4F] text-white hover:bg-[#226640]'
                  }`}
                >
                  {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                  <span>
                    {isListening
                      ? 'Listening... Tap to Stop'
                      : micSupported
                      ? 'Tap & Spell Aloud'
                      : 'Voice Unavailable (Use Pad)'}
                  </span>
                </button>
              </Tooltip>

              {attemptsOnWord >= 3 && (
                <Tooltip content="Stuck? See the spelling and move on. This word will come back for practice.">
                  <button
                    type="button"
                    onClick={handleRevealWord}
                    className="inline-flex items-center gap-2 px-5 py-3.5 min-h-[52px] rounded-2xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] font-display font-bold text-base hover:bg-[#FEF5DF] dark:hover:bg-[#3A2E18] transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-5 h-5 text-[#C27A0A] dark:text-[#F5B82E]" />
                    <span>Show Me the Word</span>
                  </button>
                </Tooltip>
              )}
            </div>

            {micError && (
              <p className="text-center text-xs text-[#8A5A0A] dark:text-[#FDE68A] bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C] rounded-xl px-4 py-2.5 max-w-lg mx-auto">
                {micError}
              </p>
            )}

            {/* Tactile Accessible Letter Pad (works alongside voice or in quiet rooms) */}
            <div className="p-4 rounded-2xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234]">
              <div className="flex items-center justify-between gap-2 mb-3 px-1">
                <span className="text-xs font-medium text-[#516354] dark:text-[#A9BBA8]">
                  Tap letters or type on your keyboard — locks in automatically on the last letter
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <Tooltip content="Remove the last letter">
                    <button
                      type="button"
                      onClick={handleBackspace}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FBFDF7] dark:hover:bg-[#1E2E23] cursor-pointer"
                    >
                      <Delete className="w-3.5 h-3.5" />
                      <span>Undo</span>
                    </button>
                  </Tooltip>
                  <Tooltip content="Clear all entered letters">
                    <button
                      type="button"
                      onClick={() => {
                        stopListening();
                        asmrAudio.playPaperFlip();
                        setSpelled('');
                        setRawTranscript('');
                        setFeedback({ kind: 'idle', message: '' });
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FBFDF7] dark:hover:bg-[#1E2E23] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Clear</span>
                    </button>
                  </Tooltip>
                </div>
              </div>

              <div className="space-y-2">
                {LETTER_ROWS.map((row, rIdx) => (
                  <div key={rIdx} className="flex items-center justify-center gap-1.5">
                    {row.map((letter) => (
                      <button
                        key={letter}
                        type="button"
                        onClick={() => handleAddLetter(letter)}
                        className="w-8 h-11 sm:w-11 sm:h-12 rounded-xl bg-white dark:bg-[#18251C] border border-[#D4DFCD] shadow-[0_2px_0_#CBD7C4] font-display text-base sm:text-lg font-bold uppercase text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FEF5DF] dark:hover:bg-[#3A2E18] active:translate-y-0.5 transition-all cursor-pointer"
                      >
                        {letter}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex justify-center">
            <button
              ref={nextWordBtnRef}
              type="button"
              onClick={() => void handleNextWord()}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[#2A7D4F] text-white font-semibold text-base hover:bg-[#226640] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2A7D4F]/40 transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>{index + 1 >= words.length ? 'See Round Summary' : 'Next Word'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
