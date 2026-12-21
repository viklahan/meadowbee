import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Delete,
  Download,
  Heart,
  Keyboard,
  Mic,
  MicOff,
  Printer,
  RotateCcw,
  Timer,
  Trophy,
} from 'lucide-react';
import type { BeeTier, WordEntry } from '../types';
import { useFamily } from '../context/FamilyContext';
import { useWordBank } from '../hooks/useWordBank';
import { WORD_BANK } from '../data/wordBank';
import { ASSETS, TIER_META } from '../data/badgesAndRanks';
import { asmrAudio } from '../utils/asmrAudio';
import {
  createSpeechRecognizer,
  isSpeechRecognitionSupported,
  parseSpokenSpelling,
  speakWord,
  stopSpeaking,
} from '../utils/speechEngine';
import { preloadWordAudio } from '../utils/liveDictionary';
import { useScrippsClock } from '../utils/scrippsClock';
import { isAcceptedSpelling, spellingKey } from '../utils/spelling';
import { formatWordHistory, getExampleSentence } from '../utils/clueSafety';
import { getCachedLiveWordClues } from '../utils/liveDictionary';
import {
  downloadCertificatePng,
  printCertificate,
  renderCertificateDataUrl,
  type CertificatePayload,
} from '../utils/certificateExport';
import { WordCluePanel } from './WordCluePanel';
import { MemoryTrickCard } from './MemoryTrickCard';
import { SpellingDiffStrip } from './SpellingDiffStrip';
import { CelebrationPetals, StorybookImage } from './MeadowArtwork';
import { WordCardBackdrop } from './WordCardBackdrop';
import { SpellingKeyboard } from './SpellingKeyboard';
import { getCustomListEntries } from '../utils/memoryTricks';
import { drawFreshRandomWords, shuffleWords } from '../utils/wordShuffle';
import {
  getNoSuggestInputProps,
  isTouchPrimaryDevice,
  NO_SUGGEST_FORM_PROPS,
} from '../utils/spellingInput';

type MockFormat = 'survival' | 'ten_word';
type StrikeRule = 'three_hearts' | 'one_strike';
type WordSource = 'escalating' | 'one_bee' | 'two_bee' | 'three_bee' | string;

interface MockRoundRecord {
  round: number;
  entry: WordEntry;
  attempt: string;
  correct: boolean;
  timedOut?: boolean;
}

interface MockBestRecord {
  bestSurvivalRounds: number;
  bestTenWordCorrect: number;
  updatedAt: string;
}

const BEST_STORAGE_KEY = 'meadowbee_mockbee_best_v1';
const MAX_STAGE_LETTERS = 32;

function loadMockBest(childId: string): MockBestRecord {
  try {
    const raw = localStorage.getItem(BEST_STORAGE_KEY);
    if (!raw) return { bestSurvivalRounds: 0, bestTenWordCorrect: 0, updatedAt: '' };
    const parsed = JSON.parse(raw) as Record<string, MockBestRecord>;
    return parsed[childId] || { bestSurvivalRounds: 0, bestTenWordCorrect: 0, updatedAt: '' };
  } catch {
    return { bestSurvivalRounds: 0, bestTenWordCorrect: 0, updatedAt: '' };
  }
}

function saveMockBest(childId: string, next: MockBestRecord): void {
  try {
    const raw = localStorage.getItem(BEST_STORAGE_KEY);
    const parsed: Record<string, MockBestRecord> = raw ? (JSON.parse(raw) as Record<string, MockBestRecord>) : {};
    parsed[childId] = next;
    localStorage.setItem(BEST_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage quota errors
  }
}

function buildMockDeck(
  source: WordSource,
  format: MockFormat,
  customEntriesMap: Map<string, WordEntry[]>
): WordEntry[] {
  if (source.startsWith('list:')) {
    const listWords = customEntriesMap.get(source.slice(5)) || [];
    const shuffled = shuffleWords(listWords);
    return format === 'ten_word' ? shuffled.slice(0, Math.min(10, shuffled.length)) : shuffled;
  }

  if (source === 'one_bee' || source === 'two_bee' || source === 'three_bee') {
    const tierPool = WORD_BANK.filter((w) => w.tier === source);
    return drawFreshRandomWords(tierPool, format === 'ten_word' ? 10 : 40, {
      poolKey: `mock_bee:${source}`,
      preferUnmastered: false,
    });
  }

  // Escalating Official Competition Tiers: Rounds 1-3 One Bee, 4-7 Two Bee, 8+ Three Bee
  const onePool = WORD_BANK.filter((w) => w.tier === 'one_bee');
  const twoPool = WORD_BANK.filter((w) => w.tier === 'two_bee');
  const threePool = WORD_BANK.filter((w) => w.tier === 'three_bee');

  if (format === 'ten_word') {
    return [
      ...drawFreshRandomWords(onePool, 3, { poolKey: 'mock_bee:esc:one_bee', preferUnmastered: false }),
      ...drawFreshRandomWords(twoPool, 4, { poolKey: 'mock_bee:esc:two_bee', preferUnmastered: false }),
      ...drawFreshRandomWords(threePool, 3, { poolKey: 'mock_bee:esc:three_bee', preferUnmastered: false }),
    ];
  }
  return [
    ...drawFreshRandomWords(onePool, 4, { poolKey: 'mock_bee:esc:one_bee', preferUnmastered: false }),
    ...drawFreshRandomWords(twoPool, 6, { poolKey: 'mock_bee:esc:two_bee', preferUnmastered: false }),
    ...drawFreshRandomWords(threePool, 30, { poolKey: 'mock_bee:esc:three_bee', preferUnmastered: false }),
  ];
}

interface MockBeeStageProps {
  onBack: () => void;
  onPracticeMissedWords?: (words: WordEntry[]) => void;
}

export const MockBeeStage: React.FC<MockBeeStageProps> = ({ onBack, onPracticeMissedWords }) => {
  const { activeChild, customWordLists, recordWordAttempt, recordPracticeSession, recentBadgeUnlock } = useFamily();
  const { version: wordBankVersion } = useWordBank();

  const [phase, setPhase] = useState<'setup' | 'playing' | 'summary'>('setup');
  const [format, setFormat] = useState<MockFormat>('survival');
  const [strikeRule, setStrikeRule] = useState<StrikeRule>('three_hearts');
  const [wordSource, setWordSource] = useState<WordSource>('escalating');
  const [timerEnabled, setTimerEnabled] = useState(true);

  const [deck, setDeck] = useState<WordEntry[]>([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [heartsLeft, setHeartsLeft] = useState(3);
  const [records, setRecords] = useState<MockRoundRecord[]>([]);
  const [sessionPoints, setSessionPoints] = useState(0);
  const [combo, setCombo] = useState(0);

  const [spelled, setSpelled] = useState('');
  const [rawTranscript, setRawTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [showLetterPad, setShowLetterPad] = useState(() => isTouchPrimaryDevice());
  const [wordResult, setWordResult] = useState<{
    kind: 'idle' | 'correct' | 'missed';
    message: string;
    pointsText?: string;
    attempt?: string;
  }>({ kind: 'idle', message: '' });

  const recognizerRef = useRef<ReturnType<typeof createSpeechRecognizer>>(null);
  const spellingInputRef = useRef<HTMLInputElement | null>(null);
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);
  const busyRef = useRef(false);
  const startedAtRef = useRef(Date.now());
  const micSupported = isSpeechRecognitionSupported();

  const childId = activeChild?.id || 'local';
  const [personalBest, setPersonalBest] = useState<MockBestRecord>(() => loadMockBest(childId));

  useEffect(() => {
    setPersonalBest(loadMockBest(childId));
  }, [childId]);

  // Custom school lists assigned to this child or all kids
  const availableCustomLists = useMemo(() => {
    if (!activeChild) return customWordLists;
    return customWordLists.filter((l) => l.childId === 'all' || l.childId === activeChild.id);
  }, [activeChild, customWordLists]);

  const customEntriesMap = useMemo(() => {
    void wordBankVersion;
    const map = new Map<string, WordEntry[]>();
    const fallbackTier = (activeChild?.activeTier || 'one_bee') as BeeTier;
    for (const list of availableCustomLists) {
      map.set(list.id, getCustomListEntries(list, fallbackTier));
    }
    return map;
  }, [activeChild?.activeTier, availableCustomLists, wordBankVersion]);

  const current = deck[roundIndex];
  const maxHearts = strikeRule === 'one_strike' ? 1 : 3;

  const stopListening = useCallback(() => {
    if (recognizerRef.current) {
      const rec = recognizerRef.current;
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
    if (phase !== 'playing' || !deck.length) return;
    preloadWordAudio(deck.slice(roundIndex, roundIndex + 5));
  }, [phase, deck, roundIndex]);

  useEffect(() => {
    if (phase !== 'playing' || !current) return;
    stopListening();
    setSpelled('');
    setRawTranscript('');
    setMicError(null);
    setWordResult({ kind: 'idle', message: '' });
    void speakWord(current.word, { audioUrl: current.audioUrl });
    return () => {
      stopListening();
      stopSpeaking();
    };
  }, [phase, current, stopListening]);

  const finishMockBee = useCallback(
    async (finalRecords: MockRoundRecord[], finalPoints: number) => {
      stopListening();
      stopSpeaking();
      const totalCorrect = finalRecords.filter((r) => r.correct).length;
      const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));

      if (finalRecords.length > 0) {
        await recordPracticeSession({
          mode: 'voice_bee',
          wordsPracticed: finalRecords.length,
          correctCount: totalCorrect,
          pointsEarned: finalPoints,
          durationSec,
        });
      }

      const prev = loadMockBest(childId);
      const updatedBest: MockBestRecord = {
        bestSurvivalRounds:
          format === 'survival' ? Math.max(prev.bestSurvivalRounds, totalCorrect) : prev.bestSurvivalRounds,
        bestTenWordCorrect:
          format === 'ten_word' ? Math.max(prev.bestTenWordCorrect, totalCorrect) : prev.bestTenWordCorrect,
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      saveMockBest(childId, updatedBest);
      setPersonalBest(updatedBest);
      setPhase('summary');
    },
    [childId, format, recordPracticeSession, stopListening]
  );

  const handleStartMock = () => {
    const built = buildMockDeck(wordSource, format, customEntriesMap);
    if (!built.length) return;
    asmrAudio.playHoneyPlop();
    startedAtRef.current = Date.now();
    setDeck(built);
    setRoundIndex(0);
    setHeartsLeft(strikeRule === 'one_strike' ? 1 : 3);
    setRecords([]);
    setSessionPoints(0);
    setCombo(0);
    setSpelled('');
    setRawTranscript('');
    setMicError(null);
    setWordResult({ kind: 'idle', message: '' });
    setPhase('playing');
  };

  const handleEvaluate = useCallback(
    async (timedOut = false) => {
      if (phase !== 'playing' || !current || wordResult.kind !== 'idle' || busyRef.current) return;
      if (!timedOut && !spelled.trim()) return;
      busyRef.current = true;
      stopListening();
      try {
        const cleaned = spelled.toLowerCase().replace(/[^a-z]/g, '');
        const isCorrect = !timedOut && isAcceptedSpelling(cleaned, current);
        const rec: MockRoundRecord = {
          round: roundIndex + 1,
          entry: current,
          attempt: timedOut ? cleaned || '(time up)' : cleaned,
          correct: isCorrect,
          timedOut,
        };
        setRecords((prev) => [...prev, rec]);

        if (isCorrect) {
          const nextCombo = combo + 1;
          asmrAudio.playSuccessChime(nextCombo);
          const res = await recordWordAttempt({
            entry: current,
            correct: true,
            mode: 'voice_bee',
            firstTry: true,
            comboCount: nextCombo,
            submittedAnswer: cleaned,
            extraBonusPoints: 15,
          });
          const earned = res.award.totalPoints + res.dailyBonusAwarded;
          setCombo(nextCombo);
          setSessionPoints((p) => p + earned);
          setWordResult({
            kind: 'correct',
            message: `Correct! "${current.word}" advances you to the next round!`,
            pointsText: `+${earned} pts · Stage Clear`,
            attempt: cleaned,
          });
        } else {
          asmrAudio.playGentleRetry();
          setCombo(0);
          setHeartsLeft((h) => Math.max(0, h - 1));
          await recordWordAttempt({
            entry: current,
            correct: false,
            mode: 'voice_bee',
            firstTry: false,
            comboCount: 0,
            submittedAnswer: rec.attempt,
          });
          const officialSpaced = spellingKey(current.word).toUpperCase().split('').join(' - ');
          setWordResult({
            kind: 'missed',
            message: timedOut
              ? `Time's up on the Scripps clock! Official spelling: ${officialSpaced}.`
              : `Not quite — official spelling: ${officialSpaced}. Saved to your Revision List!`,
            attempt: cleaned,
          });
        }
      } finally {
        busyRef.current = false;
      }
    },
    [combo, current, phase, recordWordAttempt, roundIndex, spelled, stopListening, wordResult.kind]
  );

  const scrippsClock = useScrippsClock({
    enabled: phase === 'playing' && timerEnabled && Boolean(current),
    paused: wordResult.kind !== 'idle' || Boolean(recentBadgeUnlock),
    resetKey: `${current?.id ?? 'none'}-${roundIndex}`,
    onEnterFinishTime: () => {
      asmrAudio.playStageBell();
    },
    onExpire: () => {
      void handleEvaluate(true);
    },
  });

  const handleAdvanceRound = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      const eliminated = heartsLeft <= 0;
      const reachedEnd = roundIndex + 1 >= deck.length;
      if (eliminated || reachedEnd) {
        await finishMockBee(records, sessionPoints);
      } else {
        asmrAudio.playPaperFlip();
        setRoundIndex((i) => i + 1);
      }
    } finally {
      busyRef.current = false;
    }
  }, [deck.length, finishMockBee, heartsLeft, records, roundIndex, sessionPoints]);

  useEffect(() => {
    if (phase !== 'playing' || recentBadgeUnlock) return;
    const raf = window.requestAnimationFrame(() => {
      if (document.querySelector('[aria-modal="true"]')) return;
      if (wordResult.kind !== 'idle') {
        nextBtnRef.current?.focus();
      } else if (!isListening && !(showLetterPad && isTouchPrimaryDevice())) {
        spellingInputRef.current?.focus({ preventScroll: true });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [phase, current?.id, wordResult.kind, isListening, recentBadgeUnlock, showLetterPad]);

  const handleToggleMic = () => {
    if (!current || wordResult.kind !== 'idle') return;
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
          setSpelled(parsed.slice(0, MAX_STAGE_LETTERS));
          asmrAudio.playWoodTap(parsed.length);
          if (isFinal) stopListening();
        }
      },
      onError: (code, msg) => {
        if (code !== 'aborted' && msg) setMicError(msg);
        setIsListening(false);
      },
      onEnd: () => setIsListening(false),
    });

    if (!rec) {
      setMicError('This browser does not support voice recognition — type your spelling below!');
      return;
    }
    recognizerRef.current = rec;
    try {
      rec.start();
    } catch {
      setMicError('Could not start the microphone. Type your spelling in the box below.');
      setIsListening(false);
    }
  };

  const correctTotal = records.filter((r) => r.correct).length;
  const missedWords = useMemo(() => records.filter((r) => !r.correct).map((r) => r.entry), [records]);
  const accuracyPct = records.length > 0 ? Math.round((correctTotal / records.length) * 100) : 0;

  const certificatePayload = useMemo<CertificatePayload>(() => {
    const modeLabel = format === 'survival' ? 'Survival Mock Spelling Bee' : '10-Word Stage Mock Bee';
    const ruleLabel = strikeRule === 'one_strike' ? 'Official 1-Strike Rules' : '3 Honey Hearts';
    const clockLabel = timerEnabled ? 'Scripps 2:00 + 0:30 Clock' : 'Untimed Stage';
    return {
      title:
        format === 'ten_word' && correctTotal === records.length && records.length > 0
          ? 'MeadowBee Stage Champion'
          : 'Certificate of Stage Courage',
      recipientName: activeChild?.name || 'MeadowBee Speller',
      achievementLine:
        format === 'survival'
          ? `Cleared ${correctTotal} Competition ${correctTotal === 1 ? 'Round' : 'Rounds'} on Stage`
          : `Spelled ${correctTotal} of ${records.length} Official Stage Words Correctly`,
      subtitle: `${modeLabel} · ${ruleLabel} · ${clockLabel}`,
      stats: [
        { label: 'Rounds Cleared', value: `${correctTotal}` },
        { label: 'Stage Accuracy', value: records.length > 0 ? `${accuracyPct}%` : '—' },
        { label: 'Stage Points', value: `+${sessionPoints}` },
      ],
    };
  }, [accuracyPct, activeChild?.name, correctTotal, format, records.length, sessionPoints, strikeRule, timerEnabled]);

  const certificatePreviewUrl = useMemo(() => {
    if (phase !== 'summary') return '';
    return renderCertificateDataUrl(certificatePayload);
  }, [phase, certificatePayload]);

  // ── SETUP VIEW ──
  if (phase === 'setup') {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Games Hub</span>
          </button>
          {(personalBest.bestSurvivalRounds > 0 || personalBest.bestTenWordCorrect > 0) && (
            <div className="text-xs font-medium text-[#516354] dark:text-[#A9BBA8] font-mono tabular-nums">
              Best: {personalBest.bestSurvivalRounds} Survival · {personalBest.bestTenWordCorrect}/10 Mock
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6 sm:p-8 shadow-[0_8px_24px_rgba(28,43,30,0.04)]">
          <div className="flex flex-col sm:flex-row items-center gap-4 mb-6 pb-6 border-b border-[#DCE5D5] dark:border-[#2D4234]">
            <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#E09114] bg-[#FEF5DF] dark:bg-[#2E2514] shrink-0">
              <StorybookImage src={ASSETS.mascotZinnia} alt="Zinnia Bee stage host" className="w-full h-full object-cover" />
            </div>
            <div className="text-center sm:text-left">
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
                Mock Spelling Bee Stage
              </h1>
              <p className="text-sm text-[#516354] dark:text-[#A9BBA8] mt-1">
                Step up to the microphone with authentic Scripps 2:00 Regular + 0:30 Finish Time rules, hidden letter counts, and a printable Champion Certificate.
              </p>
            </div>
          </div>

          <div className="space-y-6">
            {/* Format */}
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#516354] dark:text-[#A9BBA8] mb-2.5">
                1. Stage Format
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    id: 'survival' as MockFormat,
                    title: 'Survival Bee',
                    desc: 'Escalates One Bee → Two Bee → Three Bee until your hearts run out.',
                  },
                  {
                    id: 'ten_word' as MockFormat,
                    title: '10-Word Stage Mock',
                    desc: 'A crisp 10-round tournament rehearsal with final accuracy & certificate.',
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      asmrAudio.playWoodTap(2);
                      setFormat(opt.id);
                    }}
                    className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                      format === opt.id
                        ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#E09114] text-[#1C2B1E] dark:text-[#F2F7F0]'
                        : 'bg-[#FBFDF7] dark:bg-[#131E16] border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] hover:border-[#2A7D4F]'
                    }`}
                  >
                    <div className="font-display font-bold text-base">{opt.title}</div>
                    <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-1">{opt.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Strikes & Clock */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#516354] dark:text-[#A9BBA8] mb-2.5">
                  2. Elimination Rule
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'three_hearts' as StrikeRule, label: '3 Hearts', sub: 'Kid-friendly' },
                    { id: 'one_strike' as StrikeRule, label: '1 Strike', sub: 'Official rules' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        asmrAudio.playWoodTap(1);
                        setStrikeRule(opt.id);
                      }}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                        strikeRule === opt.id
                          ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-[#2A7D4F] text-[#1C2B1E] dark:text-[#F2F7F0]'
                          : 'bg-[#FBFDF7] dark:bg-[#131E16] border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8]'
                      }`}
                    >
                      <div className="font-semibold text-sm">{opt.label}</div>
                      <div className="text-[11px] opacity-80">{opt.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#516354] dark:text-[#A9BBA8] mb-2.5">
                  3. Competition Clock
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { val: true, label: '2:00 + 0:30', sub: 'Scripps clock' },
                    { val: false, label: 'Untimed', sub: 'Relaxed pace' },
                  ].map((opt) => (
                    <button
                      key={String(opt.val)}
                      type="button"
                      onClick={() => {
                        asmrAudio.playWoodTap(1);
                        setTimerEnabled(opt.val);
                      }}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                        timerEnabled === opt.val
                          ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-[#2A7D4F] text-[#1C2B1E] dark:text-[#F2F7F0]'
                          : 'bg-[#FBFDF7] dark:bg-[#131E16] border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8]'
                      }`}
                    >
                      <div className="font-semibold text-sm">{opt.label}</div>
                      <div className="text-[11px] opacity-80">{opt.sub}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Word Source */}
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#516354] dark:text-[#A9BBA8] mb-2.5">
                4. Word Deck
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'escalating', label: 'Escalating Official Tiers' },
                  { id: 'one_bee', label: 'One Bee Only' },
                  { id: 'two_bee', label: 'Two Bee Only' },
                  { id: 'three_bee', label: 'Three Bee Only' },
                  ...availableCustomLists.map((l) => ({
                    id: `list:${l.id}`,
                    label: `${l.title} (${l.words.length})`,
                  })),
                ].map((src) => (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => {
                      asmrAudio.playWoodTap(1);
                      setWordSource(src.id);
                    }}
                    className={`px-3.5 py-2 min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                      wordSource === src.id
                        ? 'bg-[#2A7D4F] border-[#2A7D4F] text-white'
                        : 'bg-[#F2F6EC] dark:bg-[#203025] border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] hover:border-[#2A7D4F]'
                    }`}
                  >
                    {src.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[#DCE5D5] dark:border-[#2D4234]">
              <p className="text-xs text-[#516354] dark:text-[#A9BBA8]">
                Scripps rule: During the final <strong>0:30 Finish Time</strong>, a brass bell chimes and pronouncer clues lock so you can focus on spelling.
              </p>
              <button
                type="button"
                onClick={handleStartMock}
                className="inline-flex items-center gap-2 px-6 py-3.5 min-h-[50px] rounded-xl bg-[#E09114] text-white font-display font-bold text-base hover:bg-[#C27A0A] transition-colors cursor-pointer"
              >
                <Trophy className="w-5 h-5" />
                <span>Step Up to the Stage</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── TROPHY CEREMONY / SUMMARY ──
  if (phase === 'summary') {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <CelebrationPetals active={correctTotal > 0} />

        <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6 sm:p-8 shadow-[0_8px_24px_rgba(28,43,30,0.04)]">
          <div className="text-center mb-6">
            <div className="w-16 h-16 mx-auto mb-3 rounded-full bg-[#FEF5DF] dark:bg-[#2E2514] border-2 border-[#E09114] flex items-center justify-center">
              <Award className="w-8 h-8 text-[#C27A0A] dark:text-[#F5B82E]" />
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
              Stage Round Complete, {activeChild?.name || 'Champion'}!
            </h2>
            <p className="text-sm text-[#516354] dark:text-[#A9BBA8] mt-1">
              {correctTotal} of {records.length} words spelled correctly ({accuracyPct}% accuracy) · +{sessionPoints} pts earned
            </p>
          </div>

          {/* Printable Certificate Preview */}
          {certificatePreviewUrl && (
            <div className="mb-6">
              <div className="rounded-2xl overflow-hidden border border-[#DCE5D5] dark:border-[#2D4234] shadow-sm bg-[#FBFDF7]">
                <img
                  src={certificatePreviewUrl}
                  alt="MeadowBee Champion Certificate Preview"
                  className="w-full h-auto block"
                />
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 mt-4">
                <button
                  type="button"
                  onClick={() => downloadCertificatePng(certificatePayload)}
                  className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-[#2A7D4F] text-white font-semibold text-sm hover:bg-[#226640] transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Certificate PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => printCertificate(certificatePayload)}
                  className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#E09114] text-[#8A5A0A] dark:text-[#FDE68A] font-semibold text-sm hover:bg-[#FDECC4] dark:hover:bg-[#3A2E18] transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Certificate</span>
                </button>
              </div>
            </div>
          )}

          {/* Round-by-Round Log */}
          <div className="mb-6">
            <h3 className="font-display text-sm font-bold text-[#1C2B1E] dark:text-[#F2F7F0] mb-2.5">
              Official Stage Scorecard ({records.length} rounds)
            </h3>
            <div className="divide-y divide-[#E7EFE0] dark:divide-[#26382C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-xl overflow-hidden">
              {records.map((rec) => (
                <div
                  key={`${rec.round}-${rec.entry.id}`}
                  className="relative overflow-hidden px-4 py-2.5 bg-[#FBFDF7] dark:bg-[#131E16] text-sm"
                >
                  <WordCardBackdrop
                    word={rec.entry.word}
                    tint={rec.correct ? 'meadow' : 'red'}
                    size="sm"
                    align="center-right"
                    showUnderline={false}
                  />
                  <div className="relative z-10 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs text-[#516354] dark:text-[#A9BBA8] tabular-nums w-8">
                        R{rec.round}
                      </span>
                      <span className="font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] truncate">
                        {rec.entry.word}
                      </span>
                      <span className="text-xs text-[#516354] dark:text-[#A9BBA8] hidden sm:inline">
                        · {TIER_META[rec.entry.tier].label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {!rec.correct && (
                        <span className="font-mono text-xs text-[#A63A24] dark:text-[#FCA5A5] line-through">
                          {rec.attempt}
                        </span>
                      )}
                      <span
                        className={`text-xs font-bold ${
                          rec.correct
                            ? 'text-[#2A7D4F] dark:text-[#4ADE80]'
                            : 'text-[#A63A24] dark:text-[#FCA5A5]'
                        }`}
                      >
                        {rec.correct ? '✓ Correct' : rec.timedOut ? '⏱ Time Up' : '✕ Missed'}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {missedWords.length > 0 && onPracticeMissedWords && (
              <button
                type="button"
                onClick={() => onPracticeMissedWords(missedWords)}
                className="px-5 py-3 min-h-[44px] rounded-xl bg-[#E09114] text-white font-semibold text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer"
              >
                Practice {missedWords.length} Missed {missedWords.length === 1 ? 'Word' : 'Words'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="px-5 py-3 min-h-[44px] rounded-xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] font-semibold text-sm hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] transition-colors cursor-pointer"
            >
              Play Again
            </button>
            <button
              type="button"
              onClick={onBack}
              className="px-5 py-3 min-h-[44px] rounded-xl text-[#516354] dark:text-[#A9BBA8] font-semibold text-sm hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] cursor-pointer"
            >
              Back to Games Hub
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── LIVE STAGE ARENA ──
  if (!current) return null;
  const tierInfo = TIER_META[current.tier];

  return (
    <div className="max-w-3xl mx-auto">
      <CelebrationPetals active={wordResult.kind === 'correct'} />

      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <button
          type="button"
          onClick={() => {
            stopListening();
            stopSpeaking();
            setPhase('setup');
          }}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Leave Stage</span>
        </button>

        <div className="flex flex-wrap items-center gap-3 text-sm text-[#516354] dark:text-[#A9BBA8]">
          <span className="font-mono font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums">
            Round {roundIndex + 1}
            {format === 'ten_word' ? ` / ${deck.length}` : ''}
          </span>
          <span aria-hidden="true">·</span>
          <span>{tierInfo.label}</span>
          <span aria-hidden="true">·</span>
          <span
            className="inline-flex items-center gap-1"
            role="img"
            aria-label={`${heartsLeft} of ${maxHearts} stage hearts remaining`}
          >
            {Array.from({ length: maxHearts }).map((_, idx) => (
              <Heart
                key={idx}
                className={`w-4 h-4 ${
                  idx < heartsLeft ? 'text-[#D95B43] dark:text-[#F27E66]' : 'text-[#DCE5D5] dark:text-[#2D4234]'
                }`}
                fill={idx < heartsLeft ? 'currentColor' : 'none'}
              />
            ))}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono font-semibold text-[#C27A0A] dark:text-[#F5B82E] tabular-nums">
            +{sessionPoints} pts
          </span>
        </div>
      </div>

      {/* Main Stage Card */}
      <div className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6 sm:p-8 shadow-[0_8px_24px_rgba(28,43,30,0.04)]">
        <WordCardBackdrop
          word={wordResult.kind !== 'idle' ? current.word : undefined}
          tier={current.tier}
          size="lg"
          align="bottom-right"
        />
        <div className="relative z-10">
        {/* Scripps Clock Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-[#E7EFE0] dark:border-[#26382C]">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
              Official Mock Bee Stage
            </h2>
            <p className="text-xs text-[#516354] dark:text-[#A9BBA8]">
              1 try per word · Letter count hidden · Ask pronouncer clues during Regular Time
            </p>
          </div>

          {timerEnabled && (
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border font-mono text-xs sm:text-sm font-bold tabular-nums ${
                scrippsClock.phase === 'finish' || scrippsClock.phase === 'expired'
                  ? 'bg-[#FCECE8] dark:bg-[#331B18] border-[#D95B43] text-[#A63A24] dark:text-[#FCA5A5]'
                  : scrippsClock.displaySeconds <= 30
                  ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#E09114] text-[#8A5A0A] dark:text-[#FDE68A]'
                  : 'bg-[#F2F6EC] dark:bg-[#203025] border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0]'
              }`}
              role="timer"
              aria-live="off"
            >
              <Timer className="w-4 h-4" />
              <span>
                {scrippsClock.phase === 'finish'
                  ? `Finish Time ${scrippsClock.displayFormatted} · Spell Now!`
                  : scrippsClock.phase === 'expired'
                  ? '0:00 · Time Up'
                  : `Regular ${scrippsClock.displayFormatted} (+0:30)`}
              </span>
            </div>
          )}
        </div>

        {/* Pronouncer Clues */}
        <WordCluePanel
          key={current.id}
          entry={current}
          quizMode={true}
          defaultOpenClue="none"
          hideLetterCount={true}
          cluesLocked={timerEnabled && scrippsClock.cluesLocked}
          cluesLockedReason="Finish Time (0:30): Pronouncer questions are locked — lock in your spelling now!"
        />

        {/* Entered Letters Display */}
        <div
          className="my-6 cursor-text"
          onClick={() => wordResult.kind === 'idle' && spellingInputRef.current?.focus()}
        >
          <div className="flex flex-wrap items-center justify-center gap-2 min-h-[60px]">
            {spelled.length === 0 ? (
              <div className="px-5 py-3 rounded-2xl bg-[#F2F6EC] dark:bg-[#203025] border-2 border-dashed border-[#C7D4BF] dark:border-[#3A5442] text-xs font-medium text-[#516354] dark:text-[#A9BBA8]">
                Spell aloud or type below — letter count is hidden on stage
              </div>
            ) : (
              spelled.split('').map((ch, i) => (
                <div
                  key={i}
                  className={`w-11 h-12 sm:w-12 sm:h-14 rounded-xl font-display text-2xl font-bold uppercase flex items-center justify-center ${
                    wordResult.kind === 'correct'
                      ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-2 border-[#2A7D4F] text-[#1C2B1E] dark:text-[#F2F7F0]'
                      : wordResult.kind === 'missed'
                      ? 'bg-[#FCECE8] dark:bg-[#331B18] border-2 border-[#D95B43] text-[#1C2B1E] dark:text-[#F2F7F0]'
                      : 'bg-[#FEF5DF] dark:bg-[#2E2514] border-2 border-[#E09114] text-[#1C2B1E] dark:text-[#F2F7F0]'
                  }`}
                >
                  {ch}
                </div>
              ))
            )}
          </div>
          {rawTranscript && (
            <p className="text-center text-xs text-[#516354] dark:text-[#A9BBA8] mt-2">
              Heard: “{rawTranscript}”
            </p>
          )}
        </div>

        {/* Result Feedback */}
        {wordResult.kind !== 'idle' && (
          <div className="max-w-xl mx-auto mb-6 space-y-3">
            <div
              className={`p-4 rounded-xl border text-center ${
                wordResult.kind === 'correct'
                  ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-[#A7D7B8] dark:border-[#2E6246] text-[#1C2B1E] dark:text-[#F2F7F0]'
                  : 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#EFE0B8] dark:border-[#5A461C] text-[#5C3D05] dark:text-[#FDE68A]'
              }`}
              role="status"
              aria-live="polite"
            >
              <div className="flex flex-wrap items-center justify-center gap-2 font-semibold text-sm">
                <span>{wordResult.message}</span>
                {wordResult.pointsText && (
                  <span className="font-mono font-bold text-[#2A7D4F] dark:text-[#4ADE80] bg-white dark:bg-[#18251C] px-2.5 py-0.5 rounded-lg border border-[#A7D7B8] dark:border-[#2E6246]">
                    {wordResult.pointsText}
                  </span>
                )}
              </div>
              {(() => {
                const live = getCachedLiveWordClues(current.word);
                const enriched = live
                  ? {
                      ...current,
                      sentence: current.sentence.trim() || live.sentence || '',
                      wordHistory: current.wordHistory.trim() || live.wordHistory || '',
                    }
                  : current;
                const h = formatWordHistory(enriched, { quizMode: false });
                const s = getExampleSentence(enriched);
                if (!h.hasHistory && !s.hasSentence) return null;
                return (
                  <div className="mt-3 pt-3 border-t border-[#DCE5D5] dark:border-[#2D4234] text-left text-xs space-y-1">
                    {h.hasHistory && (
                      <div>
                        <strong>{h.heading}:</strong> {h.text}
                      </div>
                    )}
                    {s.hasSentence && (
                      <div>
                        <strong>Sentence:</strong> “{s.masked}”
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {wordResult.kind === 'missed' && wordResult.attempt && (
              <SpellingDiffStrip attempt={wordResult.attempt} targetWord={current.word} revealCorrect={true} />
            )}
            {wordResult.kind === 'missed' && <MemoryTrickCard entry={current} compact />}
          </div>
        )}

        {/* Controls */}
        {wordResult.kind === 'idle' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleToggleMic}
                className={`inline-flex items-center gap-2 px-5 py-3 min-h-[48px] rounded-xl font-display font-bold text-sm transition-all cursor-pointer ${
                  isListening
                    ? 'bg-[#D95B43] text-white'
                    : 'bg-[#2A7D4F] text-white hover:bg-[#226640]'
                }`}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{isListening ? 'Listening… Tap to Stop' : micSupported ? 'Spell Aloud' : 'Use Keyboard'}</span>
              </button>

              <button
                type="button"
                disabled={!spelled.trim()}
                onClick={() => void handleEvaluate(false)}
                className="inline-flex items-center gap-2 px-6 py-3 min-h-[48px] rounded-xl bg-[#E09114] text-white font-display font-bold text-sm hover:bg-[#C27A0A] disabled:opacity-45 transition-colors cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Lock In Spelling</span>
              </button>
            </div>

            {micError && (
              <p className="text-center text-xs text-[#8A5A0A] dark:text-[#FDE68A] bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C] rounded-xl px-4 py-2 max-w-md mx-auto">
                {micError}
              </p>
            )}

            <form
              {...NO_SUGGEST_FORM_PROPS}
              onSubmit={(e) => {
                e.preventDefault();
                void handleEvaluate(false);
              }}
              className="p-4 rounded-2xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="mock-bee-input" className="text-xs font-medium text-[#516354] dark:text-[#A9BBA8]">
                  {showLetterPad
                    ? 'Spell using the pad below (or a hardware keyboard), then Lock In'
                    : 'Type your official spelling and press Enter'}
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-pressed={showLetterPad}
                    onClick={() => {
                      asmrAudio.playWoodTap(2);
                      const nextOpen = !showLetterPad;
                      setShowLetterPad(nextOpen);
                      if (!nextOpen) {
                        window.requestAnimationFrame(() => spellingInputRef.current?.focus());
                      }
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                      showLetterPad
                        ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#E09114] text-[#8A5A0A] dark:text-[#FDE68A]'
                        : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0]'
                    }`}
                  >
                    <Keyboard className="w-3.5 h-3.5" />
                    <span>{showLetterPad ? 'Hide Pad' : 'Spelling Pad'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpelled((s) => s.slice(0, -1))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] cursor-pointer"
                  >
                    <Delete className="w-3.5 h-3.5" />
                    <span>Undo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpelled('')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                </div>
              </div>

              <input
                ref={spellingInputRef}
                id="mock-bee-input"
                {...getNoSuggestInputProps({
                  suppressVirtualKeyboard: showLetterPad,
                  enterKeyHint: 'done',
                  fieldKey: `mock-${current.id}-${roundIndex}`,
                })}
                value={spelled}
                onChange={(e) => {
                  const next = e.target.value.toLowerCase().replace(/[^a-z]/g, '').slice(0, MAX_STAGE_LETTERS);
                  setSpelled(next);
                }}
                placeholder={
                  showLetterPad
                    ? 'Tap letters below or type on a keyboard…'
                    : 'Tap here and type your spelling…'
                }
                className="w-full px-4 py-3.5 min-h-[50px] rounded-xl bg-white dark:bg-[#18251C] border-2 border-[#C7D4BF] dark:border-[#3A5442] focus:border-[#E09114] focus:outline-none font-display text-lg font-bold tracking-[0.2em] uppercase text-center text-[#1C2B1E] dark:text-[#F2F7F0]"
              />

              {showLetterPad && (
                <SpellingKeyboard
                  onLetter={(ch) => {
                    if (spelled.length < MAX_STAGE_LETTERS) {
                      asmrAudio.playWoodTap(spelled.length);
                      setSpelled((s) => s + ch);
                    }
                  }}
                  onBackspace={() => {
                    asmrAudio.playWoodTap(1);
                    setSpelled((s) => s.slice(0, -1));
                  }}
                  onSubmit={() => void handleEvaluate(false)}
                  submitLabel="Lock In Spelling"
                  submitDisabled={!spelled.trim()}
                  onUseDeviceKeyboard={() => {
                    asmrAudio.playWoodTap(2);
                    setShowLetterPad(false);
                    window.requestAnimationFrame(() => spellingInputRef.current?.focus());
                  }}
                />
              )}
            </form>
          </div>
        ) : (
          <div className="flex justify-center">
            <button
              ref={nextBtnRef}
              type="button"
              onClick={() => void handleAdvanceRound()}
              className="px-7 py-3.5 min-h-[50px] rounded-xl bg-[#2A7D4F] text-white font-display font-bold text-base hover:bg-[#226640] transition-colors cursor-pointer"
            >
              {heartsLeft <= 0
                ? 'View Stage Certificate & Results'
                : roundIndex + 1 >= deck.length
                ? 'Claim Champion Certificate'
                : `Next Round (Round ${roundIndex + 2})`}
            </button>
          </div>
        )}
        </div>
      </div>
    </div>
  );
};
