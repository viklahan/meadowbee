import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarCheck,
  Gamepad2,
  Gift,
  Lock,
  Map,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { NavTab, PracticeMode, StageDefinition, WordEntry } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FamilyProvider, useFamily } from './context/FamilyContext';
import { buildDailyWordList, TOTAL_WORD_COUNT } from './data/wordBank';
import { getStageWords, MEADOW_STAGES } from './data/stagesAndGifts';
import { asmrAudio } from './utils/asmrAudio';
import { DailyMeadowView } from './components/DailyMeadowView';
import { MeadowMapView } from './components/MeadowMapView';
import { MiniGamesHubView } from './components/MiniGamesHubView';
import { FlashcardsGame } from './components/FlashcardsGame';
import { LetterScrambleGame } from './components/LetterScrambleGame';
import { VoiceSpellingBee } from './components/VoiceSpellingBee';
import { BadgesView } from './components/BadgesView';
import { WordBankView } from './components/WordBankView';
import { ParentGateModal } from './components/ParentGateModal';
import { ParentHubView } from './components/ParentHubView';
import { BadgeMedallion, CelebrationPetals } from './components/MeadowArtwork';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { Tooltip } from './components/Tooltip';

const MeadowBeeShell: React.FC = () => {
  const {
    activeChild,
    progressMap,
    settings,
    toggleSound,
    recentBadgeUnlock,
    dismissBadgeUnlock,
  } = useFamily();

  const [activeTab, setActiveTab] = useState<NavTab>('daily');
  const [activeGameMode, setActiveGameMode] = useState<PracticeMode | null>(null);
  const [activeGameWords, setActiveGameWords] = useState<WordEntry[]>([]);
  const [activeStage, setActiveStage] = useState<StageDefinition | null>(null);
  const [gameRunKey, setGameRunKey] = useState(0);
  const [showParentGate, setShowParentGate] = useState(false);
  const [parentUnlocked, setParentUnlocked] = useState(false);

  const defaultDailyWords = useMemo(
    () => buildDailyWordList(activeChild, progressMap),
    [activeChild, progressMap]
  );

  const handleNavigate = (tab: NavTab) => {
    asmrAudio.playWoodTap(2);
    setActiveGameMode(null);
    setActiveStage(null);
    // Leaving the Parent Hub re-locks it, so a child can't wander back in unlocked.
    if (tab !== 'parent') setParentUnlocked(false);
    if (tab === 'parent') {
      if (parentUnlocked) {
        setActiveTab('parent');
      } else {
        setShowParentGate(true);
      }
      return;
    }
    setActiveTab(tab);
  };

  const handleStartGame = (mode: PracticeMode, customWords?: WordEntry[]) => {
    setActiveStage(null);
    setActiveGameWords(customWords && customWords.length > 0 ? customWords : defaultDailyWords);
    setActiveGameMode(mode);
    setGameRunKey((k) => k + 1);
    setActiveTab('games');
  };

  const handleStartStage = (stage: StageDefinition, mode: PracticeMode, words: WordEntry[]) => {
    setActiveStage(stage);
    setActiveGameWords(words);
    setActiveGameMode(mode);
    setGameRunKey((k) => k + 1);
    setActiveTab('map');
  };

  const handleNextStage = () => {
    if (!activeStage) return;
    const nextStage = MEADOW_STAGES.find((s) => s.number === activeStage.number + 1);
    if (!nextStage) {
      setActiveGameMode(null);
      setActiveStage(null);
      setActiveTab('map');
      return;
    }
    asmrAudio.playHoneyPlop();
    const nextWords = getStageWords(nextStage);
    const nextMode: PracticeMode = nextStage.isBoss ? 'voice_bee' : activeGameMode || 'scramble';
    setActiveStage(nextStage);
    setActiveGameWords(nextWords);
    setActiveGameMode(nextMode);
    setGameRunKey((k) => k + 1);
  };

  const handleExitGame = () => {
    const returnTab: NavTab = activeStage ? 'map' : 'daily';
    setActiveGameMode(null);
    setActiveStage(null);
    setActiveTab(returnTab);
  };

  const handleSwitchActiveGame = (mode: PracticeMode) => {
    setActiveGameMode(mode);
    setGameRunKey((k) => k + 1);
    if (!activeGameWords.length) {
      setActiveGameWords(defaultDailyWords);
    }
  };

  const hasNextStage = Boolean(
    activeStage && MEADOW_STAGES.some((s) => s.number === activeStage.number + 1)
  );

  const navItems: Array<{
    id: Exclude<NavTab, 'parent'>;
    label: string;
    mobileLabel: string;
    icon: React.ReactNode;
  }> = [
    { id: 'daily', label: 'Daily List', mobileLabel: 'Daily', icon: <CalendarCheck className="w-5 h-5" /> },
    { id: 'map', label: 'Meadow Map', mobileLabel: 'Map', icon: <Map className="w-5 h-5" /> },
    { id: 'games', label: 'Mini-Games', mobileLabel: 'Play', icon: <Gamepad2 className="w-5 h-5" /> },
    { id: 'badges', label: 'Rewards', mobileLabel: 'Rewards', icon: <Gift className="w-5 h-5" /> },
    { id: 'wordbank', label: 'Word Bank', mobileLabel: 'Words', icon: <BookOpen className="w-5 h-5" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FBFDF7] text-[#1C2B1E]">
      {/* Strict 1-Row, 3-Zone Top Bar Contract (h-14 on mobile, h-16 on desktop) */}
      <header className="sticky top-0 z-30 bg-[#FBFDF7]/95 backdrop-blur-sm border-b border-[#DCE5D5]">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleNavigate('daily')}
            className="font-display text-xl font-extrabold tracking-tight text-[#1C2B1E] hover:text-[#C27A0A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            MeadowBee
          </button>

          {/* Zone 2: 5 Clean Single-Line Text Navigation Links (Desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {navItems.map((item) => {
              const isCurrent = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isCurrent
                      ? 'border-[#E09114] text-[#1C2B1E] font-semibold'
                      : 'border-transparent text-[#516354] hover:text-[#1C2B1E] hover:border-[#DCE5D5]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            <Tooltip content="Unlock Parent Progress Tracker, family rewards & cloud sync" position="bottom">
              <button
                type="button"
                onClick={() => handleNavigate('parent')}
                className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'parent'
                    ? 'bg-[#2A7D4F] text-white'
                    : 'bg-[#1C2B1E] text-white hover:bg-[#2E4632]'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Parent Hub</span>
              </button>
            </Tooltip>
          </div>
        </div>
      </header>

      {/* Main Content Container (extra bottom clearance on mobile for Fixed Bottom Tab Bar) */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 pb-24 md:pb-8">
        {activeGameMode === 'flashcards' && (
          <FlashcardsGame
            key={`fc_${gameRunKey}`}
            words={activeGameWords}
            activeStage={activeStage}
            onBack={handleExitGame}
            onSwitchMode={handleSwitchActiveGame}
            onNextStage={hasNextStage ? handleNextStage : undefined}
          />
        )}

        {activeGameMode === 'scramble' && (
          <LetterScrambleGame
            key={`sc_${gameRunKey}`}
            words={activeGameWords}
            activeStage={activeStage}
            onBack={handleExitGame}
            onSwitchMode={handleSwitchActiveGame}
            onNextStage={hasNextStage ? handleNextStage : undefined}
          />
        )}

        {activeGameMode === 'voice_bee' && (
          <VoiceSpellingBee
            key={`vb_${gameRunKey}`}
            words={activeGameWords}
            activeStage={activeStage}
            onBack={handleExitGame}
            onSwitchMode={handleSwitchActiveGame}
            onNextStage={hasNextStage ? handleNextStage : undefined}
          />
        )}

        {!activeGameMode && activeTab === 'daily' && (
          <DailyMeadowView onStartMode={handleStartGame} />
        )}

        {!activeGameMode && activeTab === 'map' && (
          <MeadowMapView onStartStage={handleStartStage} />
        )}

        {!activeGameMode && activeTab === 'games' && (
          <MiniGamesHubView onLaunchGame={handleStartGame} />
        )}

        {!activeGameMode && activeTab === 'badges' && <BadgesView />}

        {!activeGameMode && activeTab === 'wordbank' && (
          <WordBankView onPracticeWord={handleStartGame} />
        )}

        {!activeGameMode && activeTab === 'parent' && (
          <ParentHubView
            onReturnToKidMode={() => {
              setParentUnlocked(false);
              setActiveTab('daily');
            }}
          />
        )}
      </main>

      {/* Quiet, Kid-Safe Footer with Sound Toggle & In-App Install Button */}
      <footer className="border-t border-[#DCE5D5] bg-[#F2F6EC]/60 mt-8 mb-16 md:mb-0">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-[#516354]">
          <div>
            MeadowBee · Kid-Safe Spelling Bee Practice · {TOTAL_WORD_COUNT} hand-written practice words
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <PWAInstallButton variant="compact" />
            <Tooltip content="Toggle gentle wooden clicks, paper flips, and harp chimes" position="top">
              <button
                type="button"
                onClick={toggleSound}
                className="inline-flex items-center gap-1.5 font-semibold text-[#1C2B1E] hover:text-[#2A7D4F] transition-colors cursor-pointer"
              >
                {settings.soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-[#2A7D4F]" />
                ) : (
                  <VolumeX className="w-4 h-4 text-[#8A998C]" />
                )}
                <span>ASMR Sounds {settings.soundEnabled ? 'On' : 'Off'}</span>
              </button>
            </Tooltip>
          </div>
        </div>
      </footer>

      {/* Mobile-First Android Fixed Bottom Tab Bar (Thumb Zone, ≥44x44px hitboxes) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FBFDF7]/95 backdrop-blur-md border-t border-[#DCE5D5] pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-15">
          {navItems.map((item) => {
            const isCurrent = activeTab === item.id && !activeGameMode;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`flex flex-col items-center justify-center min-h-[48px] py-1 transition-colors cursor-pointer ${
                  isCurrent ? 'text-[#C27A0A]' : 'text-[#516354] hover:text-[#1C2B1E]'
                }`}
              >
                <span className={isCurrent ? 'scale-105 transition-transform' : ''}>{item.icon}</span>
                <span className="text-[10px] font-semibold tracking-tight mt-0.5 whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Offline Connectivity Banner */}
      <OfflineIndicator />

      {/* Parent Gate Modal */}
      {showParentGate && (
        <ParentGateModal
          onSuccess={() => {
            setShowParentGate(false);
            setParentUnlocked(true);
            setActiveTab('parent');
          }}
          onCancel={() => setShowParentGate(false)}
        />
      )}

      {/* Celebratory Badge Unlock Modal */}
      {recentBadgeUnlock && (
        <div
          className="fixed inset-0 z-50 bg-[#1C2B1E]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={dismissBadgeUnlock}
        >
          <CelebrationPetals active={true} />
          <div
            className="bg-white border-2 border-[#E09114] rounded-3xl max-w-sm w-full p-7 text-center shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Close badge celebration"
              onClick={dismissBadgeUnlock}
              className="absolute top-4 right-4 w-9 h-9 rounded-lg bg-[#F2F6EC] text-[#516354] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex justify-center mb-4">
              <BadgeMedallion badge={recentBadgeUnlock} unlocked={true} size="lg" />
            </div>
            <div className="text-xs font-semibold text-[#C27A0A] mb-1">
              New Meadow Badge Unlocked!
            </div>
            <h3 className="font-display text-2xl font-extrabold text-[#1C2B1E] mb-2">
              {recentBadgeUnlock.title}
            </h3>
            <p className="text-sm text-[#516354] mb-6">{recentBadgeUnlock.description}</p>
            <button
              type="button"
              onClick={dismissBadgeUnlock}
              className="w-full py-3 rounded-xl bg-[#E09114] text-white font-display font-bold text-sm hover:bg-[#C27A0A] transition-colors cursor-pointer"
            >
              Keep Spelling!
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <FamilyProvider>
        <MeadowBeeShell />
      </FamilyProvider>
    </ErrorBoundary>
  );
}
