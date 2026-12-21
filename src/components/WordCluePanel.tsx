import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, History, Lock, MessageSquareQuote, Turtle, Volume2 } from 'lucide-react';
import type { WordEntry } from '../types';
import { speakText, speakWord } from '../utils/speechEngine';
import { Tooltip } from './Tooltip';
import { spellingKey } from '../utils/spelling';
import {
  formatWordHistory,
  getExampleSentence,
  maskSpellingLeak,
} from '../utils/clueSafety';
import {
  getCachedLiveWordClues,
  lookupLiveWordClues,
  type LiveWordClues,
} from '../utils/liveDictionary';
import { WIKTIONARY_LABEL, WIKTIONARY_LICENSE } from '../data/wiktClues';

interface WordCluePanelProps {
  entry: WordEntry;
  /** When true (Voice Bee / Scramble), masks the target word inside clues & hides phonetic spelling */
  quizMode?: boolean;
  /** When true (Real Bee Stage competition mode), hides letter-count hint */
  hideLetterCount?: boolean;
  /** Which panels start expanded in quiz mode */
  defaultOpenClue?: 'none' | 'definition' | 'sentence' | 'history';
  /** When true (Scripps 0:30 Finish Time), pronouncer clue buttons lock while spelling */
  cluesLocked?: boolean;
  /** Explanation shown when cluesLocked is true */
  cluesLockedReason?: string;
}

export const WordCluePanel: React.FC<WordCluePanelProps> = ({
  entry,
  quizMode = false,
  hideLetterCount = false,
  defaultOpenClue = 'none',
  cluesLocked = false,
  cluesLockedReason = 'Finish Time — pronouncer clues are locked. Finish spelling now!',
}) => {
  const needsLiveSentence = !entry.sentence.trim();
  const needsLiveHistory = !entry.wordHistory.trim();
  const needsLiveDef = !entry.definition.trim();

  const [liveClues, setLiveClues] = useState<LiveWordClues | null>(() =>
    needsLiveSentence || needsLiveHistory || needsLiveDef
      ? getCachedLiveWordClues(entry.word)
      : null
  );
  const [isFetchingLiveSentence, setIsFetchingLiveSentence] = useState<boolean>(() =>
    needsLiveSentence && !getCachedLiveWordClues(entry.word)?.sentence
  );
  const [isFetchingLiveDef, setIsFetchingLiveDef] = useState<boolean>(() =>
    needsLiveDef && !getCachedLiveWordClues(entry.word)?.definition
  );
  const [isFetchingLiveHistory, setIsFetchingLiveHistory] = useState<boolean>(() =>
    needsLiveHistory && !getCachedLiveWordClues(entry.word)?.wordHistory
  );

  useEffect(() => {
    let cancelled = false;
    if (!needsLiveSentence && !needsLiveHistory && !needsLiveDef) {
      setLiveClues(null);
      setIsFetchingLiveSentence(false);
      setIsFetchingLiveDef(false);
      setIsFetchingLiveHistory(false);
      return;
    }
    const cached = getCachedLiveWordClues(entry.word);
    setLiveClues(cached);
    setIsFetchingLiveSentence(needsLiveSentence && !cached?.sentence);
    setIsFetchingLiveDef(needsLiveDef && !cached?.definition);
    setIsFetchingLiveHistory(needsLiveHistory && !cached?.wordHistory);

    void lookupLiveWordClues(entry.word, {
      sentence: needsLiveSentence,
      wordHistory: needsLiveHistory,
      definition: needsLiveDef,
    })
      .then((fetched) => {
        if (!cancelled && fetched) {
          setLiveClues(fetched);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsFetchingLiveSentence(false);
          setIsFetchingLiveDef(false);
          setIsFetchingLiveHistory(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [entry.word, needsLiveSentence, needsLiveHistory, needsLiveDef]);

  const effectiveEntry = useMemo<WordEntry>(() => {
    if (!liveClues) return entry;
    return {
      ...entry,
      sentence: entry.sentence.trim() || liveClues.sentence || '',
      wordHistory: entry.wordHistory.trim() || liveClues.wordHistory || '',
      definition: entry.definition.trim() || liveClues.definition || '',
      partOfSpeech: entry.partOfSpeech.trim() || liveClues.partOfSpeech || '',
    };
  }, [entry, liveClues]);

  const sentenceInfo = useMemo(
    () => getExampleSentence(effectiveEntry),
    [effectiveEntry]
  );

  const historyInfo = useMemo(
    () => formatWordHistory(effectiveEntry, { quizMode }),
    [effectiveEntry, quizMode]
  );

  const hasDefinition = effectiveEntry.definition.trim() !== '';

  const defaultHasContent =
    defaultOpenClue === 'sentence'
      ? sentenceInfo.hasSentence
      : defaultOpenClue === 'history'
      ? historyInfo.hasHistory
      : defaultOpenClue === 'definition'
      ? hasDefinition
      : false;

  const [openClue, setOpenClue] = useState<'none' | 'definition' | 'sentence' | 'history'>(
    defaultHasContent ? defaultOpenClue : 'none'
  );
  const [speakingKind, setSpeakingKind] = useState<string | null>(null);

  useEffect(() => {
    setOpenClue(defaultHasContent ? defaultOpenClue : 'none');
    setSpeakingKind(null);
  }, [entry.word, defaultOpenClue, defaultHasContent]);

  const handleSpeak = (kind: string, text: string, slow = false) => {
    if (!text.trim()) return;
    // Play pronunciation cleanly without an overlapping UI plop SFX that clips the opening consonant.
    setSpeakingKind(kind);
    if (kind === 'word' || kind === 'slow') {
      speakWord(text, {
        slow,
        audioUrl: entry.audioUrl,
        onEnd: () => setSpeakingKind(null),
      });
      return;
    }
    speakText(text, {
      slow,
      onEnd: () => setSpeakingKind(null),
    });
  };

  // Always keep the target word blanked out inside "Word in a Sentence";
  // the full unmasked sentence is used strictly for Listen audio playback.
  const displaySentence = sentenceInfo.masked;
  const displayDefinition = quizMode
    ? maskSpellingLeak(effectiveEntry.definition, entry.word, entry.alternateSpellings)
    : effectiveEntry.definition;

  const src = entry.clueSource;
  const NOT_YET =
    src?.status === 'blocked'
      ? `Not in ${src.dictionary} or ${WIKTIONARY_LABEL} yet.`
      : src?.status === 'filled'
      ? `${src.dictionary} doesn't list this detail for the word.`
      : 'No dictionary entry available yet.';

  const liveProvidedSentence = needsLiveSentence && Boolean(liveClues?.sentence);
  const liveProvidedHistory = needsLiveHistory && Boolean(liveClues?.wordHistory);
  const liveProvidedDef = needsLiveDef && Boolean(liveClues?.definition);
  const sentenceSourceLabel = liveProvidedSentence
    ? ` · ${liveClues?.sentenceSource || 'Dictionary'}`
    : '';
  const waitingForSentence = isFetchingLiveSentence && needsLiveSentence && !liveClues?.sentence;
  const waitingForDef = isFetchingLiveDef && needsLiveDef && !liveClues?.definition;
  const waitingForHistory = isFetchingLiveHistory && needsLiveHistory && !liveClues?.wordHistory;
  const liveUsedWikipedia = Boolean(
    (liveProvidedDef && liveClues?.definitionSource === 'Wikipedia') ||
      (liveProvidedHistory && liveClues?.wordHistorySource === 'Wikipedia') ||
      (liveProvidedSentence && liveClues?.sentenceSource === 'Wikipedia')
  );

  const wikt = entry.wiktionary;
  const WIKT_FIELD_NAMES: Record<string, string> = {
    definition: 'Definition',
    sentence: 'Sentence',
    wordHistory: 'Word history',
    pronunciation: 'Pronunciation',
  };
  const wiktFieldsLabel = (wikt?.fields ?? [])
    .map((f) => WIKT_FIELD_NAMES[f])
    .filter(Boolean)
    .join(', ');

  const withPos = (label: string) =>
    effectiveEntry.partOfSpeech ? `${label} · ${effectiveEntry.partOfSpeech}` : label;
  // In quiz mode, NEVER show phonetic pronunciation text (it reveals letters/spelling).
  const quizMetaParts = [
    effectiveEntry.partOfSpeech,
    hideLetterCount ? 'Real Bee Stage · Letter count hidden' : `${spellingKey(entry.word).length} letters`,
  ].filter(Boolean);
  const missing = <span className="italic text-[#7B8B7D] dark:text-[#8CA38D]">{NOT_YET}</span>;
  const sourceHref =
    src?.dictionary.startsWith('Merriam-Webster')
      ? `https://www.merriam-webster.com/dictionary/${encodeURIComponent(entry.word)}`
      : `https://en.wiktionary.org/wiki/${encodeURIComponent(entry.word)}`;

  if (!quizMode) {
    // Full study view (Word Bank details / revealed feedback)
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleSpeak('word', entry.word, false)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E09114] text-white font-semibold text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Volume2 className="w-4 h-4" />
            <span>{speakingKind === 'word' ? 'Speaking...' : 'Hear Pronunciation'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleSpeak('slow', entry.word, true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#1C2B1E] dark:text-[#F2F7F0] border border-[#DCE5D5] dark:border-[#2D4234] font-medium text-sm hover:bg-[#E8F0DF] dark:hover:bg-[#293D2F] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Turtle className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
            <span>{speakingKind === 'slow' ? 'Speaking slowly...' : 'Slow & Clear'}</span>
          </button>
          {(entry.pronunciation || entry.syllables) && (
            <span className="font-mono text-sm text-[#516354] dark:text-[#A9BBA8] ml-1">
              {[entry.pronunciation && `/${entry.pronunciation}/`, entry.syllables].filter(Boolean).join(' · ')}
            </span>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="p-4 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234]">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-[#516354] dark:text-[#A9BBA8] flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
                <span>
                  {withPos('Meaning')}
                  {!waitingForDef && liveProvidedDef && liveClues?.definitionSource
                    ? ` · ${liveClues.definitionSource}`
                    : ''}
                </span>
              </span>
            </div>
            <p className="text-sm text-[#1C2B1E] dark:text-[#F2F7F0] leading-relaxed">
              {waitingForDef ? (
                <span className="italic text-[#7B8B7D] dark:text-[#8CA38D]">Finding definition…</span>
              ) : hasDefinition ? (
                effectiveEntry.definition
              ) : (
                missing
              )}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234]">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-xs font-semibold text-[#516354] dark:text-[#A9BBA8] flex items-center gap-1.5">
                <MessageSquareQuote className="w-3.5 h-3.5 text-[#1F6899] dark:text-[#7DD3FC]" />
                <span>
                  Word in a Sentence
                  {!waitingForSentence ? sentenceSourceLabel : ''}
                </span>
              </span>
              {!waitingForSentence && sentenceInfo.hasSentence && (
                <button
                  type="button"
                  onClick={() => handleSpeak('sentence', sentenceInfo.raw)}
                  className="text-xs font-semibold text-[#1F6899] dark:text-[#7DD3FC] hover:underline cursor-pointer shrink-0"
                >
                  Listen
                </button>
              )}
            </div>
            {waitingForSentence ? (
              <p className="text-sm text-[#7B8B7D] dark:text-[#8CA38D] italic leading-relaxed">
                Finding a real example sentence…
              </p>
            ) : sentenceInfo.hasSentence ? (
              <p className="text-sm text-[#1C2B1E] dark:text-[#F2F7F0] leading-relaxed italic">
                “{displaySentence}”
              </p>
            ) : (
              <p className="text-sm text-[#7B8B7D] dark:text-[#8CA38D] italic leading-relaxed">
                No example sentence listed yet — tap Edit Card to add one.
              </p>
            )}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#FEF5DF]/65 dark:bg-[#2E2514]/85 border border-[#EFE0B8] dark:border-[#5A461C]">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-semibold text-[#8A5A0A] dark:text-[#FDE68A] flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" />
              <span>
                {historyInfo.heading}
                {!waitingForHistory && liveProvidedHistory && liveClues?.wordHistorySource
                  ? ` · ${liveClues.wordHistorySource}`
                  : ''}
              </span>
            </span>
            {!waitingForHistory && historyInfo.hasHistory && (
              <button
                type="button"
                onClick={() => handleSpeak('history', historyInfo.spokenText)}
                className="text-xs font-semibold text-[#8A5A0A] dark:text-[#FDE68A] hover:underline cursor-pointer shrink-0"
              >
                Listen
              </button>
            )}
          </div>
          {waitingForHistory ? (
            <p className="text-sm text-[#7B6B46] dark:text-[#D9C79E] italic leading-relaxed">
              Finding word history…
            </p>
          ) : historyInfo.hasHistory ? (
            <p className="text-sm text-[#3E2C0A] dark:text-[#FDE68A] leading-relaxed">
              {historyInfo.text}
            </p>
          ) : (
            <p className="text-sm text-[#7B6B46] dark:text-[#D9C79E] italic leading-relaxed">
              No word history listed in Wiktionary or Wikipedia yet — check Etymonline below.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7B8B7D] dark:text-[#8CA38D]">
          <span>
            {entry.parentEdited && (
              <span className="block font-medium text-[#2A7D4F] dark:text-[#4ADE80]">
                Includes your family’s saved edits
              </span>
            )}
            {src?.status === 'filled' ? (
              <>
                {wikt || liveProvidedHistory || liveProvidedSentence ? 'Base clues from ' : 'Clues from '}
                <a href={sourceHref} target="_blank" rel="noreferrer" className="underline">
                  {src.dictionary}
                </a>
                {src.headword && src.headword.toLowerCase() !== entry.word.toLowerCase()
                  ? ` (entry for “${src.headword}”)`
                  : ''}
              </>
            ) : wikt ? null : (
              'Explore more:'
            )}
            {wikt && (
              <span className="block">
                {wiktFieldsLabel} from{' '}
                <a href={wikt.url} target="_blank" rel="noreferrer" className="underline">
                  {WIKTIONARY_LABEL}
                </a>{' '}
                ({WIKTIONARY_LICENSE}) via{' '}
                <a href="https://freedictionaryapi.com" target="_blank" rel="noreferrer" className="underline">
                  FreeDictionaryAPI.com
                </a>
              </span>
            )}
            {liveProvidedSentence && liveClues?.sentenceSource === 'Tatoeba' && (
              <span className="block">
                Example sentence from{' '}
                <a href="https://tatoeba.org" target="_blank" rel="noreferrer" className="underline">
                  Tatoeba
                </a>{' '}
                (CC BY 2.0)
              </span>
            )}
            {liveUsedWikipedia && (
              <span className="block">
                Background from{' '}
                <a
                  href={liveClues?.wikipediaUrl || `https://en.wikipedia.org/wiki/${encodeURIComponent(entry.word)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  Wikipedia
                </a>{' '}
                (CC BY-SA 4.0)
              </span>
            )}
            {!wikt &&
              ((liveProvidedHistory && liveClues?.wordHistorySource === 'Wiktionary') ||
                (liveProvidedSentence && liveClues?.sentenceSource === 'Wiktionary') ||
                (liveProvidedDef && liveClues?.definitionSource === 'Wiktionary')) && (
                <span className="block">
                  Live{' '}
                  {[
                    liveProvidedDef && liveClues?.definitionSource === 'Wiktionary' && 'definition',
                    liveProvidedSentence && liveClues?.sentenceSource === 'Wiktionary' && 'sentence',
                    liveProvidedHistory && liveClues?.wordHistorySource === 'Wiktionary' && 'word history',
                  ]
                    .filter(Boolean)
                    .join(', ')}{' '}
                  from{' '}
                  <a
                    href={liveClues?.wiktionaryUrl || `https://en.wiktionary.org/wiki/${encodeURIComponent(entry.word)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                  >
                    {WIKTIONARY_LABEL}
                  </a>{' '}
                  ({WIKTIONARY_LICENSE})
                </span>
              )}
          </span>
          <span className="flex flex-wrap items-center gap-3">
            <a
              href={`https://www.etymonline.com/word/${encodeURIComponent(entry.word)}`}
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]"
            >
              Etymonline
            </a>
            <a
              href={`https://en.wiktionary.org/wiki/${encodeURIComponent(entry.word)}`}
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]"
            >
              Wiktionary
            </a>
            <a
              href={`https://www.dictionary.com/browse/${encodeURIComponent(entry.word)}`}
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]"
            >
              Dictionary.com
            </a>
          </span>
        </div>
      </div>
    );
  }

  const anyQuizCluePending = waitingForSentence || waitingForHistory || waitingForDef;
  const anyQuizClueAvailable = sentenceInfo.hasSentence || historyInfo.hasHistory || hasDefinition;
  const activeClueHasContent =
    (openClue === 'sentence' && (waitingForSentence || sentenceInfo.hasSentence)) ||
    (openClue === 'history' && historyInfo.hasHistory) ||
    (openClue === 'definition' && hasDefinition);

  // Official Spelling Bee Pronouncer Clue Bar for active testing
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Tooltip content={cluesLocked ? cluesLockedReason : 'Hear the word spoken at normal speed'}>
          <button
            type="button"
            disabled={cluesLocked}
            onClick={() => handleSpeak('word', entry.word, false)}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#E09114] text-white font-semibold text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Volume2 className="w-4 h-4" />
            <span>{speakingKind === 'word' ? 'Speaking...' : 'Pronunciation'}</span>
          </button>
        </Tooltip>

        <Tooltip content={cluesLocked ? cluesLockedReason : 'Hear the word spoken slowly and clearly'}>
          <button
            type="button"
            disabled={cluesLocked}
            onClick={() => handleSpeak('slow', entry.word, true)}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] border border-[#DCE5D5] dark:border-[#2D4234] font-medium text-sm hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Turtle className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
            <span>{speakingKind === 'slow' ? 'Slow...' : 'Slow'}</span>
          </button>
        </Tooltip>

        {(waitingForSentence || sentenceInfo.hasSentence) && (
          <Tooltip
            content={
              cluesLocked
                ? cluesLockedReason
                : waitingForSentence
                ? 'Checking dictionaries for a real example sentence…'
                : 'Hear & read a real dictionary sentence (target word stays hidden)'
            }
          >
            <button
              type="button"
              disabled={cluesLocked || waitingForSentence || !sentenceInfo.hasSentence}
              onClick={() => {
                setOpenClue('sentence');
                handleSpeak('sentence', sentenceInfo.raw);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl border text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-55 disabled:cursor-not-allowed ${
                openClue === 'sentence' && sentenceInfo.hasSentence
                  ? 'bg-[#E9F4FB] dark:bg-[#152836] border-[#9ECAE6] dark:border-[#326A91] text-[#1F6899] dark:text-[#7DD3FC]'
                  : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D]'
              }`}
            >
              <MessageSquareQuote className="w-4 h-4" />
              <span>
                {waitingForSentence
                  ? 'Checking Sentence…'
                  : speakingKind === 'sentence'
                  ? 'Speaking...'
                  : 'Use in Sentence'}
              </span>
            </button>
          </Tooltip>
        )}

        {(waitingForHistory || historyInfo.hasHistory) && (
          <Tooltip
            content={
              cluesLocked
                ? cluesLockedReason
                : waitingForHistory
                ? 'Checking dictionaries for word history…'
                : 'Discover where this word came from in history'
            }
          >
            <button
              type="button"
              disabled={cluesLocked || waitingForHistory || !historyInfo.hasHistory}
              onClick={() => {
                const next = openClue === 'history' ? 'none' : 'history';
                setOpenClue(next);
                if (next === 'history') handleSpeak('history', historyInfo.spokenText);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl border text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-55 disabled:cursor-not-allowed ${
                openClue === 'history'
                  ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#E5C97B] dark:border-[#7A5D24] text-[#8A5A0A] dark:text-[#FDE68A]'
                  : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D]'
              }`}
            >
              <History className="w-4 h-4" />
              <span>{waitingForHistory ? 'Checking History…' : 'Word History'}</span>
            </button>
          </Tooltip>
        )}

        {(waitingForDef || hasDefinition) && (
          <Tooltip
            content={
              cluesLocked
                ? cluesLockedReason
                : waitingForDef
                ? 'Checking dictionaries for definition…'
                : 'Hear & read what the word means'
            }
          >
            <button
              type="button"
              disabled={cluesLocked || waitingForDef || !hasDefinition}
              onClick={() => {
                const next = openClue === 'definition' ? 'none' : 'definition';
                setOpenClue(next);
                if (next === 'definition') {
                  handleSpeak(
                    'definition',
                    [effectiveEntry.partOfSpeech, effectiveEntry.definition].filter(Boolean).join('. ')
                  );
                }
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl border text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-55 disabled:cursor-not-allowed ${
                openClue === 'definition'
                  ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-[#A7D7B8] dark:border-[#2E6246] text-[#2A7D4F] dark:text-[#4ADE80]'
                  : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D]'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>{waitingForDef ? 'Checking Meaning…' : 'Definition'}</span>
            </button>
          </Tooltip>
        )}
      </div>

      {cluesLocked && (
        <div className="max-w-lg mx-auto px-3.5 py-2 rounded-xl bg-[#FCECE8] dark:bg-[#331B18] border border-[#F2C3B7] dark:border-[#66332B] text-xs font-semibold text-[#9F3620] dark:text-[#FCA5A5] flex items-center justify-center gap-1.5">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>{cluesLockedReason}</span>
        </div>
      )}

      {/* Safe metadata line — hides phonetic spelling text so the word is never revealed */}
      <p className="text-center text-xs text-[#516354] dark:text-[#A9BBA8] font-mono">
        {quizMetaParts.join(' · ')}
      </p>

      {!anyQuizCluePending && !anyQuizClueAvailable && (
        <p className="text-center text-xs text-[#516354] dark:text-[#A9BBA8] italic max-w-md mx-auto">
          Listen closely to Pronunciation &amp; Slow — extra dictionary clues aren’t listed for this word yet.
        </p>
      )}

      {activeClueHasContent && (
        <div className="max-w-xl mx-auto p-4 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-left">
          {openClue === 'sentence' && (waitingForSentence || sentenceInfo.hasSentence) && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-[#1F6899] dark:text-[#7DD3FC]">
                  Word in a Sentence{!waitingForSentence ? sentenceSourceLabel : ''}
                </span>
                {!cluesLocked && !waitingForSentence && sentenceInfo.hasSentence && (
                  <button
                    type="button"
                    onClick={() => handleSpeak('sentence', sentenceInfo.raw)}
                    className="text-xs font-semibold text-[#1F6899] dark:text-[#7DD3FC] hover:underline cursor-pointer"
                  >
                    Listen again
                  </button>
                )}
              </div>
              {waitingForSentence ? (
                <p className="text-sm text-[#7B8B7D] dark:text-[#8CA38D] italic leading-relaxed">
                  Finding a real example sentence…
                </p>
              ) : (
                <p className="text-sm text-[#1C2B1E] dark:text-[#F2F7F0] leading-relaxed">
                  “{displaySentence}”
                </p>
              )}
            </div>
          )}
          {openClue === 'history' && historyInfo.hasHistory && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-[#8A5A0A] dark:text-[#FDE68A]">
                  {historyInfo.heading}
                </span>
                {!cluesLocked && (
                  <button
                    type="button"
                    onClick={() => handleSpeak('history', historyInfo.spokenText)}
                    className="text-xs font-semibold text-[#8A5A0A] dark:text-[#FDE68A] hover:underline cursor-pointer"
                  >
                    Listen again
                  </button>
                )}
              </div>
              <p className="text-sm text-[#1C2B1E] dark:text-[#F2F7F0] leading-relaxed">{historyInfo.text}</p>
            </div>
          )}
          {openClue === 'definition' && hasDefinition && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-[#2A7D4F] dark:text-[#4ADE80]">
                  {withPos('Definition')}
                </span>
                {!cluesLocked && (
                  <button
                    type="button"
                    onClick={() =>
                      handleSpeak(
                        'definition',
                        [effectiveEntry.partOfSpeech, effectiveEntry.definition].filter(Boolean).join('. ')
                      )
                    }
                    className="text-xs font-semibold text-[#2A7D4F] dark:text-[#4ADE80] hover:underline cursor-pointer"
                  >
                    Listen again
                  </button>
                )}
              </div>
              <p className="text-sm text-[#1C2B1E] dark:text-[#F2F7F0] leading-relaxed">{displayDefinition}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
