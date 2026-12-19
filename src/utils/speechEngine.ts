// Browser SpeechSynthesis pronouncer + studio human dictionary audio + Web Speech API voice-to-letter spelling parser
import { getCachedAudioUrl, lookupWordAudioUrl } from './liveDictionary';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: {
        transcript: string;
        confidence: number;
      };
    };
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

const SPOKEN_LETTER_MAP: Record<string, string> = {
  a: 'a', ay: 'a', eh: 'a', hey: 'a', alpha: 'a',
  b: 'b', be: 'b', bee: 'b', bea: 'b', bravo: 'b',
  c: 'c', see: 'c', sea: 'c', si: 'c', cee: 'c', charlie: 'c',
  d: 'd', de: 'd', dee: 'd', delta: 'd',
  e: 'e', ee: 'e', echo: 'e',
  f: 'f', ef: 'f', eff: 'f', foxtrot: 'f',
  g: 'g', gee: 'g', ji: 'g', golf: 'g',
  h: 'h', aitch: 'h', haitch: 'h', age: 'h', hotel: 'h',
  i: 'i', eye: 'i', aye: 'i', india: 'i',
  j: 'j', jay: 'j', jae: 'j', juliet: 'j',
  k: 'k', kay: 'k', okay: 'k', ok: 'k', kilo: 'k',
  l: 'l', el: 'l', ell: 'l', elle: 'l', lima: 'l',
  m: 'm', em: 'm', mike: 'm',
  n: 'n', en: 'n', in: 'n', november: 'n',
  o: 'o', oh: 'o', owe: 'o', oscar: 'o',
  p: 'p', pe: 'p', pee: 'p', pea: 'p', papa: 'p',
  q: 'q', cue: 'q', queue: 'q', kew: 'q', quebec: 'q',
  r: 'r', ar: 'r', are: 'r', our: 'r', romeo: 'r',
  s: 's', es: 's', ess: 's', sierra: 's',
  t: 't', te: 't', tee: 't', tea: 't', tango: 't',
  u: 'u', you: 'u', ewe: 'u', yew: 'u', uniform: 'u',
  v: 'v', ve: 'v', vee: 'v', victor: 'v',
  w: 'w', doubleu: 'w', doubleyou: 'w', whiskey: 'w',
  x: 'x', ex: 'x', eggs: 'x', xray: 'x',
  y: 'y', why: 'y', wye: 'y', yankee: 'y',
  z: 'z', ze: 'z', zee: 'z', zed: 'z', zulu: 'z',
};

/**
 * Parses a spoken spelling transcript (e.g., "b e e", "double l", "c-a-t", or "bee")
 * into clean lowercase letters. Handles both letter-by-letter spelling and when Chrome
 * collapses spaced letters into a word.
 */
export function parseSpokenSpelling(transcript: string, targetWord?: string): string {
  const cleaned = transcript
    .toLowerCase()
    .replace(/[^a-z\s-]/g, ' ')
    .replace(/-/g, ' ')
    .trim();

  if (!cleaned) return '';

  // Remove polite filler words children often say at the start/end
  const rawTokens = cleaned.split(/\s+/).filter(Boolean);
  const tokens = rawTokens.filter(
    (t) => !['um', 'uh', 'umm', 'hmm', 'letter', 'is', 'the', 'word', 'spelled', 'spell'].includes(t)
  );

  // If the child said the entire word at the beginning AND then spelled it (classic Bee habit: "clover, c l o v e r")
  const target = targetWord?.toLowerCase() ?? '';
  let working = [...tokens];
  if (target && working.length > 2 && working[0] === target) {
    working = working.slice(1);
  }
  if (target && working.length > 2 && working[working.length - 1] === target) {
    working = working.slice(0, -1);
  }

  if (target && isWholeWordWithoutSpelling(working, target)) {
    return '';
  }

  let result = '';
  for (let i = 0; i < working.length; i++) {
    const token = working[i];

    // Handle "double u" -> w, or "double <letter>" -> <letter><letter>
    if (token === 'double' && i + 1 < working.length) {
      const next = working[i + 1];
      if (next === 'u' || next === 'you' || next === 'ewe') {
        result += 'w';
        i++;
        continue;
      }
      const mappedNext = SPOKEN_LETTER_MAP[next];
      if (mappedNext) {
        result += mappedNext + mappedNext;
        i++;
        continue;
      }
    }

    // Direct single-letter or phonetic homophone match
    if (SPOKEN_LETTER_MAP[token]) {
      result += SPOKEN_LETTER_MAP[token];
      continue;
    }

    // Sometimes Web Speech merges spelled letters like "clov" or "bee"
    if (/^[a-z]+$/.test(token)) {
      result += token;
    }
  }

  return result;
}

/**
 * Decides whether the child just SAID the word instead of spelling it.
 *
 * Bug this guards (verified): transcript "clover" for target "clover" currently parses to
 * "clover" and is graded CORRECT — the kid never spelled a single letter.
 *
 * Tension: Chrome's recognizer sometimes collapses quickly-spoken letters into one
 * token (e.g. "c a t" -> "cat"), so a blunt rule can punish a kid who DID spell it.
 *
 * @param tokens  filler-stripped, lowercase tokens (leading/trailing repeat of the
 *                word already removed when followed by spelled letters)
 * @param target  the lowercase target word
 * @returns true  -> treat as "not spelled" (parser returns '', game asks to spell it)
 */
export function isWholeWordWithoutSpelling(tokens: string[], target: string): boolean {
  // TODO(V): your call — see the trade-off above. Returning false keeps today's behavior.
  void tokens;
  void target;
  return false;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function createSpeechRecognizer(callbacks: {
  onStart?: () => void;
  onResult: (rawTranscript: string, isFinal: boolean) => void;
  onError: (code: string, friendlyMessage: string) => void;
  onEnd?: () => void;
}): SpeechRecognitionLike | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;

  const rec = new Ctor();
  rec.continuous = true;
  rec.interimResults = true;
  rec.lang = 'en-US';
  rec.maxAlternatives = 3;

  rec.onstart = () => {
    callbacks.onStart?.();
  };

  rec.onresult = (event: SpeechRecognitionEventLike) => {
    let fullTranscript = '';
    let hasFinal = false;
    for (let i = 0; i < event.results.length; i++) {
      const res = event.results[i];
      if (res[0]?.transcript) {
        fullTranscript += ' ' + res[0].transcript;
      }
      if (res.isFinal) {
        hasFinal = true;
      }
    }
    callbacks.onResult(fullTranscript.trim(), hasFinal);
  };

  rec.onerror = (event: { error: string }) => {
    const map: Record<string, string> = {
      'not-allowed': 'Microphone permission is turned off. You can allow it in your browser or use the letter pad below.',
      'no-speech': 'I didn’t hear any letters yet. Tap the microphone and speak clearly, or use the letter pad!',
      'audio-capture': 'No microphone was found on this device. Use the colorful letter pad below to spell!',
      network: 'Voice recognition had a quick hiccup. Try again or spell with the letter pad below.',
      aborted: '',
    };
    const msg = map[event.error] ?? 'Voice helper paused. You can try again or tap letters below.';
    callbacks.onError(event.error, msg);
  };

  rec.onend = () => {
    callbacks.onEnd?.();
  };

  return rec;
}

export type SpeechAccent = 'us' | 'uk' | 'auto';
export type SpeechSpeed = 'slow' | 'normal' | 'brisk';

export interface SpeechPreferences {
  accent: SpeechAccent;
  speed: SpeechSpeed;
  /** Specific SpeechSynthesisVoice.name, or '' for automatic warm English voice */
  voiceName: string;
  /** Play real human dictionary MP3 recordings when available (falls back to device voice) */
  preferHumanAudio: boolean;
}

const SPEECH_PREFS_KEY = 'meadowbee_speech_prefs_v1';

const DEFAULT_SPEECH_PREFS: SpeechPreferences = {
  accent: 'us',
  speed: 'normal',
  voiceName: '',
  preferHumanAudio: true,
};

let currentSpeechPrefs: SpeechPreferences | null = null;
const prefListeners = new Set<() => void>();

export function getSpeechPreferences(): SpeechPreferences {
  if (currentSpeechPrefs) return currentSpeechPrefs;
  if (typeof window === 'undefined' || !window.localStorage) {
    return DEFAULT_SPEECH_PREFS;
  }
  try {
    const raw = window.localStorage.getItem(SPEECH_PREFS_KEY);
    if (!raw) {
      currentSpeechPrefs = { ...DEFAULT_SPEECH_PREFS };
      return currentSpeechPrefs;
    }
    const parsed = JSON.parse(raw) as Partial<SpeechPreferences>;
    currentSpeechPrefs = {
      accent: parsed.accent === 'uk' || parsed.accent === 'auto' ? parsed.accent : 'us',
      speed: parsed.speed === 'slow' || parsed.speed === 'brisk' ? parsed.speed : 'normal',
      voiceName: typeof parsed.voiceName === 'string' ? parsed.voiceName : '',
      preferHumanAudio: parsed.preferHumanAudio !== false,
    };
    return currentSpeechPrefs;
  } catch {
    currentSpeechPrefs = { ...DEFAULT_SPEECH_PREFS };
    return currentSpeechPrefs;
  }
}

export function setSpeechPreferences(patch: Partial<SpeechPreferences>): SpeechPreferences {
  const prev = getSpeechPreferences();
  const next: SpeechPreferences = { ...prev, ...patch };
  currentSpeechPrefs = next;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(SPEECH_PREFS_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  prefListeners.forEach((fn) => fn());
  return next;
}

export function subscribeSpeechPreferences(listener: () => void): () => void {
  prefListeners.add(listener);
  return () => {
    prefListeners.delete(listener);
  };
}

export function getAvailableEnglishVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith('en'));
}

/** Ranks English TTS voices favoring crisp Neural / Natural / Enhanced voices over legacy robotic ones. */
export function rankEnglishVoice(voice: SpeechSynthesisVoice, accent: SpeechAccent): number {
  const name = voice.name.toLowerCase();
  const lang = voice.lang.toLowerCase();
  let score = 0;

  if (accent === 'uk') {
    if (lang.startsWith('en-gb')) score += 40;
    else if (lang.startsWith('en-au')) score += 20;
    else if (lang.startsWith('en')) score += 10;
  } else if (accent === 'us') {
    if (lang.startsWith('en-us')) score += 40;
    else if (lang.startsWith('en-ca')) score += 22;
    else if (lang.startsWith('en')) score += 10;
  } else if (lang.startsWith('en')) {
    score += 25;
  }

  // Modern Neural / Natural / Enhanced voices sound dramatically clearer
  if (/\b(?:natural|neural|online|enhanced|premium|siri)\b/.test(name)) score += 35;
  if (
    accent === 'uk'
      ? /(?:libby|sonia|ryan|serena|daniel|martha|kate|google uk english)/.test(name)
      : /(?:aria|ava|jenny|andrew|samantha|allison|google us english|karen|moira|tessa)/.test(name)
  ) {
    score += 22;
  }

  // Penalize low-clarity legacy / novelty voices
  if (/(?:espeak|compact|albert|bad news|bells|boing|bubbles|cellos|good news|jester|organ|trinoids|whisper|zarvox)/.test(name)) {
    score -= 60;
  }

  return score;
}

function pickEnglishVoice(prefs: SpeechPreferences): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  if (prefs.voiceName) {
    const exact = voices.find((v) => v.name === prefs.voiceName);
    if (exact) return exact;
  }

  const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  if (!english.length) return null;

  const sorted = [...english].sort((a, b) => rankEnglishVoice(b, prefs.accent) - rankEnglishVoice(a, prefs.accent));
  return sorted[0] ?? null;
}

function rateForSpeed(speed: SpeechSpeed, slowOverride?: boolean): number {
  if (slowOverride) return 0.7;
  if (speed === 'slow') return 0.78;
  if (speed === 'brisk') return 1.02;
  return 0.88;
}

function audioPlaybackRateForSpeed(speed: SpeechSpeed, slowOverride?: boolean): number {
  if (slowOverride) return 0.78;
  if (speed === 'slow') return 0.84;
  if (speed === 'brisk') return 1.08;
  return 1.0;
}

export type AudioPlaybackSource = 'mw' | 'human' | 'tts';

let activeAudio: HTMLAudioElement | null = null;
let speakSeq = 0;
let pendingTtsTimer: number | null = null;
let lastAudioSource: AudioPlaybackSource = 'human';

export function getLastAudioSource(): AudioPlaybackSource {
  return lastAudioSource;
}

function clearPendingTtsTimer(): void {
  if (pendingTtsTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(pendingTtsTimer);
    pendingTtsTimer = null;
  }
}

function stopActiveAudio(): void {
  if (activeAudio) {
    try {
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // Ignore teardown errors
    }
    activeAudio = null;
  }
}

export function speakText(
  text: string,
  options: { slow?: boolean; onStart?: () => void; onEnd?: () => void } = {}
): void {
  stopActiveAudio();
  clearPendingTtsTimer();
  const seq = ++speakSeq;

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options.onEnd?.();
    return;
  }

  try {
    const prefs = getSpeechPreferences();
    const synth = window.speechSynthesis;
    const wasBusy = synth.speaking || synth.pending;
    if (wasBusy) {
      synth.cancel();
    }

    const launch = () => {
      if (seq !== speakSeq) return;
      try {
        const utterance = new SpeechSynthesisUtterance(text);
        const voice = pickEnglishVoice(prefs);
        if (voice) utterance.voice = voice;
        utterance.lang = voice?.lang || (prefs.accent === 'uk' ? 'en-GB' : 'en-US');
        utterance.rate = rateForSpeed(prefs.speed, options.slow);
        utterance.pitch = 1.0;
        utterance.volume = 1;

        utterance.onstart = () => options.onStart?.();
        utterance.onend = () => options.onEnd?.();
        utterance.onerror = () => options.onEnd?.();

        synth.speak(utterance);
      } catch {
        options.onEnd?.();
      }
    };

    // A short post-cancel settle gap (~70ms) eliminates opening-consonant clipping on Chrome/Safari/iOS.
    if (wasBusy) {
      pendingTtsTimer = window.setTimeout(() => {
        pendingTtsTimer = null;
        launch();
      }, 70);
    } else {
      launch();
    }
  } catch {
    options.onEnd?.();
  }
}

/**
 * Pronounces a single spelling word with a studio human audio waterfall:
 * 1. Direct verified studio MP3 URL (`options.audioUrl`, e.g. Merriam-Webster CDN)
 * 2. Cached or fetched human audio (dictionaryapi.dev → Wikimedia Commons fallback, 1,500ms ceiling)
 * 3. Crisp pitch-preserved 0.78× studio human playback even in Slow & Clear mode
 * 4. High-clarity Neural/Enhanced browser voice fallback if offline or unavailable
 */
export function speakWord(
  word: string,
  options: {
    slow?: boolean;
    audioUrl?: string;
    onStart?: () => void;
    onEnd?: () => void;
    onSource?: (kind: AudioPlaybackSource) => void;
  } = {}
): void {
  const clean = word.trim();
  if (!clean) {
    options.onEnd?.();
    return;
  }

  const prefs = getSpeechPreferences();
  if (!prefs.preferHumanAudio || typeof window === 'undefined' || typeof Audio === 'undefined' || /\s/.test(clean)) {
    lastAudioSource = 'tts';
    options.onSource?.('tts');
    speakText(clean, options);
    return;
  }

  stopSpeaking();
  const seq = ++speakSeq;

  const fallbackToTts = () => {
    if (seq !== speakSeq) return;
    lastAudioSource = 'tts';
    options.onSource?.('tts');
    speakText(clean, options);
  };

  const playUrlOrFallback = (url: string | null, sourceKind: 'mw' | 'human', onFail?: () => void) => {
    if (seq !== speakSeq) return;
    if (!url) {
      if (onFail) onFail();
      else fallbackToTts();
      return;
    }

    try {
      const audio = new Audio(url);
      audio.preload = 'auto';
      const rate = audioPlaybackRateForSpeed(prefs.speed, options.slow);
      // Preserve natural voice pitch when slowing down human recordings for Slow & Clear mode
      const pitchAudio = audio as HTMLAudioElement & {
        preservesPitch?: boolean;
        mozPreservesPitch?: boolean;
        webkitPreservesPitch?: boolean;
      };
      if ('preservesPitch' in pitchAudio) pitchAudio.preservesPitch = true;
      if ('mozPreservesPitch' in pitchAudio) pitchAudio.mozPreservesPitch = true;
      if ('webkitPreservesPitch' in pitchAudio) pitchAudio.webkitPreservesPitch = true;
      audio.playbackRate = rate;

      activeAudio = audio;
      let settled = false;

      const handleFail = () => {
        if (settled || seq !== speakSeq) return;
        settled = true;
        stopActiveAudio();
        if (onFail) onFail();
        else fallbackToTts();
      };

      audio.onended = () => {
        if (settled) return;
        settled = true;
        activeAudio = null;
        options.onEnd?.();
      };
      audio.onerror = handleFail;

      lastAudioSource = sourceKind;
      options.onSource?.(sourceKind);
      options.onStart?.();
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(handleFail);
      }
    } catch {
      if (onFail) onFail();
      else fallbackToTts();
    }
  };

  const tryExternalHumanAudio = () => {
    if (seq !== speakSeq) return;
    const cached = getCachedAudioUrl(clean, prefs.accent);
    if (cached) {
      playUrlOrFallback(cached, 'human');
      return;
    }
    // Generous 1,500ms ceiling so first-listen studio MP3 resolves cleanly on normal connections
    const timeout = new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1500));
    void Promise.race([lookupWordAudioUrl(clean, prefs.accent), timeout]).then((url) =>
      playUrlOrFallback(url, 'human')
    );
  };

  // Tier 1: Direct official studio audio URL (e.g. Merriam-Webster CDN)
  const directUrl = options.audioUrl?.trim();
  if (directUrl && /^https?:\/\//i.test(directUrl)) {
    playUrlOrFallback(directUrl, 'mw', tryExternalHumanAudio);
    return;
  }

  // Tier 2: DictionaryAPI / Wikimedia Commons studio audio -> Tier 3: Neural TTS
  tryExternalHumanAudio();
}

export function stopSpeaking(): void {
  speakSeq += 1;
  clearPendingTtsTimer();
  stopActiveAudio();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

/** Masks the target word inside an example sentence so kids don't see the spelling during tests */
export function maskWordInSentence(sentence: string, word: string): string {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`\\b${escaped}(?:s|es|ed|ing|d)?\\b`, 'gi');
  return sentence.replace(regex, '______');
}
