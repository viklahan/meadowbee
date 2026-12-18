import React, { useState } from 'react';
import { BookOpen, History, MessageSquareQuote, Turtle, Volume2 } from 'lucide-react';
import type { WordEntry } from '../types';
import { maskWordInSentence, speakText } from '../utils/speechEngine';
import { asmrAudio } from '../utils/asmrAudio';
import { Tooltip } from './Tooltip';
import { spellingKey } from '../utils/spelling';

interface WordCluePanelProps {
  entry: WordEntry;
  /** When true (Voice Bee / Scramble), masks the target word inside the sentence & hides raw spelling */
  quizMode?: boolean;
  /** Which panels start expanded in quiz mode */
  defaultOpenClue?: 'none' | 'definition' | 'sentence' | 'history';
}

export const WordCluePanel: React.FC<WordCluePanelProps> = ({
  entry,
  quizMode = false,
  defaultOpenClue = 'none',
}) => {
  // Only start a clue open if it has content (official-list words have none yet).
  const defaultHasContent =
    defaultOpenClue === 'sentence'
      ? entry.sentence.trim() !== ''
      : defaultOpenClue === 'history'
      ? entry.wordHistory.trim() !== '' || entry.origin.trim() !== ''
      : defaultOpenClue === 'definition'
      ? entry.definition.trim() !== ''
      : false;
  const [openClue, setOpenClue] = useState<'none' | 'definition' | 'sentence' | 'history'>(
    defaultHasContent ? defaultOpenClue : 'none'
  );
  const [speakingKind, setSpeakingKind] = useState<string | null>(null);

  const handleSpeak = (kind: string, text: string, slow = false) => {
    asmrAudio.playHoneyPlop();
    setSpeakingKind(kind);
    speakText(text, {
      slow,
      onEnd: () => setSpeakingKind(null),
    });
  };

  const displaySentence = quizMode ? maskWordInSentence(entry.sentence, entry.word) : entry.sentence;

  // Official-list words carry spellings only; their clue fields are '' until a real
  // dictionary source fills them. Never speak or show invented text for a blank.
  const has = {
    sentence: entry.sentence.trim() !== '',
    history: entry.wordHistory.trim() !== '' || entry.origin.trim() !== '',
    definition: entry.definition.trim() !== '',
  };
  // Say WHY a clue is empty — never fill it.
  const src = entry.clueSource;
  const NOT_YET =
    src?.status === 'blocked'
      ? `Not in ${src.dictionary}: needs another source.`
      : src?.status === 'filled'
      ? `${src.dictionary} doesn't give this for the word.`
      : 'Not loaded yet: the official list prints spellings only.';
  const withPos = (label: string) => (entry.partOfSpeech ? `${label} · ${entry.partOfSpeech}` : label);
  const withOrigin = (label: string) => (entry.origin ? `${label} · ${entry.origin}` : label);
  const guideParts = [
    entry.pronunciation ? `/${entry.pronunciation}/` : '',
    entry.partOfSpeech,
    `${spellingKey(entry.word).length} letters`,
  ].filter(Boolean);
  const missing = <span className="italic text-[#7B8B7D] dark:text-[#8CA38D]">{NOT_YET}</span>;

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
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#1C2B1E] dark:text-[#F2F7F0] border border-[#DCE5D5] dark:border-[#2D4234] font-medium text-sm hover:bg-[#E8F0DF] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Turtle className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
            <span>Slow & Clear</span>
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
                {withPos('Meaning')}
              </span>
            </div>
            <p className="text-sm text-[#1C2B1E] dark:text-[#F2F7F0] leading-relaxed">{has.definition ? entry.definition : missing}</p>
          </div>

          <div className="p-4 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234]">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-[#516354] dark:text-[#A9BBA8] flex items-center gap-1.5">
                <MessageSquareQuote className="w-3.5 h-3.5 text-[#1F6899] dark:text-[#7DD3FC]" />
                Word in a Sentence
              </span>
              {has.sentence && (
                <button
                  type="button"
                  onClick={() => handleSpeak('sentence', entry.sentence)}
                  className="text-xs font-semibold text-[#1F6899] dark:text-[#7DD3FC] hover:underline cursor-pointer"
                >
                  Listen
                </button>
              )}
            </div>
            <p className="text-sm text-[#1C2B1E] dark:text-[#F2F7F0] leading-relaxed italic">
              {has.sentence ? `“${displaySentence}”` : missing}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#FEF5DF]/65 border border-[#EFE0B8] dark:border-[#5A461C]">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-semibold text-[#8A5A0A] dark:text-[#FDE68A] flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" />
              {withOrigin('History of the Word')}
            </span>
            {has.history && (
              <button
                type="button"
                onClick={() => handleSpeak('history', `Origin: ${entry.origin}. ${entry.wordHistory}`)}
                className="text-xs font-semibold text-[#8A5A0A] dark:text-[#FDE68A] hover:underline cursor-pointer"
              >
                Listen
              </button>
            )}
          </div>
          <p className="text-sm text-[#3E2C0A] leading-relaxed">{has.history ? entry.wordHistory : missing}</p>
        </div>

        {src?.status === 'filled' && (
          // Attribution required by the Merriam-Webster API terms. Study view only:
          // the related headword would give the spelling away in quiz mode.
          <p className="text-xs text-[#7B8B7D] dark:text-[#8CA38D]">
            Clues from{' '}
            <a href="https://www.merriam-webster.com/" target="_blank" rel="noreferrer" className="underline">
              {src.dictionary}
            </a>
            {src.headword ? ` (entry for “${src.headword}”)` : ''}
            {` · fetched ${src.fetchedAt.slice(0, 10)}`}
          </p>
        )}
      </div>
    );
  }

  // Official Spelling Bee Pronouncer Clue Bar for active testing
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Tooltip content="Hear the word spoken at normal speed">
          <button
            type="button"
            onClick={() => handleSpeak('word', entry.word, false)}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#E09114] text-white font-semibold text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Volume2 className="w-4 h-4" />
            <span>{speakingKind === 'word' ? 'Speaking...' : 'Pronunciation'}</span>
          </button>
        </Tooltip>

        <Tooltip content="Hear the word spoken slowly and clearly">
          <button
            type="button"
            onClick={() => handleSpeak('slow', entry.word, true)}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] border border-[#DCE5D5] dark:border-[#2D4234] font-medium text-sm hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Turtle className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
            <span>Slow</span>
          </button>
        </Tooltip>

        <Tooltip content={has.sentence ? 'Hear & read an example sentence (target word stays hidden)' : NOT_YET}>
          <button
            type="button"
            disabled={!has.sentence}
            onClick={() => {
              const next = openClue === 'sentence' ? 'none' : 'sentence';
              setOpenClue(next);
              if (next === 'sentence') handleSpeak('sentence', entry.sentence);
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl border text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed ${
              openClue === 'sentence'
                ? 'bg-[#E9F4FB] dark:bg-[#152836] border-[#9ECAE6] text-[#1F6899] dark:text-[#7DD3FC]'
                : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D]'
            }`}
          >
            <MessageSquareQuote className="w-4 h-4" />
            <span>Use in Sentence</span>
          </button>
        </Tooltip>

        <Tooltip content={has.history ? 'Discover where this word came from in history' : NOT_YET}>
          <button
            type="button"
            disabled={!has.history}
            onClick={() => {
              const next = openClue === 'history' ? 'none' : 'history';
              setOpenClue(next);
              if (next === 'history') handleSpeak('history', `Word history from ${entry.origin}. ${entry.wordHistory}`);
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl border text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed ${
              openClue === 'history'
                ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#E5C97B] dark:border-[#7A5D24] text-[#8A5A0A] dark:text-[#FDE68A]'
                : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D]'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Word History</span>
          </button>
        </Tooltip>

        <Tooltip content={has.definition ? 'Hear & read what the word means' : NOT_YET}>
          <button
            type="button"
            disabled={!has.definition}
            onClick={() => {
              const next = openClue === 'definition' ? 'none' : 'definition';
              setOpenClue(next);
              if (next === 'definition') handleSpeak('definition', [entry.partOfSpeech, entry.definition].filter(Boolean).join('. '));
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl border text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed ${
              openClue === 'definition'
                ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-[#A7D7B8] dark:border-[#2E6246] text-[#2A7D4F] dark:text-[#4ADE80]'
                : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D]'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Definition</span>
          </button>
        </Tooltip>
      </div>

      {/* Phonetic guide line (safe clue without giving away exact spelling) */}
      <p className="text-center text-xs text-[#516354] dark:text-[#A9BBA8] font-mono">
        {entry.pronunciation ? 'Pronunciation guide: ' : ''}{guideParts.join(' · ')}
      </p>

      {openClue !== 'none' && (
        <div className="max-w-xl mx-auto p-4 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-left">
          {openClue === 'sentence' && (
            <div>
              <div className="text-xs font-semibold text-[#1F6899] dark:text-[#7DD3FC] mb-1">Word in a Sentence</div>
              <p className="text-sm text-[#1C2B1E] dark:text-[#F2F7F0] leading-relaxed">“{displaySentence}”</p>
            </div>
          )}
          {openClue === 'history' && (
            <div>
              <div className="text-xs font-semibold text-[#8A5A0A] dark:text-[#FDE68A] mb-1">
                {withOrigin('History of the Word')}
              </div>
              <p className="text-sm text-[#1C2B1E] dark:text-[#F2F7F0] leading-relaxed">{entry.wordHistory}</p>
            </div>
          )}
          {openClue === 'definition' && (
            <div>
              <div className="text-xs font-semibold text-[#2A7D4F] dark:text-[#4ADE80] mb-1">
                {withPos('Definition')}
              </div>
              <p className="text-sm text-[#1C2B1E] dark:text-[#F2F7F0] leading-relaxed">{entry.definition}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
