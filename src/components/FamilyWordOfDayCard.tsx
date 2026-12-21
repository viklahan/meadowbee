import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Cloud, Keyboard, Sparkles, Trophy, Turtle, Volume2 } from 'lucide-react';
import { useFamily } from '../context/FamilyContext';
import { useWordBank } from '../hooks/useWordBank';
import { getTodayDateKey, TIER_META } from '../data/badgesAndRanks';
import {
  loadWordOfDayState,
  pickWordOfTheDay,
  WORD_OF_THE_DAY_BONUS,
  type WordOfDayState,
} from '../utils/wordOfTheDay';
import { isAcceptedSpelling, spellingKey } from '../utils/spelling';
import { getExampleSentence, maskSpellingLeak } from '../utils/clueSafety';
import { getSpeechPreferences, speakText, speakWord } from '../utils/speechEngine';
import {
  getCachedLiveWordClues,
  lookupLiveWordClues,
  preloadWordAudio,
  type LiveWordClues,
} from '../utils/liveDictionary';
import { asmrAudio } from '../utils/asmrAudio';
import { ChildAvatarIcon } from './MeadowArtwork';
import { SpellingDiffStrip } from './SpellingDiffStrip';
import { WordCardBackdrop } from './WordCardBackdrop';
import { SpellingKeyboard } from './SpellingKeyboard';
import {
  getNoSuggestInputProps,
  isTouchPrimaryDevice,
  NO_SUGGEST_FORM_PROPS,
} from '../utils/spellingInput';

export const FamilyWordOfDayCard: React.FC = () => {
  const {
    user,
    activeChild,
    childrenList,
    recordWordAttempt,
    wordOfDayState,
    recordWordOfDayAttempt,
  } = useFamily();
  const { version: wordBankVersion } = useWordBank();
  const todayKey = getTodayDateKey();
  const familyKey = user?.uid || 'local';

  const entry = useMemo(() => pickWordOfTheDay(todayKey), [todayKey, wordBankVersion]);

  const [localFallback, setLocalFallback] = useState<WordOfDayState>(() =>
    entry
      ? loadWordOfDayState(familyKey, todayKey, entry.id)
      : { dateKey: todayKey, wordId: '', results: {} }
  );
  const [typed, setTyped] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showSentence, setShowSentence] = useState(false);
  const [preferDeviceKeyboard, setPreferDeviceKeyboard] = useState(false);
  const [showLetterPad, setShowLetterPad] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: 'idle' | 'success' | 'retry';
    message: string;
    lastWrong?: string;
  }>({ kind: 'idle', message: '' });

  const [liveClues, setLiveClues] = useState<LiveWordClues | null>(() =>
    entry && (!entry.sentence.trim() || !entry.definition.trim())
      ? getCachedLiveWordClues(entry.word)
      : null
  );
  const [isFetchingSentence, setIsFetchingSentence] = useState<boolean>(() =>
    Boolean(entry && !entry.sentence.trim() && !getCachedLiveWordClues(entry.word)?.sentence)
  );

  useEffect(() => {
    if (!entry) return;
    let cancelled = false;
    setLocalFallback(loadWordOfDayState(familyKey, todayKey, entry.id));
    setTyped('');
    setShowSentence(false);
    setFeedback({ kind: 'idle', message: '' });
    preloadWordAudio([entry], getSpeechPreferences().accent);
    const needSent = !entry.sentence.trim();
    const needDef = !entry.definition.trim();
    if (needSent || needDef) {
      const cached = getCachedLiveWordClues(entry.word);
      setLiveClues(cached);
      setIsFetchingSentence(Boolean(needSent && !cached?.sentence));
      void lookupLiveWordClues(entry.word, { sentence: needSent, definition: needDef, wordHistory: false })
        .then((res) => {
          if (!cancelled && res) setLiveClues(res);
        })
        .finally(() => {
          if (!cancelled) setIsFetchingSentence(false);
        });
    } else {
      setLiveClues(null);
      setIsFetchingSentence(false);
    }
    return () => {
      cancelled = true;
    };
  }, [entry, familyKey, todayKey, activeChild.id]);

  // Merge cloud-synced state with local fallback so siblings across devices stay live-synced
  const wotdState = useMemo<WordOfDayState>(() => {
    if (!entry) return { dateKey: todayKey, wordId: '', results: {} };
    const cloudMatches =
      wordOfDayState && wordOfDayState.dateKey === todayKey && wordOfDayState.wordId === entry.id
        ? wordOfDayState
        : null;
    return {
      dateKey: todayKey,
      wordId: entry.id,
      results: {
        ...localFallback.results,
        ...(cloudMatches?.results ?? {}),
      },
    };
  }, [entry, localFallback.results, todayKey, wordOfDayState]);

  if (!entry) return null;

  const myResult = wotdState.results[activeChild.id];
  const alreadySolved = Boolean(myResult?.solved);
  const targetLen = spellingKey(entry.word).length;
  const effectiveEntry = liveClues
    ? {
        ...entry,
        sentence: entry.sentence.trim() || liveClues.sentence || '',
        definition: entry.definition.trim() || liveClues.definition || '',
        partOfSpeech: entry.partOfSpeech.trim() || liveClues.partOfSpeech || '',
      }
    : entry;
  const sentenceInfo = getExampleSentence(effectiveEntry);
  const safeDefinition = maskSpellingLeak(effectiveEntry.definition, entry.word, entry.alternateSpellings);
  const tierMeta = TIER_META[entry.tier];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (alreadySolved || submitting) return;
    const cleaned = typed.trim().toLowerCase().replace(/[^a-z]/g, '');
    if (!cleaned) return;
    setSubmitting(true);
    try {
      const correct = isAcceptedSpelling(cleaned, entry);
      const prevAttempts = myResult?.attempts ?? 0;
      const nextAttempts = prevAttempts + 1;

      if (correct) {
        asmrAudio.playBadgeFanfare();
        await recordWordAttempt({
          entry,
          correct: true,
          mode: 'flashcards',
          firstTry: prevAttempts === 0,
          comboCount: 1,
          submittedAnswer: cleaned,
          extraBonusPoints: WORD_OF_THE_DAY_BONUS,
        });
        const updated = await recordWordOfDayAttempt({
          dateKey: todayKey,
          wordId: entry.id,
          attempt: {
            childId: activeChild.id,
            childName: activeChild.name,
            avatarId: activeChild.avatarId,
            solved: true,
            attempts: nextAttempts,
            lastAnswer: cleaned,
            completedAtMs: Date.now(),
          },
        });
        setLocalFallback(updated);
        setFeedback({
          kind: 'success',
          message: `Woohoo! You nailed today’s Family Word (“${entry.word}”) for +${WORD_OF_THE_DAY_BONUS} bonus pts!`,
        });
      } else {
        asmrAudio.playGentleRetry();
        await recordWordAttempt({
          entry,
          correct: false,
          mode: 'flashcards',
          firstTry: false,
          comboCount: 0,
          submittedAnswer: cleaned,
        });
        const updated = await recordWordOfDayAttempt({
          dateKey: todayKey,
          wordId: entry.id,
          attempt: {
            childId: activeChild.id,
            childName: activeChild.name,
            avatarId: activeChild.avatarId,
            solved: false,
            attempts: nextAttempts,
            lastAnswer: cleaned,
            completedAtMs: Date.now(),
          },
        });
        setLocalFallback(updated);
        setFeedback({
          kind: 'retry',
          message: 'Not quite yet — listen slowly or review the clue and try again!',
          lastWrong: cleaned,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-[#FEF5DF]/80 via-white to-[#F2F6EC]/70 dark:from-[#2A2213] dark:via-[#18251C] dark:to-[#15241A] border border-[#EFE0B8] dark:border-[#5A461C] rounded-2xl p-5 sm:p-6">
      <WordCardBackdrop
        word={alreadySolved ? entry.word : undefined}
        tint={alreadySolved ? 'meadow' : 'amber'}
        size="lg"
        align="center-right"
      />
      <div className="relative z-10 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9A5B06] dark:text-[#F5B82E]">
            <Trophy className="w-4 h-4" />
            <span>Family Word of the Day · +{WORD_OF_THE_DAY_BONUS} Bonus Pts</span>
            {user && (
              <span
                className="inline-flex items-center gap-1 font-medium text-[11px] text-[#516354] dark:text-[#A9BBA8]"
                title="Synced across all signed-in family devices"
              >
                <span aria-hidden="true">·</span>
                <Cloud className="w-3 h-3 text-[#2A7D4F] dark:text-[#4ADE80]" />
                <span>Synced</span>
              </span>
            )}
          </div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
            {alreadySolved
              ? `Today’s Word Solved: “${entry.word}”`
              : `Can ${activeChild.name} spell today’s shared family word?`}
          </h2>
          <p className="text-xs text-[#516354] dark:text-[#A9BBA8]">
            {tierMeta.label} · {targetLen} letters
            {entry.partOfSpeech ? ` · ${entry.partOfSpeech}` : ''} — every sibling gets to try once today!
          </p>
        </div>

        {/* Sibling Check-in Strip */}
        <div className="flex flex-wrap items-center gap-2">
          {childrenList.map((child) => {
            const res = wotdState.results[child.id];
            const solved = Boolean(res?.solved);
            return (
              <div
                key={child.id}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold ${
                  solved
                    ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-[#A7D7B8] dark:border-[#2E6246] text-[#2A7D4F] dark:text-[#4ADE80]'
                    : 'bg-white/80 dark:bg-[#18251C]/80 border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8]'
                }`}
              >
                <ChildAvatarIcon avatarId={child.avatarId} size="sm" />
                <span>{child.name}</span>
                {solved ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
                ) : (
                  <span className="text-[10px] opacity-75">Ready</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {alreadySolved ? (
        <div className="p-4 rounded-xl bg-white/90 dark:bg-[#18251C] border border-[#C6E5D0] dark:border-[#28543C] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex items-center gap-2 text-sm font-bold text-[#2A7D4F] dark:text-[#4ADE80]">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>
                {feedback.message ||
                  `${activeChild.name} earned the +${WORD_OF_THE_DAY_BONUS} pt Family Bonus today!`}
              </span>
            </div>
            {entry.definition && (
              <p className="text-xs text-[#516354] dark:text-[#A9BBA8]">
                <strong className="text-[#1C2B1E] dark:text-[#F2F7F0]">{entry.word}:</strong>{' '}
                {entry.definition}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => speakWord(entry.word, { audioUrl: entry.audioUrl })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FEF5DF] dark:bg-[#2E2514] text-[#9A5B06] dark:text-[#F5B82E] text-xs font-bold hover:bg-[#FCEBBF] cursor-pointer shrink-0"
          >
            <Volume2 className="w-4 h-4" />
            <span>Hear Word</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => speakWord(entry.word, { audioUrl: entry.audioUrl })}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#E09114] text-white text-xs font-bold hover:bg-[#C27A0A] cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>Hear Today’s Word</span>
            </button>
            <button
              type="button"
              onClick={() => speakWord(entry.word, { slow: true, audioUrl: entry.audioUrl })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#F2F6EC] dark:hover:bg-[#203025] cursor-pointer"
            >
              <Turtle className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
              <span>Slow</span>
            </button>
            {(isFetchingSentence || sentenceInfo.hasSentence) && (
              <button
                type="button"
                disabled={isFetchingSentence || !sentenceInfo.hasSentence}
                title={
                  isFetchingSentence
                    ? 'Checking dictionaries for a real example sentence…'
                    : 'Hear and read a real dictionary sentence'
                }
                onClick={() => {
                  setShowSentence((s) => !s);
                  speakText(sentenceInfo.raw);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1F6899] dark:text-[#7DD3FC] hover:bg-[#E9F4FB] dark:hover:bg-[#152836] cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
              >
                <span>{isFetchingSentence ? 'Checking Sentence…' : 'Use in Sentence'}</span>
              </button>
            )}
          </div>

          {(safeDefinition || (showSentence && sentenceInfo.hasSentence)) && (
            <div className="p-3 rounded-xl bg-white/85 dark:bg-[#18251C]/90 border border-[#DCE5D5] dark:border-[#2D4234] text-xs text-[#516354] dark:text-[#A9BBA8] space-y-1">
              {safeDefinition && (
                <div>
                  <strong className="text-[#1C2B1E] dark:text-[#F2F7F0]">Clue:</strong> {safeDefinition}
                </div>
              )}
              {showSentence && sentenceInfo.hasSentence && (
                <div className="italic text-[#1F6899] dark:text-[#7DD3FC]">
                  “{sentenceInfo.masked}”
                </div>
              )}
            </div>
          )}

          <form
            {...NO_SUGGEST_FORM_PROPS}
            onSubmit={(e) => void handleSubmit(e)}
            className="space-y-2.5"
          >
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={inputRef}
                {...getNoSuggestInputProps({
                  suppressVirtualKeyboard: showLetterPad || (isTouchPrimaryDevice() && !preferDeviceKeyboard),
                  enterKeyHint: 'done',
                  fieldKey: `wotd-${entry.id}-${todayKey}`,
                })}
                value={typed}
                onFocus={() => {
                  if (isTouchPrimaryDevice() && !preferDeviceKeyboard) {
                    setShowLetterPad(true);
                  }
                }}
                onChange={(e) => {
                  setTyped(e.target.value.replace(/[^a-zA-Z]/g, ''));
                  if (feedback.kind === 'retry') {
                    setFeedback({ kind: 'idle', message: '' });
                  }
                }}
                placeholder={`Type the ${targetLen}-letter word…`}
                aria-label="Spell today's Family Word of the Day"
                className="flex-1 min-w-[180px] px-3.5 py-2.5 min-h-[44px] rounded-xl bg-white dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-base font-display font-bold tracking-wide text-[#1C2B1E] dark:text-[#F2F7F0] placeholder:font-sans placeholder:text-xs placeholder:font-normal focus:outline-none focus:border-[#E09114]"
              />
              <button
                type="button"
                aria-pressed={showLetterPad}
                onClick={() => {
                  asmrAudio.playWoodTap(2);
                  const nextOpen = !showLetterPad;
                  setShowLetterPad(nextOpen);
                  if (nextOpen) {
                    setPreferDeviceKeyboard(false);
                  } else {
                    setPreferDeviceKeyboard(true);
                    window.requestAnimationFrame(() => inputRef.current?.focus());
                  }
                }}
                title={showLetterPad ? 'Hide spelling keyboard' : 'Open zero-suggestion spelling keyboard'}
                className={`inline-flex items-center gap-1 px-3 py-2.5 min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer transition-colors shrink-0 ${
                  showLetterPad
                    ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#E09114] text-[#8A5A0A] dark:text-[#FDE68A]'
                    : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8]'
                }`}
              >
                <Keyboard className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{showLetterPad ? 'Hide Pad' : 'Pad'}</span>
              </button>
              <button
                type="submit"
                disabled={!typed.trim() || submitting}
                className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#2A7D4F] text-white font-display font-bold text-xs hover:bg-[#226640] disabled:opacity-50 cursor-pointer shrink-0"
              >
                {submitting ? 'Checking…' : 'Check Answer'}
              </button>
            </div>

            {showLetterPad && (
              <SpellingKeyboard
                compact
                onLetter={(ch) => {
                  if (typed.length >= Math.max(targetLen + 4, 28)) return;
                  asmrAudio.playWoodTap(typed.length);
                  setTyped((prev) => prev + ch);
                  if (feedback.kind === 'retry') {
                    setFeedback({ kind: 'idle', message: '' });
                  }
                }}
                onBackspace={() => {
                  if (!typed.length) return;
                  asmrAudio.playWoodTap(1);
                  setTyped((prev) => prev.slice(0, -1));
                  if (feedback.kind === 'retry') {
                    setFeedback({ kind: 'idle', message: '' });
                  }
                }}
                onUseDeviceKeyboard={() => {
                  asmrAudio.playWoodTap(2);
                  setPreferDeviceKeyboard(true);
                  setShowLetterPad(false);
                  window.requestAnimationFrame(() => inputRef.current?.focus());
                }}
              />
            )}
          </form>

          {feedback.kind === 'retry' && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#A63A24] dark:text-[#FCA5A5]">
                {feedback.message}
              </p>
              {feedback.lastWrong && (
                <SpellingDiffStrip
                  attempt={feedback.lastWrong}
                  targetWord={entry.word}
                  revealCorrect={false}
                  compact
                />
              )}
            </div>
          )}
        </div>
      )}
      </div>
    </section>
  );
};
