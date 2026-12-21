import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Download,
  Heart,
  Keyboard,
  Mic,
  MicOff,
  Plus,
  Printer,
  Timer,
  Trash2,
  Users,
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
import {
  downloadCertificatePng,
  printCertificate,
  renderCertificateDataUrl,
  type CertificatePayload,
} from '../utils/certificateExport';
import { WordCluePanel } from './WordCluePanel';
import { SpellingDiffStrip } from './SpellingDiffStrip';
import { CelebrationPetals, StorybookImage } from './MeadowArtwork';
import { WordCardBackdrop } from './WordCardBackdrop';
import { SpellingKeyboard } from './SpellingKeyboard';
import {
  getNoSuggestInputProps,
  isTouchPrimaryDevice,
  NO_SUGGEST_FORM_PROPS,
} from '../utils/spellingInput';

interface BeePlayer {
  id: string;
  name: string;
  tier: BeeTier;
  hearts: number;
  correctCount: number;
  attempts: number;
  eliminated: boolean;
}

type FamilyBeePhase = 'setup' | 'handoff' | 'turn' | 'turn_result' | 'winner';

function pickRandomWordForTier(tier: BeeTier, usedIds: Set<string>): WordEntry {
  const pool = WORD_BANK.filter((w) => w.tier === tier && !usedIds.has(w.id));
  const fallback = pool.length > 0 ? pool : WORD_BANK.filter((w) => w.tier === tier);
  const finalPool = fallback.length > 0 ? fallback : WORD_BANK;
  return finalPool[Math.floor(Math.random() * finalPool.length)];
}

interface FamilyBeeNightProps {
  onBack: () => void;
}

export const FamilyBeeNight: React.FC<FamilyBeeNightProps> = ({ onBack }) => {
  const { childrenList } = useFamily();
  const { version: wordBankVersion } = useWordBank();

  const [phase, setPhase] = useState<FamilyBeePhase>('setup');
  const [maxHearts, setMaxHearts] = useState<1 | 3>(3);
  const [timerEnabled, setTimerEnabled] = useState(true);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerTier, setNewPlayerTier] = useState<BeeTier>('two_bee');

  const [players, setPlayers] = useState<BeePlayer[]>(() => {
    const initial: BeePlayer[] = childrenList.slice(0, 3).map((c) => ({
      id: c.id,
      name: c.name,
      tier: c.activeTier,
      hearts: 3,
      correctCount: 0,
      attempts: 0,
      eliminated: false,
    }));
    if (initial.length < 2) {
      initial.push({
        id: 'guest-parent',
        name: 'Mom / Dad',
        tier: 'three_bee',
        hearts: 3,
        correctCount: 0,
        attempts: 0,
        eliminated: false,
      });
    }
    if (initial.length < 2) {
      initial.unshift({
        id: 'guest-speller-1',
        name: 'Speller 1',
        tier: 'one_bee',
        hearts: 3,
        correctCount: 0,
        attempts: 0,
        eliminated: false,
      });
    }
    return initial;
  });

  const [roundNumber, setRoundNumber] = useState(1);
  const [activePlayerIdx, setActivePlayerIdx] = useState(0);
  const [currentWord, setCurrentWord] = useState<WordEntry | null>(null);
  const [spelled, setSpelled] = useState('');
  const [rawTranscript, setRawTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [showLetterPad, setShowLetterPad] = useState(() => isTouchPrimaryDevice());
  const [lastOutcome, setLastOutcome] = useState<{
    correct: boolean;
    timedOut?: boolean;
    attempt: string;
    word: WordEntry;
  } | null>(null);

  const usedWordIdsRef = useRef<Set<string>>(new Set());
  const recognizerRef = useRef<ReturnType<typeof createSpeechRecognizer>>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const busyRef = useRef(false);
  const micSupported = isSpeechRecognitionSupported();

  const activePlayer = players[activePlayerIdx];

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

  const prepareWordForPlayer = useCallback(
    (player: BeePlayer) => {
      void wordBankVersion;
      const word = pickRandomWordForTier(player.tier, usedWordIdsRef.current);
      usedWordIdsRef.current.add(word.id);
      setCurrentWord(word);
      preloadWordAudio([word]);
    },
    [wordBankVersion]
  );

  const handleAddPlayer = (name: string, tier: BeeTier, id?: string) => {
    const clean = name.trim().slice(0, 28);
    if (!clean || players.length >= 4) return;
    if (id && players.some((p) => p.id === id)) return;
    asmrAudio.playWoodTap(2);
    setPlayers((prev) => [
      ...prev,
      {
        id: id || `guest-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: clean,
        tier,
        hearts: maxHearts,
        correctCount: 0,
        attempts: 0,
        eliminated: false,
      },
    ]);
    setNewPlayerName('');
  };

  const handleStartGame = () => {
    if (players.length < 2) return;
    asmrAudio.playHoneyPlop();
    usedWordIdsRef.current = new Set();
    const resetPlayers = players.map((p) => ({
      ...p,
      hearts: maxHearts,
      correctCount: 0,
      attempts: 0,
      eliminated: false,
    }));
    setPlayers(resetPlayers);
    setRoundNumber(1);
    setActivePlayerIdx(0);
    setLastOutcome(null);
    prepareWordForPlayer(resetPlayers[0]);
    setPhase('handoff');
  };

  const handleReadyForTurn = () => {
    if (!currentWord) return;
    setSpelled('');
    setRawTranscript('');
    setMicError(null);
    setPhase('turn');
    void speakWord(currentWord.word, { audioUrl: currentWord.audioUrl });
    window.requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleSubmitTurn = useCallback(
    (timedOut = false) => {
      if (phase !== 'turn' || !currentWord || !activePlayer || busyRef.current) return;
      if (!timedOut && !spelled.trim()) return;
      busyRef.current = true;
      stopListening();
      try {
        const cleaned = spelled.toLowerCase().replace(/[^a-z]/g, '');
        const isCorrect = !timedOut && isAcceptedSpelling(cleaned, currentWord);
        if (isCorrect) {
          asmrAudio.playSuccessChime(2);
        } else {
          asmrAudio.playGentleRetry();
        }

        setPlayers((prev) =>
          prev.map((p, idx) => {
            if (idx !== activePlayerIdx) return p;
            const nextHearts = isCorrect ? p.hearts : Math.max(0, p.hearts - 1);
            return {
              ...p,
              attempts: p.attempts + 1,
              correctCount: p.correctCount + (isCorrect ? 1 : 0),
              hearts: nextHearts,
              eliminated: nextHearts <= 0,
            };
          })
        );

        setLastOutcome({
          correct: isCorrect,
          timedOut,
          attempt: timedOut ? cleaned || '(time up)' : cleaned,
          word: currentWord,
        });
        setPhase('turn_result');
      } finally {
        busyRef.current = false;
      }
    },
    [activePlayer, activePlayerIdx, currentWord, phase, spelled, stopListening]
  );

  const scrippsClock = useScrippsClock({
    enabled: phase === 'turn' && timerEnabled && Boolean(currentWord),
    paused: false,
    resetKey: `${roundNumber}-${activePlayerIdx}-${currentWord?.id ?? 'none'}`,
    onEnterFinishTime: () => {
      asmrAudio.playStageBell();
    },
    onExpire: () => {
      handleSubmitTurn(true);
    },
  });

  const handleNextPlayer = () => {
    stopListening();
    stopSpeaking();
    const aliveIndices = players
      .map((p, idx) => (!p.eliminated ? idx : -1))
      .filter((idx) => idx >= 0);

    if (aliveIndices.length <= 1) {
      setPhase('winner');
      return;
    }

    // Find next alive player after activePlayerIdx
    let nextIdx = -1;
    let wrapped = false;
    for (let offset = 1; offset <= players.length; offset++) {
      const candidate = (activePlayerIdx + offset) % players.length;
      if (candidate <= activePlayerIdx) wrapped = true;
      if (!players[candidate].eliminated) {
        nextIdx = candidate;
        break;
      }
    }

    if (nextIdx === -1) {
      setPhase('winner');
      return;
    }

    if (wrapped) {
      setRoundNumber((r) => r + 1);
    }
    setActivePlayerIdx(nextIdx);
    prepareWordForPlayer(players[nextIdx]);
    setPhase('handoff');
  };

  useEffect(() => {
    return () => {
      stopListening();
      stopSpeaking();
    };
  }, [stopListening]);

  const handleToggleMic = () => {
    if (!currentWord || phase !== 'turn') return;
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
        const parsed = parseSpokenSpelling(transcript, currentWord.word);
        if (parsed) {
          setSpelled(parsed.slice(0, 32));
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
      setMicError('Voice recognition unavailable — use the keyboard below!');
      return;
    }
    recognizerRef.current = rec;
    try {
      rec.start();
    } catch {
      setMicError('Could not start microphone.');
      setIsListening(false);
    }
  };

  const rankedPlayers = useMemo(() => {
    return [...players].sort(
      (a, b) =>
        Number(a.eliminated) - Number(b.eliminated) ||
        b.hearts - a.hearts ||
        b.correctCount - a.correctCount
    );
  }, [players]);

  const champion = rankedPlayers[0];

  const winnerCertificate = useMemo<CertificatePayload | null>(() => {
    if (phase !== 'winner' || !champion) return null;
    const acc = champion.attempts > 0 ? Math.round((champion.correctCount / champion.attempts) * 100) : 100;
    return {
      title: 'Family Bee Night Champion',
      recipientName: champion.name,
      achievementLine: `Won Family Bee Night across ${roundNumber} ${roundNumber === 1 ? 'Round' : 'Rounds'}!`,
      subtitle: `${TIER_META[champion.tier].label} · ${players.length} Family Players · ${timerEnabled ? 'Scripps 2:00 + 0:30 Clock' : 'Untimed'}`,
      stats: [
        { label: 'Words Spelled', value: `${champion.correctCount}` },
        { label: 'Accuracy', value: `${acc}%` },
        { label: 'Hearts Left', value: `${champion.hearts} / ${maxHearts}` },
      ],
    };
  }, [champion, maxHearts, phase, players.length, roundNumber, timerEnabled]);

  const winnerCertUrl = useMemo(() => {
    if (!winnerCertificate) return '';
    return renderCertificateDataUrl(winnerCertificate);
  }, [winnerCertificate]);

  // ── SETUP SCREEN ──
  if (phase === 'setup') {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Games Hub</span>
        </button>

        <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6 sm:p-8 shadow-[0_8px_24px_rgba(28,43,30,0.04)] space-y-6">
          <div className="flex flex-col sm:flex-row items-center gap-4 pb-5 border-b border-[#DCE5D5] dark:border-[#2D4234]">
            <div className="w-16 h-16 rounded-full bg-[#FEF5DF] dark:bg-[#2E2514] border-2 border-[#E09114] flex items-center justify-center shrink-0">
              <Users className="w-8 h-8 text-[#C27A0A] dark:text-[#F5B82E]" />
            </div>
            <div className="text-center sm:text-left">
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
                Pass-and-Play Family Bee Night
              </h1>
              <p className="text-sm text-[#516354] dark:text-[#A9BBA8] mt-1">
                2 to 4 players share one device with privacy handoff screens and fair per-player Bee Tier handicaps!
              </p>
            </div>
          </div>

          {/* Quick-add child profiles */}
          {childrenList.length > 0 && (
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#516354] dark:text-[#A9BBA8] mb-2">
                Add Family Spellers
              </div>
              <div className="flex flex-wrap gap-2">
                {childrenList.map((child) => {
                  const added = players.some((p) => p.id === child.id);
                  return (
                    <button
                      key={child.id}
                      type="button"
                      disabled={added || players.length >= 4}
                      onClick={() => handleAddPlayer(child.name, child.activeTier, child.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] disabled:opacity-45 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
                      <span>
                        {child.name} ({TIER_META[child.activeTier].label})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Player Roster */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#516354] dark:text-[#A9BBA8]">
              Players ({players.length} / 4)
            </div>
            {players.map((p, idx) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-full bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#E09114] text-xs font-mono font-bold text-[#8A5A0A] dark:text-[#FDE68A] flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span className="font-semibold text-sm text-[#1C2B1E] dark:text-[#F2F7F0] truncate">
                    {p.name}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label={`Difficulty tier for ${p.name}`}
                    value={p.tier}
                    onChange={(e) => {
                      const nextTier = e.target.value as BeeTier;
                      setPlayers((prev) =>
                        prev.map((item) => (item.id === p.id ? { ...item, tier: nextTier } : item))
                      );
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]"
                  >
                    <option value="one_bee">One Bee</option>
                    <option value="two_bee">Two Bee</option>
                    <option value="three_bee">Three Bee</option>
                  </select>
                  {players.length > 2 && (
                    <button
                      type="button"
                      aria-label={`Remove ${p.name}`}
                      onClick={() => setPlayers((prev) => prev.filter((item) => item.id !== p.id))}
                      className="p-2 rounded-lg text-[#A63A24] dark:text-[#FCA5A5] hover:bg-[#FCECE8] dark:hover:bg-[#331B18] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}

            {players.length < 4 && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAddPlayer(newPlayerName, newPlayerTier);
                }}
                className="flex flex-wrap items-center gap-2 pt-1"
              >
                <input
                  type="text"
                  value={newPlayerName}
                  onChange={(e) => setNewPlayerName(e.target.value)}
                  placeholder="Add guest player (e.g. Mom, Dad, Grandma)…"
                  maxLength={28}
                  className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm text-[#1C2B1E] dark:text-[#F2F7F0]"
                />
                <select
                  aria-label="Guest player tier"
                  value={newPlayerTier}
                  onChange={(e) => setNewPlayerTier(e.target.value as BeeTier)}
                  className="px-3 py-2.5 rounded-xl bg-white dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]"
                >
                  <option value="one_bee">One Bee</option>
                  <option value="two_bee">Two Bee</option>
                  <option value="three_bee">Three Bee</option>
                </select>
                <button
                  type="submit"
                  disabled={!newPlayerName.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold disabled:opacity-45 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add</span>
                </button>
              </form>
            )}
          </div>

          {/* Match Rules */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#DCE5D5] dark:border-[#2D4234]">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#516354] dark:text-[#A9BBA8] mb-2">
                Elimination Rule
              </div>
              <div className="grid grid-cols-2 gap-2">
                {([3, 1] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setMaxHearts(h)}
                    className={`p-3 rounded-xl border text-left cursor-pointer ${
                      maxHearts === h
                        ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-[#2A7D4F] text-[#1C2B1E] dark:text-[#F2F7F0]'
                        : 'bg-[#FBFDF7] dark:bg-[#131E16] border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8]'
                    }`}
                  >
                    <div className="font-semibold text-sm">{h === 3 ? '3 Hearts' : '1 Strike'}</div>
                    <div className="text-[11px] opacity-80">{h === 3 ? 'Family fun' : 'Sudden death'}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#516354] dark:text-[#A9BBA8] mb-2">
                Scripps Stage Clock
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { val: true, label: '2:00 + 0:30', sub: 'Official clock' },
                  { val: false, label: 'Untimed', sub: 'Casual night' },
                ].map((opt) => (
                  <button
                    key={String(opt.val)}
                    type="button"
                    onClick={() => setTimerEnabled(opt.val)}
                    className={`p-3 rounded-xl border text-left cursor-pointer ${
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

          <div className="flex justify-end">
            <button
              type="button"
              disabled={players.length < 2}
              onClick={handleStartGame}
              className="inline-flex items-center gap-2 px-6 py-3.5 min-h-[50px] rounded-xl bg-[#E09114] text-white font-display font-bold text-base hover:bg-[#C27A0A] disabled:opacity-45 cursor-pointer"
            >
              <Users className="w-5 h-5" />
              <span>Start Family Bee Night</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── WINNER CEREMONY ──
  if (phase === 'winner' && champion) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <CelebrationPetals active={true} />
        <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6 sm:p-8 text-center">
          <div className="w-16 h-16 mx-auto mb-3 rounded-full bg-[#FEF5DF] dark:bg-[#2E2514] border-2 border-[#E09114] flex items-center justify-center">
            <Award className="w-8 h-8 text-[#C27A0A] dark:text-[#F5B82E]" />
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
            {champion.name} Wins Family Bee Night!
          </h2>
          <p className="text-sm text-[#516354] dark:text-[#A9BBA8] mt-1 mb-6">
            {champion.correctCount} words spelled right across {roundNumber} {roundNumber === 1 ? 'round' : 'rounds'}
          </p>

          {winnerCertUrl && winnerCertificate && (
            <div className="mb-6">
              <div className="rounded-2xl overflow-hidden border border-[#DCE5D5] dark:border-[#2D4234] shadow-sm bg-[#FBFDF7]">
                <img src={winnerCertUrl} alt="Family Bee Night Winner Certificate" className="w-full h-auto block" />
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 mt-4">
                <button
                  type="button"
                  onClick={() => downloadCertificatePng(winnerCertificate)}
                  className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-[#2A7D4F] text-white font-semibold text-sm hover:bg-[#226640] cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Winner Certificate</span>
                </button>
                <button
                  type="button"
                  onClick={() => printCertificate(winnerCertificate)}
                  className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#E09114] text-[#8A5A0A] dark:text-[#FDE68A] font-semibold text-sm cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Certificate</span>
                </button>
              </div>
            </div>
          )}

          {/* Final Standings */}
          <div className="text-left mb-6 border border-[#DCE5D5] dark:border-[#2D4234] rounded-xl overflow-hidden divide-y divide-[#E7EFE0] dark:divide-[#26382C]">
            {rankedPlayers.map((p, idx) => (
              <div
                key={p.id}
                className="px-4 py-3 flex items-center justify-between gap-3 bg-[#FBFDF7] dark:bg-[#131E16] text-sm"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-bold text-[#C27A0A] dark:text-[#F5B82E] w-6">
                    #{idx + 1}
                  </span>
                  <span className="font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">{p.name}</span>
                  <span className="text-xs text-[#516354] dark:text-[#A9BBA8]">· {TIER_META[p.tier].label}</span>
                </div>
                <div className="font-mono text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums">
                  {p.correctCount} / {p.attempts} right
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="px-5 py-3 min-h-[44px] rounded-xl bg-[#E09114] text-white font-semibold text-sm hover:bg-[#C27A0A] cursor-pointer"
            >
              Play Rematch
            </button>
            <button
              type="button"
              onClick={onBack}
              className="px-5 py-3 min-h-[44px] rounded-xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] font-semibold text-sm cursor-pointer"
            >
              Back to Games Hub
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── SCOREBOARD STRIP (shared by handoff / turn / result) ──
  const scoreboard = (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-5">
      {players.map((p, idx) => {
        const isActive = idx === activePlayerIdx;
        return (
          <div
            key={p.id}
            className={`p-3 rounded-xl border transition-colors ${
              p.eliminated
                ? 'bg-[#F2F6EC]/60 dark:bg-[#131E16]/60 border-[#DCE5D5] dark:border-[#2D4234] opacity-55'
                : isActive
                ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#E09114]'
                : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234]'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="font-display font-bold text-sm text-[#1C2B1E] dark:text-[#F2F7F0] truncate">
                {p.name}
              </span>
              <span className="font-mono text-xs font-bold text-[#2A7D4F] dark:text-[#4ADE80] tabular-nums">
                {p.correctCount}✓
              </span>
            </div>
            <div className="flex items-center justify-between mt-1.5">
              <span className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">{TIER_META[p.tier].label}</span>
              <span className="inline-flex items-center gap-0.5">
                {Array.from({ length: maxHearts }).map((_, hi) => (
                  <Heart
                    key={hi}
                    className={`w-3 h-3 ${
                      hi < p.hearts ? 'text-[#D95B43]' : 'text-[#DCE5D5] dark:text-[#2D4234]'
                    }`}
                    fill={hi < p.hearts ? 'currentColor' : 'none'}
                  />
                ))}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );

  // ── PRIVACY HANDOFF SCREEN ──
  if (phase === 'handoff' && activePlayer) {
    return (
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#516354] dark:text-[#A9BBA8] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>End Match</span>
          </button>
          <span className="font-mono text-xs font-bold text-[#516354] dark:text-[#A9BBA8]">
            Round {roundNumber}
          </span>
        </div>

        {scoreboard}

        <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-8 sm:p-12 text-center shadow-[0_8px_24px_rgba(28,43,30,0.04)]">
          <div className="w-20 h-20 mx-auto mb-4 rounded-full overflow-hidden border-2 border-[#E09114] bg-[#FEF5DF] dark:bg-[#2E2514]">
            <StorybookImage src={ASSETS.mascotZinnia} alt="Zinnia Bee pronouncer" className="w-full h-full object-cover" />
          </div>
          <div className="text-xs font-bold uppercase tracking-wider text-[#2A7D4F] dark:text-[#4ADE80] mb-1">
            Round {roundNumber} · {TIER_META[activePlayer.tier].label}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0] mb-2">
            Pass the Device to {activePlayer.name}
          </h2>
          <p className="text-sm text-[#516354] dark:text-[#A9BBA8] max-w-md mx-auto mb-7">
            The next word is hidden and preloaded. Tap when {activePlayer.name} is at the microphone!
          </p>
          <button
            type="button"
            onClick={handleReadyForTurn}
            className="px-8 py-4 min-h-[52px] rounded-2xl bg-[#2A7D4F] text-white font-display font-bold text-lg hover:bg-[#226640] transition-colors cursor-pointer"
          >
            I’m Ready — Play My Word!
          </button>
        </div>
      </div>
    );
  }

  // ── TURN & TURN RESULT ──
  if (!activePlayer || !currentWord) return null;

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={() => {
            stopListening();
            stopSpeaking();
            setPhase('setup');
          }}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#516354] dark:text-[#A9BBA8] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>End Match</span>
        </button>
        <span className="font-mono text-xs font-bold text-[#516354] dark:text-[#A9BBA8]">
          Round {roundNumber} · {activePlayer.name}’s Turn
        </span>
      </div>

      {scoreboard}

      <div className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6 sm:p-8 shadow-[0_8px_24px_rgba(28,43,30,0.04)]">
        <WordCardBackdrop
          word={phase === 'turn_result' && lastOutcome ? lastOutcome.word.word : undefined}
          tier={currentWord.tier}
          size="lg"
          align="bottom-right"
        />
        <div className="relative z-10">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-[#E7EFE0] dark:border-[#26382C]">
          <div>
            <h2 className="font-display text-xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
              {activePlayer.name} at the Stage
            </h2>
            <p className="text-xs text-[#516354] dark:text-[#A9BBA8]">
              {TIER_META[activePlayer.tier].label} · 1 official try
            </p>
          </div>
          {timerEnabled && phase === 'turn' && (
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border font-mono text-xs sm:text-sm font-bold tabular-nums ${
                scrippsClock.phase === 'finish' || scrippsClock.phase === 'expired'
                  ? 'bg-[#FCECE8] dark:bg-[#331B18] border-[#D95B43] text-[#A63A24] dark:text-[#FCA5A5]'
                  : 'bg-[#F2F6EC] dark:bg-[#203025] border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0]'
              }`}
            >
              <Timer className="w-4 h-4" />
              <span>
                {scrippsClock.phase === 'finish'
                  ? `Finish ${scrippsClock.displayFormatted} · Spell Now`
                  : `Regular ${scrippsClock.displayFormatted} (+0:30)`}
              </span>
            </div>
          )}
        </div>

        <WordCluePanel
          key={currentWord.id}
          entry={currentWord}
          quizMode={true}
          defaultOpenClue="none"
          hideLetterCount={true}
          cluesLocked={phase === 'turn' && timerEnabled && scrippsClock.cluesLocked}
          cluesLockedReason="Finish Time (0:30): Pronouncer clues are locked — spell now!"
        />

        {phase === 'turn' ? (
          <form
            {...NO_SUGGEST_FORM_PROPS}
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmitTurn(false);
            }}
            className="mt-6 space-y-4"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  aria-pressed={showLetterPad}
                  onClick={() => {
                    asmrAudio.playWoodTap(2);
                    const nextOpen = !showLetterPad;
                    setShowLetterPad(nextOpen);
                    if (!nextOpen) {
                      window.requestAnimationFrame(() => inputRef.current?.focus());
                    }
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                    showLetterPad
                      ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#E09114] text-[#8A5A0A] dark:text-[#FDE68A]'
                      : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0]'
                  }`}
                >
                  <Keyboard className="w-3.5 h-3.5" />
                  <span>{showLetterPad ? 'Hide Pad' : 'Spelling Pad'}</span>
                </button>
              </div>
              <input
                ref={inputRef}
                {...getNoSuggestInputProps({
                  suppressVirtualKeyboard: showLetterPad,
                  enterKeyHint: 'done',
                  fieldKey: `family-${currentWord.id}-r${roundNumber}-p${activePlayerIdx}`,
                })}
                value={spelled}
                onChange={(e) => setSpelled(e.target.value.toLowerCase().replace(/[^a-z]/g, '').slice(0, 32))}
                placeholder={
                  showLetterPad
                    ? 'Tap letters below or tap Spell Aloud…'
                    : 'Type your spelling or tap Spell Aloud…'
                }
                className="w-full px-4 py-4 min-h-[54px] rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border-2 border-[#C7D4BF] dark:border-[#3A5442] focus:border-[#E09114] focus:outline-none font-display text-xl font-bold tracking-[0.2em] uppercase text-center text-[#1C2B1E] dark:text-[#F2F7F0]"
              />
              {showLetterPad && (
                <SpellingKeyboard
                  compact
                  onLetter={(ch) => {
                    if (spelled.length < 32) {
                      asmrAudio.playWoodTap(spelled.length);
                      setSpelled((s) => s + ch);
                    }
                  }}
                  onBackspace={() => {
                    if (!spelled.length) return;
                    asmrAudio.playWoodTap(1);
                    setSpelled((s) => s.slice(0, -1));
                  }}
                  onUseDeviceKeyboard={() => {
                    asmrAudio.playWoodTap(2);
                    setShowLetterPad(false);
                    window.requestAnimationFrame(() => inputRef.current?.focus());
                  }}
                />
              )}
            </div>

            {rawTranscript && (
              <p className="text-center text-xs text-[#516354] dark:text-[#A9BBA8]">Heard: “{rawTranscript}”</p>
            )}
            {micError && (
              <p className="text-center text-xs text-[#8A5A0A] dark:text-[#FDE68A]">{micError}</p>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3">
              {micSupported && (
                <button
                  type="button"
                  onClick={handleToggleMic}
                  className={`inline-flex items-center gap-2 px-5 py-3 min-h-[48px] rounded-xl font-display font-bold text-sm cursor-pointer ${
                    isListening ? 'bg-[#D95B43] text-white' : 'bg-[#2A7D4F] text-white hover:bg-[#226640]'
                  }`}
                >
                  {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  <span>{isListening ? 'Stop Mic' : 'Spell Aloud'}</span>
                </button>
              )}
              <button
                type="submit"
                disabled={!spelled.trim()}
                className="inline-flex items-center gap-2 px-6 py-3 min-h-[48px] rounded-xl bg-[#E09114] text-white font-display font-bold text-sm hover:bg-[#C27A0A] disabled:opacity-45 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Lock In Spelling</span>
              </button>
            </div>
          </form>
        ) : (
          lastOutcome && (
            <div className="mt-6 space-y-4">
              <div
                className={`p-4 rounded-xl border text-center ${
                  lastOutcome.correct
                    ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-[#A7D7B8] dark:border-[#2E6246] text-[#1C2B1E] dark:text-[#F2F7F0]'
                    : 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#EFE0B8] dark:border-[#5A461C] text-[#5C3D05] dark:text-[#FDE68A]'
                }`}
                role="status"
              >
                <div className="font-display font-bold text-base">
                  {lastOutcome.correct
                    ? `Bravo, ${activePlayer.name}! "${lastOutcome.word.word}" is correct!`
                    : lastOutcome.timedOut
                    ? `Time's up! Official spelling: ${spellingKey(lastOutcome.word.word).toUpperCase().split('').join(' - ')}`
                    : `Official spelling: ${spellingKey(lastOutcome.word.word).toUpperCase().split('').join(' - ')}`}
                </div>
              </div>

              {!lastOutcome.correct && (
                <SpellingDiffStrip
                  attempt={lastOutcome.attempt}
                  targetWord={lastOutcome.word.word}
                  revealCorrect={true}
                />
              )}

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={handleNextPlayer}
                  className="px-7 py-3.5 min-h-[48px] rounded-xl bg-[#2A7D4F] text-white font-display font-bold text-base hover:bg-[#226640] cursor-pointer"
                >
                  {players.filter((p) => !p.eliminated).length <= 1
                    ? 'Crown Family Bee Champion'
                    : 'Next Speller’s Turn'}
                </button>
              </div>
            </div>
          )
        )}
        </div>
      </div>
    </div>
  );
};
