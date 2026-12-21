import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calendar,
  Check,
  Cloud,
  CloudOff,
  Compass,
  Download,
  ExternalLink,
  Gift,
  KeyRound,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Settings,
  Shapes,
  Star,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { BeeTier, ChildProfile, CustomWordList, ParentRewardIcon, WordEntry } from '../types';
import { useFamily } from '../context/FamilyContext';
import { useWordBank } from '../hooks/useWordBank';
import { CHILD_AVATARS, TIER_META } from '../data/badgesAndRanks';
import { STAGES_PER_BEE } from '../data/stagesAndGifts';
import {
  getTierCounts,
  getWordBankCoverageStats,
  HIDDEN_GENERATED_WORD_COUNT,
  OFFICIAL_LIST_INFO,
  TOTAL_WORD_COUNT,
  WORD_BANK,
} from '../data/wordBank';
import { asmrAudio } from '../utils/asmrAudio';
import {
  exportCustomListToCsv,
  formatCustomListForEditor,
  MAX_CUSTOM_LIST_WORDS,
  MINI_ROUND_SIZE,
  parseSchoolWordInput,
  triggerTextDownload,
} from '../utils/memoryTricks';
import {
  computeFamilyTogetherAnalytics,
  getLast7DateKeys,
} from '../utils/familyAnalytics';
import { ChildAvatarIcon } from './MeadowArtwork';
import { WordFileDropzone } from './PersonalListImportModal';
import { PrintSheetModal } from './PrintSheetModal';
import { PWAInstallButton } from './PWAControls';
import { HelpTip, Tooltip } from './Tooltip';
import { WordCardBackdrop } from './WordCardBackdrop';
import { SoftCardBackdrop } from './SoftCardBackdrop';
import { ParentTogetherOverview } from './ParentTogetherOverview';

type ParentHubTab = 'overview' | 'lists' | 'rewards' | 'settings';
type InspectScope = 'together' | string;

export const ParentHubView: React.FC<{ onReturnToKidMode: () => void }> = ({
  onReturnToKidMode,
}) => {
  const {
    user,
    cloudSyncing,
    authError,
    syncError,
    clearSyncError,
    settings,
    childrenList,
    activeChild,
    allProgressByChild,
    allSessionsByChild,
    customRewards,
    rewardClaims,
    customWordLists,
    wordOverrides,
    signInWithGoogle,
    signOutParent,
    addChildProfile,
    updateChildProfile,
    deleteChildProfile,
    resetChildProgress,
    toggleFocusWord,
    updateParentPin,
    updateParentDisplayName,
    addParentReward,
    deleteParentReward,
    resolveRewardClaim,
    addCustomWordList,
    updateCustomWordList,
    deleteCustomWordList,
  } = useFamily();

  const [activeTab, setActiveTab] = useState<ParentHubTab>('overview');
  // Local Parent Hub inspection scope — opens on active kid, toggles cleanly to Together Mode
  // or any sibling without mutating which child is active in Kid Meadow.
  const [inspectScope, setInspectScope] = useState<InspectScope>(() => activeChild.id);
  const [confirmDeleteChildId, setConfirmDeleteChildId] = useState<string | null>(null);
  const [confirmResetChildId, setConfirmResetChildId] = useState<string | null>(null);
  const [childActionBanner, setChildActionBanner] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAge, setNewAge] = useState(8);
  const [newAvatar, setNewAvatar] = useState<string>('clover');
  const [newTier, setNewTier] = useState<BeeTier>('one_bee');
  const [newGoal, setNewGoal] = useState<5 | 10 | 15>(10);
  const [newKidPin, setNewKidPin] = useState('');

  const [editingChildId, setEditingChildId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editAge, setEditAge] = useState(8);
  const [editAvatar, setEditAvatar] = useState<string>('zinnia');
  const [editTier, setEditTier] = useState<BeeTier>('one_bee');
  const [editGoal, setEditGoal] = useState<5 | 10 | 15>(10);
  const [editKidPin, setEditKidPin] = useState('');

  const [rewardTitle, setRewardTitle] = useState('');
  const [rewardDesc, setRewardDesc] = useState('');
  const [rewardCost, setRewardCost] = useState(150);
  const [rewardIcon, setRewardIcon] = useState<ParentRewardIcon>('star');

  const [parentNameDraft, setParentNameDraft] = useState(settings.displayName);
  const [parentNameSaved, setParentNameSaved] = useState(false);
  const [pinDraft, setPinDraft] = useState(settings.parentPin);
  const [pinSavedMsg, setPinSavedMsg] = useState(false);

  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [listTitle, setListTitle] = useState('');
  const [listChildId, setListChildId] = useState<string>('all');
  const [listTestDate, setListTestDate] = useState('');
  const [listWordsRaw, setListWordsRaw] = useState('');
  const [listSavedBanner, setListSavedBanner] = useState<string | null>(null);

  const parsedSchoolPreview = useMemo(() => parseSchoolWordInput(listWordsRaw), [listWordsRaw]);

  const pendingClaims = useMemo(
    () => rewardClaims.filter((c) => c.status === 'pending'),
    [rewardClaims]
  );

  const familyEditsCount = useMemo(() => Object.keys(wordOverrides).length, [wordOverrides]);

  const { version: wordBankVersion } = useWordBank();
  const [patternPrintSheet, setPatternPrintSheet] = useState<{
    title: string;
    subtitle: string;
    words: WordEntry[];
  } | null>(null);
  const [patternActionNote, setPatternActionNote] = useState<string | null>(null);

  const tierCounts = useMemo(() => {
    void wordBankVersion;
    return getTierCounts();
  }, [wordBankVersion]);

  const coverageStats = useMemo(() => {
    void wordBankVersion;
    return getWordBankCoverageStats();
  }, [wordBankVersion]);

  const last7Days = useMemo(() => getLast7DateKeys(), []);

  const familyAnalytics = useMemo(() => {
    void wordBankVersion;
    return computeFamilyTogetherAnalytics(
      childrenList,
      allProgressByChild,
      allSessionsByChild,
      WORD_BANK,
      last7Days
    );
  }, [allProgressByChild, allSessionsByChild, childrenList, last7Days, wordBankVersion]);

  // Reconcile inspectScope gracefully if a child profile was removed
  const isTogetherMode = inspectScope === 'together';
  const inspectedChild = useMemo(() => {
    if (inspectScope !== 'together') {
      const match = childrenList.find((c) => c.id === inspectScope);
      if (match) return match;
    }
    return childrenList.find((c) => c.id === activeChild.id) || childrenList[0] || activeChild;
  }, [activeChild, childrenList, inspectScope]);

  const inspectedSnapshot =
    familyAnalytics.byChildId[inspectedChild.id] || familyAnalytics.perChild[0];

  const maxDayPoints = Math.max(
    50,
    ...(inspectedSnapshot?.weeklySeries.map((d) => d.points) || [0])
  );

  const handleFocusPatternForAll = async (
    patternShortLabel: string,
    recommendedWords: WordEntry[]
  ) => {
    asmrAudio.playWoodTap(3);
    let totalPinned = 0;
    for (const child of childrenList) {
      const toAdd = recommendedWords
        .filter((w) => !child.focusWordIds.includes(w.id))
        .slice(0, 3);
      for (const w of toAdd) {
        await toggleFocusWord(child.id, w.id);
        totalPinned += 1;
      }
    }
    setPatternActionNote(
      totalPinned > 0
        ? `Pinned ${patternShortLabel} focus words across your kids (${totalPinned} new Daily List pins added).`
        : `${patternShortLabel} focus words are already pinned for all kids.`
    );
  };

  const handleCreateChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    if (newKidPin && !/^\d{4}$/.test(newKidPin)) return;
    asmrAudio.playHoneyPlop();
    await addChildProfile({
      name: newName,
      age: newAge,
      avatarId: newAvatar,
      activeTier: newTier,
      dailyGoal: newGoal,
      kidPin: newKidPin,
    });
    setNewName('');
    setNewKidPin('');
    setShowAddForm(false);
  };

  const openEditChild = (child: ChildProfile) => {
    setEditingChildId(child.id);
    setEditName(child.name);
    setEditAge(child.age);
    setEditAvatar(child.avatarId);
    setEditTier(child.activeTier);
    setEditGoal(child.dailyGoal);
    setEditKidPin(child.kidPin || '');
    setShowAddForm(false);
  };

  const handleSaveEditChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingChildId || !editName.trim()) return;
    if (editKidPin && !/^\d{4}$/.test(editKidPin)) return;
    asmrAudio.playHoneyPlop();
    await updateChildProfile(editingChildId, {
      name: editName,
      age: editAge,
      avatarId: editAvatar,
      activeTier: editTier,
      dailyGoal: editGoal,
      kidPin: editKidPin,
    });
    setEditingChildId(null);
  };

  const handleSaveParentName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentNameDraft.trim()) return;
    await updateParentDisplayName(parentNameDraft);
    asmrAudio.playHoneyPlop();
    setParentNameSaved(true);
    window.setTimeout(() => setParentNameSaved(false), 2200);
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinDraft)) return;
    await updateParentPin(pinDraft);
    asmrAudio.playHoneyPlop();
    setPinSavedMsg(true);
    window.setTimeout(() => setPinSavedMsg(false), 2200);
  };

  const handleAddReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rewardTitle.trim()) return;
    await addParentReward({
      title: rewardTitle,
      description: rewardDesc,
      costPoints: rewardCost,
      iconKind: rewardIcon,
    });
    setRewardTitle('');
    setRewardDesc('');
    setRewardCost(150);
  };

  const resetSchoolListForm = () => {
    setEditingListId(null);
    setListTitle('');
    setListChildId('all');
    setListTestDate('');
    setListWordsRaw('');
  };

  const startEditSchoolList = (list: CustomWordList) => {
    setEditingListId(list.id);
    setListTitle(list.title);
    setListChildId(list.childId);
    setListTestDate(list.testDate);
    setListWordsRaw(formatCustomListForEditor(list));
  };

  const handleSaveSchoolList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listTitle.trim() || parsedSchoolPreview.items.length === 0) return;

    if (editingListId) {
      await updateCustomWordList(editingListId, {
        title: listTitle,
        childId: listChildId,
        testDate: listTestDate,
        words: parsedSchoolPreview.items,
      });
      setListSavedBanner(`Updated “${listTitle.trim()}” (${parsedSchoolPreview.items.length} words).`);
    } else {
      await addCustomWordList({
        title: listTitle,
        childId: listChildId,
        testDate: listTestDate,
        words: parsedSchoolPreview.items,
        createdBy: 'parent',
      });
      setListSavedBanner(
        `Saved “${listTitle.trim()}” (${parsedSchoolPreview.items.length} words) for kids to practice right away.`
      );
    }

    resetSchoolListForm();
    window.setTimeout(() => setListSavedBanner(null), 2800);
  };

  return (
    <div className="space-y-4">
      {/* Compact Command Header */}
      <section className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <SoftCardBackdrop variant="botanical" intensity="subtle" />
        <div className="relative z-10 min-w-0">
          <div className="text-[11px] font-medium text-[#516354] dark:text-[#A9BBA8]">
            MeadowBee · Parent Hub ·{' '}
            {isTogetherMode
              ? `Together Mode (${childrenList.length} ${childrenList.length === 1 ? 'Kid' : 'Kids'})`
              : `Inspecting ${inspectedChild.name}`}
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0] leading-tight">
            Family Dashboard
          </h1>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2.5">
          {user ? (
            <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C]">
              <Cloud className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80] shrink-0" />
              <div className="text-xs leading-tight">
                <div className="font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  {cloudSyncing ? 'Syncing...' : 'Cloud Sync On'}
                </div>
                <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] truncate max-w-[180px]">
                  {user.email}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void signOutParent()}
                className="ml-1 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#18251C] border border-[#C6E5D0] dark:border-[#28543C] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FBFDF7] dark:hover:bg-[#1E2E23] cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <Tooltip content="Sync family profiles, points & mastery across devices">
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[38px] rounded-xl bg-[#1C2B1E] text-white dark:bg-[#F5B82E] dark:text-[#1C2B1E] text-xs font-semibold hover:bg-[#2C4230] dark:hover:bg-[#FBBF24] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <CloudOff className="w-3.5 h-3.5 text-[#F5B82E] dark:text-[#1C2B1E]" />
                <span>Sign In with Google</span>
              </button>
            </Tooltip>
          )}

          <button
            type="button"
            onClick={onReturnToKidMode}
            className="px-3.5 py-2 min-h-[38px] rounded-xl bg-[#E09114] text-white text-xs font-semibold hover:bg-[#C27A0A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Return to Kid Meadow
          </button>
        </div>
      </section>

      {authError && (
        <div className="px-4 py-3 rounded-xl bg-[#FCECE8] dark:bg-[#331B18] border border-[#F2C3B7] dark:border-[#66332B] text-xs text-[#7F2D1D] dark:text-[#FCA5A5]">
          {authError}
        </div>
      )}

      {syncError && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C] text-xs text-[#5C3D05] dark:text-[#FDE68A] flex items-center justify-between gap-3"
        >
          <span>{syncError}</span>
          <button
            type="button"
            onClick={clearSyncError}
            className="shrink-0 font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Compact Kid Switcher Strip + Together Mode Toggle */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <h2 className="font-display text-sm font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
              Kid Accounts ({childrenList.length})
            </h2>
            <HelpTip
              align="left"
              text="Tap any kid card or Together Mode to inspect stats here without changing who is active in Kid Meadow."
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={isTogetherMode}
              onClick={() => {
                asmrAudio.playWoodTap(3);
                setPatternActionNote(null);
                setInspectScope((prev) => (prev === 'together' ? inspectedChild.id : 'together'));
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                isTogetherMode
                  ? 'bg-[#2A7D4F] text-white border-[#2A7D4F] shadow-xs'
                  : 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#EFE0B8] dark:border-[#5A461C] text-[#8A5A0A] dark:text-[#FDE68A] hover:border-[#E09114]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Together Mode (All Kids)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAddForm((v) => !v);
                setEditingChildId(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
              <span>Add Kid</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {childrenList.map((child, idx) => {
            const isSelected = !isTogetherMode && child.id === inspectedChild.id;
            const isKidModeActive = child.id === activeChild.id;
            const snap = familyAnalytics.byChildId[child.id];
            const cRank = snap?.rank;
            const hasPin = Boolean(child.kidPin && /^\d{4}$/.test(child.kidPin));
            const kidCardVariant = idx % 3 === 0 ? 'bouquet' : idx % 3 === 1 ? 'honey' : 'sky';
            return (
              <div
                key={child.id}
                onClick={() => {
                  asmrAudio.playWoodTap(2);
                  setPatternActionNote(null);
                  setInspectScope(child.id);
                }}
                className={`group relative overflow-hidden px-3.5 py-2.5 rounded-xl border bg-white dark:bg-[#18251C] cursor-pointer transition-colors flex items-center justify-between gap-2.5 ${
                  isSelected
                    ? 'border-2 border-[#2A7D4F]'
                    : isTogetherMode
                    ? 'border-[#B6C7AC] dark:border-[#3E5C47] hover:border-[#2A7D4F]'
                    : 'border-[#DCE5D5] dark:border-[#2D4234] hover:border-[#B6C7AC] dark:hover:border-[#496953]'
                }`}
              >
                <SoftCardBackdrop variant={kidCardVariant} intensity="medium" interactive />
                <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                  <ChildAvatarIcon avatarId={child.avatarId} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {snap && (
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: snap.color.barLight }}
                          aria-hidden="true"
                        />
                      )}
                      <span className="font-display font-bold text-sm text-[#1C2B1E] dark:text-[#F2F7F0] truncate">
                        {child.name} · {child.age}
                      </span>
                      {hasPin && (
                        <Tooltip content="Protected with a 4-digit Kid Passcode">
                          <span className="text-[#C27A0A] dark:text-[#F5B82E]">
                            <Lock className="w-3 h-3" />
                          </span>
                        </Tooltip>
                      )}
                    </div>
                    <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] font-mono tabular-nums truncate">
                      {child.points.toLocaleString()} pts · {snap?.masteredTotal ?? 0} mastered ·{' '}
                      {snap?.accuracyPct !== null && snap?.accuracyPct !== undefined
                        ? `${snap.accuracyPct}%`
                        : '—'}
                    </div>
                    <div className="text-[10px] text-[#516354] dark:text-[#A9BBA8] truncate">
                      {TIER_META[child.activeTier].shortLabel}
                      {cRank ? ` · ${cRank.name}` : ''}
                      {snap ? ` · ${snap.stageStats.stagesCleared}/${snap.stageStats.totalStages} stages` : ''}
                      {isKidModeActive ? ' · In Kid Mode' : ''}
                    </div>
                  </div>
                </div>
                <div className="relative z-10 flex items-center gap-0.5 shrink-0">
                  <Tooltip content={`Edit ${child.name}`} align="right">
                    <button
                      type="button"
                      aria-label={`Edit ${child.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditChild(child);
                      }}
                      className="w-7 h-7 rounded-lg text-[#516354] dark:text-[#A9BBA8] hover:text-[#2A7D4F] dark:hover:text-[#4ADE80] hover:bg-[#E8F5EC] dark:hover:bg-[#1C3D2C] flex items-center justify-center cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </Tooltip>
                  <Tooltip
                    align="right"
                    content={
                      confirmResetChildId === child.id
                        ? `Tap again to clear ${child.name}’s points and history`
                        : `Reset ${child.name}’s progress`
                    }
                  >
                    <button
                      type="button"
                      aria-label={
                        confirmResetChildId === child.id
                          ? `Confirm reset progress for ${child.name}`
                          : `Reset progress for ${child.name}`
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDeleteChildId(null);
                        if (confirmResetChildId !== child.id) {
                          setConfirmResetChildId(child.id);
                          return;
                        }
                        setConfirmResetChildId(null);
                        void resetChildProgress(child.id);
                        setChildActionBanner(`Reset all spelling progress for ${child.name}.`);
                      }}
                      onBlur={() => setConfirmResetChildId((id) => (id === child.id ? null : id))}
                      className={`h-7 rounded-lg flex items-center justify-center gap-1 cursor-pointer ${
                        confirmResetChildId === child.id
                          ? 'px-2 bg-[#C27A0A] text-white text-[11px] font-semibold'
                          : 'w-7 text-[#7B8B7D] dark:text-[#8CA38D] hover:text-[#C27A0A] dark:hover:text-[#F5B82E] hover:bg-[#FEF5DF] dark:hover:bg-[#3A2E18]'
                      }`}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {confirmResetChildId === child.id && <span>Reset?</span>}
                    </button>
                  </Tooltip>
                  <Tooltip
                    align="right"
                    content={
                      confirmDeleteChildId === child.id
                        ? `Tap again to permanently delete ${child.name}`
                        : `Delete ${child.name}`
                    }
                  >
                    <button
                      type="button"
                      aria-label={
                        confirmDeleteChildId === child.id
                          ? `Confirm delete ${child.name}`
                          : `Delete ${child.name}`
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmResetChildId(null);
                        if (confirmDeleteChildId !== child.id) {
                          setConfirmDeleteChildId(child.id);
                          return;
                        }
                        setConfirmDeleteChildId(null);
                        if (editingChildId === child.id) setEditingChildId(null);
                        void deleteChildProfile(child.id);
                        setChildActionBanner(`Deleted ${child.name}’s Kid Account.`);
                      }}
                      onBlur={() => setConfirmDeleteChildId((id) => (id === child.id ? null : id))}
                      className={`h-7 rounded-lg flex items-center justify-center gap-1 cursor-pointer ${
                        confirmDeleteChildId === child.id
                          ? 'px-2 bg-[#D95B43] text-white text-[11px] font-semibold'
                          : 'w-7 text-[#7B8B7D] dark:text-[#8CA38D] hover:text-[#D95B43] dark:hover:text-[#F27E66] hover:bg-[#FCECE8] dark:hover:bg-[#44231E]'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {confirmDeleteChildId === child.id && <span>Delete?</span>}
                    </button>
                  </Tooltip>
                </div>
              </div>
            );
          })}
        </div>

        {childActionBanner && (
          <div className="px-3.5 py-2 rounded-xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C] text-xs text-[#1C2B1E] dark:text-[#F2F7F0] flex items-center justify-between gap-3">
            <span>{childActionBanner}</span>
            <button
              type="button"
              onClick={() => setChildActionBanner(null)}
              className="font-semibold underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {editingChildId && (
          <form
            onSubmit={(e) => void handleSaveEditChild(e)}
            className="bg-[#FBFDF7] dark:bg-[#131E16] border border-[#2A7D4F] rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="font-display text-sm font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                Edit Kid Account: {editName}
              </div>
              <button
                type="button"
                aria-label="Cancel editing kid account"
                onClick={() => setEditingChildId(null)}
                className="w-7 h-7 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8] flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
                  Kid’s Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
                  Age
                </label>
                <input
                  type="number"
                  min={3}
                  max={18}
                  value={editAge}
                  onChange={(e) => setEditAge(Number(e.target.value))}
                  className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
                  Avatar
                </label>
                <select
                  value={editAvatar}
                  onChange={(e) => setEditAvatar(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs"
                >
                  {CHILD_AVATARS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
                  Bee Tier
                </label>
                <select
                  value={editTier}
                  onChange={(e) => setEditTier(e.target.value as BeeTier)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs"
                >
                  <option value="one_bee">One Bee</option>
                  <option value="two_bee">Two Bee</option>
                  <option value="three_bee">Three Bee</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
                  Kid Passcode
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={editKidPin}
                  onChange={(e) => setEditKidPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="None"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-mono text-center"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Daily word goal"
                  value={editGoal}
                  onChange={(e) => setEditGoal(Number(e.target.value) as 5 | 10 | 15)}
                  className="px-2 py-1.5 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-mono"
                >
                  <option value={5}>5/d</option>
                  <option value={10}>10/d</option>
                  <option value={15}>15/d</option>
                </select>
                <button
                  type="submit"
                  disabled={!editName.trim() || (editKidPin.length > 0 && editKidPin.length !== 4)}
                  className="flex-1 px-3 py-1.5 rounded-lg bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] disabled:opacity-45 cursor-pointer whitespace-nowrap"
                >
                  Save
                </button>
              </div>
            </div>
            <div className="pt-2.5 border-t border-[#DCE5D5] dark:border-[#2D4234] flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">
                Reset clears points, streaks &amp; word history. Delete removes the profile permanently.
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (!editingChildId) return;
                    setConfirmDeleteChildId(null);
                    if (confirmResetChildId !== editingChildId) {
                      setConfirmResetChildId(editingChildId);
                      return;
                    }
                    setConfirmResetChildId(null);
                    void resetChildProgress(editingChildId);
                    setChildActionBanner(`Reset all spelling progress for ${editName || 'this child'}.`);
                  }}
                  onBlur={() => setConfirmResetChildId((id) => (id === editingChildId ? null : id))}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    confirmResetChildId === editingChildId
                      ? 'bg-[#C27A0A] text-white'
                      : 'bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C] text-[#8A5A0A] dark:text-[#FDE68A]'
                  }`}
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{confirmResetChildId === editingChildId ? 'Confirm Reset' : 'Reset Progress'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!editingChildId) return;
                    setConfirmResetChildId(null);
                    if (confirmDeleteChildId !== editingChildId) {
                      setConfirmDeleteChildId(editingChildId);
                      return;
                    }
                    const targetId = editingChildId;
                    const targetName = editName || 'this child';
                    setConfirmDeleteChildId(null);
                    setEditingChildId(null);
                    void deleteChildProfile(targetId);
                    setChildActionBanner(`Deleted ${targetName}’s Kid Account.`);
                  }}
                  onBlur={() => setConfirmDeleteChildId((id) => (id === editingChildId ? null : id))}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    confirmDeleteChildId === editingChildId
                      ? 'bg-[#D95B43] text-white'
                      : 'bg-[#FCECE8] dark:bg-[#331B18] border border-[#F2C3B7] dark:border-[#66332B] text-[#9A3412] dark:text-[#FCA5A5]'
                  }`}
                >
                  <Trash2 className="w-3 h-3" />
                  <span>{confirmDeleteChildId === editingChildId ? 'Confirm Delete' : 'Delete Account'}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {showAddForm && (
          <form
            onSubmit={(e) => void handleCreateChild(e)}
            className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4 grid sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end"
          >
            <div>
              <label className="block text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
                Child’s Name
              </label>
              <input
                type="text"
                required
                maxLength={40}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Leo"
                className="w-full px-3 py-1.5 rounded-lg bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
                Age
              </label>
              <input
                type="number"
                min={3}
                max={18}
                value={newAge}
                onChange={(e) => setNewAge(Number(e.target.value))}
                className="w-full px-3 py-1.5 rounded-lg bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
                Avatar
              </label>
              <select
                value={newAvatar}
                onChange={(e) => setNewAvatar(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-xs"
              >
                {CHILD_AVATARS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
                Starting Tier
              </label>
              <select
                value={newTier}
                onChange={(e) => setNewTier(e.target.value as BeeTier)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-xs"
              >
                <option value="one_bee">One Bee</option>
                <option value="two_bee">Two Bee</option>
                <option value="three_bee">Three Bee</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
                Kid Passcode
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={newKidPin}
                onChange={(e) => setNewKidPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Optional"
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-mono text-center"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <select
                aria-label="Daily word goal"
                value={newGoal}
                onChange={(e) => setNewGoal(Number(e.target.value) as 5 | 10 | 15)}
                className="px-2 py-1.5 rounded-lg bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-mono"
              >
                <option value={5}>5/d</option>
                <option value={10}>10/d</option>
                <option value={15}>15/d</option>
              </select>
              <button
                type="submit"
                disabled={!newName.trim() || (newKidPin.length > 0 && newKidPin.length !== 4)}
                className="inline-flex items-center justify-center gap-1 flex-1 px-3 py-1.5 rounded-lg bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] disabled:opacity-45 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Unified Compact 5-Metric KPI Bar (Single Kid OR Together Mode Family Totals) */}
      <section className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl">
        <SoftCardBackdrop variant="honey" intensity="subtle" />
        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#EDF3E7] dark:divide-[#24362A]">
          <div className="px-4 py-3">
            <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] font-medium">
              {isTogetherMode ? 'Family Spelling Points' : 'Spelling Points'}
            </div>
            <div className="font-mono text-xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-0.5">
              {isTogetherMode
                ? familyAnalytics.totals.points.toLocaleString()
                : inspectedChild.points.toLocaleString()}
            </div>
            <div className="text-[11px] text-[#C27A0A] dark:text-[#F5B82E] truncate">
              {isTogetherMode
                ? `${childrenList.length} ${childrenList.length === 1 ? 'kid' : 'kids'} · ${familyAnalytics.totals.totalBadges} badges`
                : inspectedSnapshot?.rank.name || ''}
            </div>
          </div>

          <div className="px-4 py-3">
            <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] font-medium">
              Words Mastered
            </div>
            <div className="font-mono text-xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-0.5">
              {isTogetherMode
                ? familyAnalytics.totals.masteredTotal
                : inspectedSnapshot?.masteredTotal ?? 0}
            </div>
            <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] tabular-nums">
              {isTogetherMode
                ? `${familyAnalytics.totals.uniqueMasteredTotal} unique of ${TOTAL_WORD_COUNT.toLocaleString()}`
                : `of ${TOTAL_WORD_COUNT.toLocaleString()} words`}
            </div>
          </div>

          <div className="px-4 py-3">
            <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] font-medium">
              {isTogetherMode ? 'Family Accuracy' : 'Accuracy'}
            </div>
            <div className="font-mono text-xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-0.5">
              {isTogetherMode
                ? familyAnalytics.totals.accuracyPct !== null
                  ? `${familyAnalytics.totals.accuracyPct}%`
                  : '—'
                : inspectedSnapshot?.accuracyPct !== null && inspectedSnapshot?.accuracyPct !== undefined
                ? `${inspectedSnapshot.accuracyPct}%`
                : '—'}
            </div>
            <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] tabular-nums">
              {isTogetherMode
                ? `${familyAnalytics.totals.totalAttempts} attempts`
                : `${inspectedSnapshot?.totalAttempts ?? 0} attempts`}
            </div>
          </div>

          <div className="px-4 py-3">
            <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] font-medium">Review Due</div>
            <div className="font-mono text-xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-0.5">
              {isTogetherMode
                ? familyAnalytics.totals.dueReviewCount
                : inspectedSnapshot?.dueReviewCount ?? 0}
            </div>
            <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] tabular-nums">
              {isTogetherMode
                ? `Best streak ${familyAnalytics.totals.longestStreak}d · ${familyAnalytics.totals.uniqueStagesCleared}/${familyAnalytics.totals.totalStagesAvailable} stages`
                : `${inspectedChild.streakDays}d streak · ${inspectedChild.unlockedBadgeIds.length} badges`}
            </div>
          </div>

          <div className="px-4 py-3 col-span-2 sm:col-span-1">
            <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] font-medium">
              Weekly Practice
            </div>
            <div className="font-mono text-xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-0.5">
              {isTogetherMode
                ? `${familyAnalytics.totals.weeklyMinutes} min`
                : `${inspectedSnapshot?.weeklyMinutes ?? 0} min`}
            </div>
            <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] tabular-nums">
              {isTogetherMode
                ? `${familyAnalytics.totals.sessionsCount} logged rounds`
                : `${inspectedSnapshot?.sessionsCount ?? 0} logged rounds`}
            </div>
          </div>
        </div>
      </section>

      {/* Clean Segmented Hub Navigation */}
      <nav
        aria-label="Parent Hub sections"
        className="flex items-center gap-1 p-1 bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] rounded-xl overflow-x-auto"
      >
        {(
          [
            { id: 'overview' as const, label: 'Overview & Patterns', icon: BarChart3 },
            {
              id: 'lists' as const,
              label:
                customWordLists.length > 0
                  ? `School Lists (${customWordLists.length})`
                  : 'School Lists',
              icon: BookOpen,
            },
            {
              id: 'rewards' as const,
              label:
                pendingClaims.length > 0
                  ? `Rewards (${pendingClaims.length} pending)`
                  : `Rewards (${customRewards.length})`,
              icon: Gift,
            },
            { id: 'settings' as const, label: 'Account & Sync', icon: Settings },
          ]
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                asmrAudio.playWoodTap(2);
                setActiveTab(tab.id);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] shadow-xs'
                  : 'text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#2A7D4F] dark:text-[#4ADE80]' : ''}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* TAB 1: OVERVIEW & PATTERNS */}
      {activeTab === 'overview' && isTogetherMode && (
        <ParentTogetherOverview
          familyAnalytics={familyAnalytics}
          activeKidModeChildId={activeChild.id}
          tierCounts={tierCounts}
          coverageStats={coverageStats}
          familyEditsCount={familyEditsCount}
          patternActionNote={patternActionNote}
          onInspectChild={(childId) => {
            setPatternActionNote(null);
            setInspectScope(childId);
          }}
          onAddKid={() => {
            setShowAddForm(true);
            setEditingChildId(null);
          }}
          onToggleFocusWord={toggleFocusWord}
          onFocusPatternForAll={handleFocusPatternForAll}
          onPrintPatternSheet={setPatternPrintSheet}
        />
      )}

      {activeTab === 'overview' && !isTogetherMode && inspectedSnapshot && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left Column: 7-Day Activity + Words to Practice Together */}
            <div className="lg:col-span-7 space-y-4">
              <div className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4">
                <SoftCardBackdrop variant="sunbeam" intensity="subtle" />
                <div className="relative z-10 flex items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                      7-Day Spelling Activity
                    </h3>
                    <p className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">
                      Daily points earned by {inspectedChild.name}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                    Goal: {inspectedChild.dailyGoal}/day
                  </span>
                </div>

                <div className="relative z-10 grid grid-cols-7 gap-2.5 items-end h-28 pt-2">
                  {inspectedSnapshot.weeklySeries.map((day) => {
                    const heightPct =
                      day.points > 0 ? Math.max(14, Math.round((day.points / maxDayPoints) * 100)) : 8;
                    return (
                      <div key={day.key} className="flex flex-col items-center justify-end h-full gap-1">
                        <span className="font-mono text-[10px] font-semibold text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                          {day.points > 0 ? `+${day.points}` : '0'}
                        </span>
                        <div className="w-full max-w-[34px] flex-1 flex items-end">
                          <div
                            className={`w-full rounded-t-md transition-all duration-300 ${
                              day.points > 0 ? '' : 'bg-[#EDF3E7] dark:bg-[#24362A]'
                            }`}
                            style={{
                              height: `${heightPct}%`,
                              ...(day.points > 0 ? { backgroundColor: inspectedSnapshot.color.barLight } : {}),
                            }}
                            title={`${day.label}: ${day.points} pts, ${day.words} words`}
                          />
                        </div>
                        <span className="text-[11px] font-medium text-[#516354] dark:text-[#A9BBA8]">
                          {day.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4">
                <SoftCardBackdrop variant="botanical" intensity="subtle" />
                <div className="relative z-10 flex items-center justify-between gap-2 mb-2.5">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                      Words to Practice Together
                    </h3>
                    <p className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">
                      Tricky or in-progress words — pin any word into {inspectedChild.name}’s Daily List
                    </p>
                  </div>
                </div>

                {inspectedSnapshot.trickyWords.length === 0 ? (
                  <p className="relative z-10 py-3 px-3.5 text-xs text-[#516354] dark:text-[#A9BBA8] bg-[#FBFDF7]/90 dark:bg-[#131E16]/90 rounded-xl border border-[#EDF3E7] dark:border-[#24362A]">
                    No tricky words logged yet. Words {inspectedChild.name} misses or is still practicing appear here automatically.
                  </p>
                ) : (
                  <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {inspectedSnapshot.trickyWords.map((wp) => {
                      const acc = Math.round((wp.correctCount / Math.max(1, wp.attempts)) * 100);
                      const isPinned = inspectedChild.focusWordIds.includes(wp.wordId);
                      return (
                        <div
                          key={wp.wordId}
                          className="group relative overflow-hidden rounded-xl border border-[#DCE5D5] dark:border-[#2D4234] bg-[#FBFDF7] dark:bg-[#131E16] px-3.5 py-2.5 hover:border-[#B6C7AC] dark:hover:border-[#496953] transition-colors"
                        >
                          <WordCardBackdrop
                            word={wp.word}
                            tier={wp.tier}
                            size="sm"
                            align="center-right"
                            interactive
                            showUnderline={false}
                          />
                          <div className="relative z-10 flex items-center justify-between gap-2.5 min-w-0">
                            <div className="min-w-0">
                              <div className="font-display font-bold text-sm text-[#1C2B1E] dark:text-[#F2F7F0] truncate">
                                {wp.word}
                              </div>
                              <div className="text-[11px] font-mono text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                                {TIER_META[wp.tier].shortLabel} · {acc}% · {wp.attempts}{' '}
                                {wp.attempts === 1 ? 'try' : 'tries'}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => void toggleFocusWord(inspectedChild.id, wp.wordId)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer shrink-0 ${
                                isPinned
                                  ? 'bg-[#FEF5DF]/95 dark:bg-[#2E2514] text-[#8A5A0A] dark:text-[#FDE68A] border border-[#EFE0B8] dark:border-[#5A461C]'
                                  : 'bg-white/95 dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F]'
                              }`}
                            >
                              <Star className="w-3 h-3" fill={isPinned ? 'currentColor' : 'none'} />
                              <span>{isPinned ? 'Pinned' : 'Pin'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Tier & Stage Progress + Compact Word Bank Coverage */}
            <div className="lg:col-span-5 space-y-4">
              <div className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4 space-y-3">
                <SoftCardBackdrop variant="bouquet" intensity="subtle" />
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                    Tier &amp; Stage Progress
                  </h3>
                  <span className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">
                    Active: {TIER_META[inspectedChild.activeTier].shortLabel}
                  </span>
                </div>

                <div className="relative z-10 space-y-2.5">
                  {(['one_bee', 'two_bee', 'three_bee'] as BeeTier[]).map((tier) => {
                    const count = inspectedSnapshot.tierMastered[tier];
                    const total = tierCounts[tier];
                    const pct = Math.min(100, Math.round((count / total) * 100));
                    const meta = TIER_META[tier];
                    const tierStage = inspectedSnapshot.stageStats.byTier[tier];
                    return (
                      <div key={tier}>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
                            {meta.label}
                          </span>
                          <span className="font-mono text-[11px] text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                            {count} / {total.toLocaleString()} ({pct}%) · {tierStage.cleared}/{STAGES_PER_BEE} stages
                          </span>
                        </div>
                        <div className="w-full h-2 bg-[#EDF3E7] dark:bg-[#24362A] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.max(count > 0 ? 2 : 0, pct)}%`,
                              backgroundColor: meta.accentColor,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="relative z-10 pt-2.5 border-t border-[#EDF3E7] dark:border-[#24362A] flex items-center justify-between gap-2 text-xs">
                  <div className="inline-flex items-center gap-1.5 text-[#516354] dark:text-[#A9BBA8]">
                    <Compass className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
                    <span className="font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
                      Meadow Map Stages
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                    {inspectedSnapshot.stageStats.stagesCleared}/{inspectedSnapshot.stageStats.totalStages} cleared ·{' '}
                    {inspectedSnapshot.stageStats.totalStars}★
                  </span>
                </div>

                <div className="relative z-10 pt-3 border-t border-[#EDF3E7] dark:border-[#24362A] flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
                      Daily Word Goal
                    </div>
                    <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">
                      Words in {inspectedChild.name}’s Daily List
                    </div>
                  </div>
                  <div className="inline-flex gap-1 p-0.5 bg-[#F2F6EC] dark:bg-[#203025] rounded-lg border border-[#DCE5D5] dark:border-[#2D4234]">
                    {([5, 10, 15] as const).map((goal) => (
                      <button
                        key={goal}
                        type="button"
                        onClick={() => void updateChildProfile(inspectedChild.id, { dailyGoal: goal })}
                        className={`px-2.5 py-1 rounded-md font-mono text-xs font-semibold cursor-pointer ${
                          inspectedChild.dailyGoal === goal
                            ? 'bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] shadow-xs'
                            : 'text-[#516354] dark:text-[#A9BBA8]'
                        }`}
                      >
                        {goal}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4 space-y-3">
                <SoftCardBackdrop variant="sky" intensity="subtle" />
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-[#C27A0A] dark:text-[#F5B82E]" />
                    <h3 className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                      Word Bank Coverage
                    </h3>
                  </div>
                  {familyEditsCount > 0 && (
                    <span className="font-mono text-[11px] font-semibold text-[#2A7D4F] dark:text-[#4ADE80] tabular-nums">
                      {familyEditsCount} family edits
                    </span>
                  )}
                </div>

                <div className="relative z-10 grid grid-cols-2 gap-2 text-xs">
                  <div className="px-3 py-2 rounded-xl bg-[#FBFDF7]/90 dark:bg-[#131E16]/90 border border-[#EDF3E7] dark:border-[#24362A]">
                    <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">Total Words</div>
                    <div className="font-mono font-bold text-sm text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums">
                      {coverageStats.total.toLocaleString()}
                    </div>
                  </div>
                  <div className="px-3 py-2 rounded-xl bg-[#FBFDF7]/90 dark:bg-[#131E16]/90 border border-[#EDF3E7] dark:border-[#24362A]">
                    <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">1 · 2 · 3 Bee</div>
                    <div className="font-mono font-bold text-xs text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-0.5">
                      {coverageStats.byTier.one_bee} · {coverageStats.byTier.two_bee} · {coverageStats.byTier.three_bee}
                    </div>
                  </div>
                  <div className="px-3 py-2 rounded-xl bg-[#FBFDF7]/90 dark:bg-[#131E16]/90 border border-[#EDF3E7] dark:border-[#24362A]">
                    <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">Definitions</div>
                    <div className="font-mono font-bold text-sm text-[#2A7D4F] dark:text-[#4ADE80] tabular-nums">
                      {coverageStats.withDefinition.toLocaleString()}
                    </div>
                  </div>
                  <div className="px-3 py-2 rounded-xl bg-[#FBFDF7]/90 dark:bg-[#131E16]/90 border border-[#EDF3E7] dark:border-[#24362A]">
                    <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">Real Sentences</div>
                    <div className="font-mono font-bold text-sm text-[#2A7D4F] dark:text-[#4ADE80] tabular-nums">
                      {coverageStats.withSentence.toLocaleString()}
                    </div>
                  </div>
                  <div className="px-3 py-2 rounded-xl bg-[#FBFDF7]/90 dark:bg-[#131E16]/90 border border-[#EDF3E7] dark:border-[#24362A]">
                    <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">Word Histories</div>
                    <div className="font-mono font-bold text-sm text-[#2A7D4F] dark:text-[#4ADE80] tabular-nums">
                      {coverageStats.withHistory.toLocaleString()}
                    </div>
                  </div>
                  <div className="px-3 py-2 rounded-xl bg-[#FBFDF7]/90 dark:bg-[#131E16]/90 border border-[#EDF3E7] dark:border-[#24362A]">
                    <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">Studio Audio</div>
                    <div className="font-mono font-bold text-sm text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums">
                      {coverageStats.withAudioUrl.toLocaleString()}
                    </div>
                  </div>
                </div>

                <p className="relative z-10 text-[11px] text-[#516354] dark:text-[#A9BBA8] leading-snug">
                  {coverageStats.officialCount > 0
                    ? `Official ${OFFICIAL_LIST_INFO?.year || ''} Words of the Champions (${coverageStats.officialCount.toLocaleString()} words) is loaded. Missing clues are never fabricated.`
                    : 'Sign in with Google above to unlock the 4,075-word Official Words of the Champions list.'}
                </p>
              </div>
            </div>
          </div>

          {/* Compact 2-Column Spelling Pattern Insights */}
          <section className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4 space-y-3">
            <SoftCardBackdrop variant="sky" intensity="subtle" />
            <div className="relative z-10 flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Shapes className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
                <h3 className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  Spelling Pattern Insights ({inspectedChild.name})
                </h3>
              </div>
              <span className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">
                7 pattern families · shows — until practiced
              </span>
            </div>

            {patternActionNote && (
              <div className="relative z-10 px-3 py-2 rounded-xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C] text-xs font-medium text-[#2A7D4F] dark:text-[#4ADE80]">
                {patternActionNote}
              </div>
            )}

            <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {inspectedSnapshot.patternInsights.map((item) => {
                const statusStyle =
                  item.status === 'needs_focus'
                    ? 'text-[#A63A24] dark:text-[#FCA5A5]'
                    : item.status === 'building'
                    ? 'text-[#9A5F08] dark:text-[#FDE68A]'
                    : item.status === 'strong'
                    ? 'text-[#2A7D4F] dark:text-[#4ADE80]'
                    : 'text-[#516354] dark:text-[#A9BBA8]';

                return (
                  <div
                    key={item.family.id}
                    className="px-3.5 py-2.5 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
                        <span className="font-display font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                          {item.family.label}
                        </span>
                        <span className={`font-semibold ${statusStyle}`}>· {item.statusLabel}</span>
                        <span className="font-mono font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums">
                          {item.accuracyPct !== null ? `${item.accuracyPct}%` : '—'}
                        </span>
                        {item.totalAttempts > 0 && (
                          <span className="text-[11px] font-mono text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                            ({item.totalCorrect}/{item.totalAttempts})
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] truncate mt-0.5">
                        {item.trickyWords.length > 0
                          ? `Tricky: ${item.trickyWords.map((w) => w.word).join(', ')}`
                          : item.family.description}
                      </div>
                    </div>

                    {item.recommendedWords.length > 0 && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Tooltip content={`Pin ${item.family.shortLabel} focus words to Daily List`}>
                          <button
                            type="button"
                            onClick={async () => {
                              asmrAudio.playWoodTap(3);
                              const toAdd = item.recommendedWords
                                .filter((w) => !inspectedChild.focusWordIds.includes(w.id))
                                .slice(0, 3);
                              for (const w of toAdd) {
                                await toggleFocusWord(inspectedChild.id, w.id);
                              }
                              setPatternActionNote(
                                toAdd.length > 0
                                  ? `Pinned ${toAdd.length} ${item.family.shortLabel} focus word${toAdd.length === 1 ? '' : 's'} to ${inspectedChild.name}’s Daily List.`
                                  : `${item.family.shortLabel} focus words are already pinned for ${inspectedChild.name}.`
                              );
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:border-[#E09114] cursor-pointer whitespace-nowrap"
                          >
                            <Star className="w-3 h-3 text-[#E09114]" />
                            <span>Focus</span>
                          </button>
                        </Tooltip>
                        <Tooltip content={`Print ${item.family.label} drill sheet`}>
                          <button
                            type="button"
                            onClick={() => {
                              asmrAudio.playPaperFlip();
                              setPatternPrintSheet({
                                title: `${inspectedChild.name}’s ${item.family.label} Drill Sheet`,
                                subtitle: `${item.recommendedWords.length} targeted practice words`,
                                words: item.recommendedWords,
                              });
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:border-[#2A7D4F] cursor-pointer whitespace-nowrap"
                          >
                            <Printer className="w-3 h-3 text-[#2A7D4F] dark:text-[#4ADE80]" />
                            <span>Print</span>
                          </button>
                        </Tooltip>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: SCHOOL SPELLING LISTS */}
      {activeTab === 'lists' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <form
            onSubmit={(e) => void handleSaveSchoolList(e)}
            className="relative overflow-hidden lg:col-span-7 bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4"
          >
            <SoftCardBackdrop variant="botanical" intensity="subtle" />
            <div className="relative z-10 space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-[#1C2B1E] dark:text-[#F2F7F0]">
                  <BookOpen className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
                  <h3 className="font-display text-base font-bold">
                    {editingListId ? 'Edit School Spelling List' : 'Create School Spelling List'}
                  </h3>
                </div>
                <p className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">
                  Upload CSV/TXT or paste up to {MAX_CUSTOM_LIST_WORDS.toLocaleString()} words as-is — lists over 10 auto-split into Mini Rounds.
                </p>
              </div>
              {editingListId && (
                <button
                  type="button"
                  onClick={resetSchoolListForm}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#516354] dark:text-[#A9BBA8] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
              )}
            </div>

            <div className="grid sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-5">
                <label className="block text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
                  List Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={listTitle}
                  onChange={(e) => setListTitle(e.target.value)}
                  placeholder="e.g., Grade 3 · Week 14 Test"
                  className="w-full px-3 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-xs"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
                  Assign To
                </label>
                <select
                  value={listChildId}
                  onChange={(e) => setListChildId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-xs"
                >
                  <option value="all">All Kids</option>
                  {childrenList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} only
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
                  Test Date
                </label>
                <input
                  type="date"
                  value={listTestDate}
                  onChange={(e) => setListTestDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-mono"
                />
              </div>
            </div>

            <WordFileDropzone
              compact
              onFileLoaded={(content, suggestedTitle) => {
                setListWordsRaw(content);
                if (!listTitle.trim() && suggestedTitle) {
                  setListTitle(suggestedTitle);
                }
              }}
            />

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  Spelling Words (CSV, TXT, comma, or new line)
                </label>
                <span className="font-mono text-[11px] text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                  {parsedSchoolPreview.items.length.toLocaleString()}/{MAX_CUSTOM_LIST_WORDS.toLocaleString()}
                </span>
              </div>
              <textarea
                rows={4}
                value={listWordsRaw}
                onChange={(e) => setListWordsRaw(e.target.value)}
                placeholder={'photosynthesis, chlorophyll, habitat\nOR: necessary, 1 collar and 2 sleeves'}
                className="w-full px-3 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-mono leading-relaxed resize-y"
              />
              {parsedSchoolPreview.items.length > 0 && (
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#516354] dark:text-[#A9BBA8]">
                  <span className="font-mono tabular-nums">
                    <strong className="text-[#2A7D4F] dark:text-[#4ADE80]">
                      {parsedSchoolPreview.items.length.toLocaleString()}
                    </strong>{' '}
                    words as-is
                    {parsedSchoolPreview.withDefinitionCount > 0 && (
                      <> · {parsedSchoolPreview.withDefinitionCount.toLocaleString()} definitions</>
                    )}
                    {parsedSchoolPreview.items.length > MINI_ROUND_SIZE && (
                      <> · {Math.ceil(parsedSchoolPreview.items.length / MINI_ROUND_SIZE)} mini rounds</>
                    )}
                  </span>
                  {parsedSchoolPreview.truncatedCount > 0 && (
                    <span className="text-[#C27A0A] dark:text-[#F5B82E] font-medium">
                      Kept first {MAX_CUSTOM_LIST_WORDS.toLocaleString()}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">Samples:</span>
                {[
                  {
                    label: 'Science Week (8)',
                    title: 'Science Week · Plants & Weather',
                    words:
                      'photosynthesis - how green plants turn sunlight into food\nchlorophyll\nhabitat\nevaporation\nprecipitation\necosystem\npollinator\natmosphere',
                  },
                  {
                    label: 'Tricky Words (8)',
                    title: 'Friday Quiz · Classic Tricky Words',
                    words:
                      'because, necessary, separate, friend, wednesday, rhythm, calendar, tomorrow',
                  },
                ].map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => {
                      setEditingListId(null);
                      setListTitle(tpl.title);
                      setListWordsRaw(tpl.words);
                    }}
                    className="px-2 py-1 rounded-lg bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FEF5DF] dark:hover:bg-[#3A2E18] cursor-pointer"
                  >
                    + {tpl.label}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={!listTitle.trim() || parsedSchoolPreview.items.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{editingListId ? 'Update List' : 'Save List'}</span>
              </button>
            </div>

            {listSavedBanner && (
              <div className="text-xs font-semibold text-[#2A7D4F] dark:text-[#4ADE80]">
                {listSavedBanner}
              </div>
            )}
            </div>
          </form>

          <div className="relative overflow-hidden lg:col-span-5 bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4 space-y-3">
            <SoftCardBackdrop variant="sky" intensity="subtle" />
            <div className="relative z-10">
              <h3 className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                Active Lists ({customWordLists.length})
              </h3>
              <p className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">
                Parent-assigned school lists and kid personal lists.
              </p>
            </div>

            {customWordLists.length === 0 ? (
              <p className="relative z-10 py-4 px-3.5 text-xs text-[#516354] dark:text-[#A9BBA8] bg-[#FBFDF7]/90 dark:bg-[#131E16]/90 rounded-xl border border-[#EDF3E7] dark:border-[#24362A]">
                No school or personal lists yet. Import a CSV/TXT file or try a sample list on the left.
              </p>
            ) : (
              <div className="relative z-10 space-y-2.5 max-h-[440px] overflow-y-auto pr-0.5">
                {customWordLists.map((list) => {
                  const assignedLabel =
                    list.childId === 'all'
                      ? 'All Kids'
                      : childrenList.find((c) => c.id === list.childId)?.name || 'Assigned Child';
                  const originLabel = list.createdBy === 'kid' ? 'Kid' : 'Parent';
                  const roundCount = Math.ceil(list.words.length / MINI_ROUND_SIZE);
                  return (
                    <div
                      key={list.id}
                      className={`p-3 rounded-xl border space-y-1.5 ${
                        editingListId === list.id
                          ? 'bg-[#FEF5DF]/60 dark:bg-[#2E2514]/75 border-[#E09114]'
                          : 'bg-[#FBFDF7] dark:bg-[#131E16] border-[#DCE5D5] dark:border-[#2D4234]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-display font-bold text-sm text-[#1C2B1E] dark:text-[#F2F7F0] truncate">
                            {list.title}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-[#516354] dark:text-[#A9BBA8] font-mono tabular-nums">
                            <span>{list.words.length}w</span>
                            {roundCount > 1 && (
                              <span className="text-[#2A7D4F] dark:text-[#4ADE80]">· {roundCount} rds</span>
                            )}
                            <span>· {assignedLabel}</span>
                            <span>· {originLabel}</span>
                            {list.testDate && (
                              <span className="inline-flex items-center gap-0.5 text-[#C27A0A] dark:text-[#F5B82E]">
                                · <Calendar className="w-3 h-3" /> {list.testDate}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <Tooltip content="Export CSV" align="right">
                            <button
                              type="button"
                              aria-label={`Export ${list.title} as CSV`}
                              onClick={() => {
                                asmrAudio.playWoodTap(1);
                                const slug =
                                  list.title
                                    .toLowerCase()
                                    .replace(/[^a-z0-9]+/g, '-')
                                    .replace(/^-|-$/g, '') || 'spelling-list';
                                triggerTextDownload(
                                  `${slug}.csv`,
                                  exportCustomListToCsv(list),
                                  'text/csv;charset=utf-8'
                                );
                              }}
                              className="w-7 h-7 rounded-lg text-[#516354] dark:text-[#A9BBA8] hover:text-[#1F6899] dark:hover:text-[#7DD3FC] flex items-center justify-center cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          </Tooltip>
                          <Tooltip content="Edit list" align="right">
                            <button
                              type="button"
                              aria-label={`Edit ${list.title}`}
                              onClick={() => startEditSchoolList(list)}
                              className="w-7 h-7 rounded-lg text-[#516354] dark:text-[#A9BBA8] hover:text-[#2A7D4F] dark:hover:text-[#4ADE80] flex items-center justify-center cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </Tooltip>
                          <Tooltip content="Delete list" align="right">
                            <button
                              type="button"
                              aria-label={`Delete ${list.title}`}
                              onClick={() => {
                                if (editingListId === list.id) resetSchoolListForm();
                                void deleteCustomWordList(list.id);
                              }}
                              className="w-7 h-7 rounded-lg text-[#7B8B7D] dark:text-[#8CA38D] hover:text-[#D95B43] dark:hover:text-[#F27E66] flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </Tooltip>
                        </div>
                      </div>
                      <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] line-clamp-1">
                        {list.words.map((w) => w.word).join(' · ')}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 3: REWARDS STORE & APPROVALS */}
      {activeTab === 'rewards' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="relative overflow-hidden lg:col-span-7 bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4">
            <SoftCardBackdrop variant="honey" intensity="subtle" />
            <div className="relative z-10 space-y-3.5">
            <div>
              <div className="flex items-center gap-1.5 text-[#1C2B1E] dark:text-[#F2F7F0]">
                <Gift className="w-4 h-4 text-[#E09114]" />
                <h3 className="font-display text-base font-bold">Family Real-World Rewards</h3>
              </div>
              <p className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">
                Custom prizes kids can redeem with earned Spelling Points.
              </p>
            </div>

            <form
              onSubmit={(e) => void handleAddReward(e)}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end pb-3.5 border-b border-[#EDF3E7] dark:border-[#24362A]"
            >
              <div className="sm:col-span-5">
                <label className="block text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
                  Reward Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={rewardTitle}
                  onChange={(e) => setRewardTitle(e.target.value)}
                  placeholder="e.g., Pick Sunday Pancake Toppings"
                  className="w-full px-3 py-1.5 rounded-lg bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-xs"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
                  Points
                </label>
                <input
                  type="number"
                  min={10}
                  max={100000}
                  step={10}
                  value={rewardCost}
                  onChange={(e) => setRewardCost(Number(e.target.value))}
                  className="w-full px-3 py-1.5 rounded-lg bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
                  Icon
                </label>
                <select
                  value={rewardIcon}
                  onChange={(e) => setRewardIcon(e.target.value as ParentRewardIcon)}
                  className="w-full px-2 py-1.5 rounded-lg bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-xs"
                >
                  <option value="star">Star</option>
                  <option value="slime">Slime</option>
                  <option value="kpop">K-Pop</option>
                  <option value="book">Story</option>
                  <option value="movie">Movie</option>
                  <option value="treat">Treat</option>
                  <option value="park">Outing</option>
                  <option value="craft">Craft</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1 px-3 py-1.5 min-h-[32px] rounded-lg bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
              <div className="sm:col-span-12 space-y-2">
                <input
                  type="text"
                  maxLength={200}
                  value={rewardDesc}
                  onChange={(e) => setRewardDesc(e.target.value)}
                  placeholder="Optional note shown in your child’s Rewards Vault"
                  className="w-full px-3 py-1.5 rounded-lg bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-xs"
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">Quick-fill:</span>
                  {[
                    {
                      label: 'DIY Slime Kit (250)',
                      title: 'Pick a New Slime Jar or DIY Slime Kit',
                      desc: 'Choose a fluffy, butter, or glitter slime jar—or make a custom batch at home!',
                      cost: 250,
                      icon: 'slime' as ParentRewardIcon,
                    },
                    {
                      label: 'K-Pop Photocards (300)',
                      title: 'K-Pop Photocard Pack or Mini Poster',
                      desc: 'Earn a real-world pack of K-Pop photocards, deco stickers, or a mini poster.',
                      cost: 300,
                      icon: 'kpop' as ParentRewardIcon,
                    },
                    {
                      label: 'K-Pop Album Goal (600)',
                      title: 'Special K-Pop Mini-Album or Merch Prize',
                      desc: 'Big spelling milestone reward for conquering Boss Stages and building daily streaks!',
                      cost: 600,
                      icon: 'kpop' as ParentRewardIcon,
                    },
                  ].map((idea) => (
                    <button
                      key={idea.label}
                      type="button"
                      onClick={() => {
                        setRewardTitle(idea.title);
                        setRewardDesc(idea.desc);
                        setRewardCost(idea.cost);
                        setRewardIcon(idea.icon);
                      }}
                      className="px-2 py-1 rounded-lg bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FEF5DF] dark:hover:bg-[#3A2E18] cursor-pointer"
                    >
                      + {idea.label}
                    </button>
                  ))}
                </div>
              </div>
            </form>

            <div className="divide-y divide-[#EDF3E7] dark:divide-[#24362A]">
              {customRewards.map((r) => (
                <div key={r.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm text-[#1C2B1E] dark:text-[#F2F7F0] truncate">
                      {r.title}
                    </div>
                    <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] truncate">
                      <span className="font-mono font-semibold text-[#C27A0A] dark:text-[#F5B82E] tabular-nums">
                        {r.costPoints} pts
                      </span>
                      {r.description ? ` · ${r.description}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${r.title}`}
                    onClick={() => void deleteParentReward(r.id)}
                    className="w-7 h-7 rounded-lg text-[#7B8B7D] dark:text-[#8CA38D] hover:text-[#D95B43] dark:hover:text-[#F27E66] hover:bg-[#FCECE8] dark:hover:bg-[#44231E] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            </div>
          </div>

          <div className="relative overflow-hidden lg:col-span-5 bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4 space-y-3">
            <SoftCardBackdrop variant="bouquet" intensity="subtle" />
            <div className="relative z-10">
              <h3 className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                Pending Requests ({pendingClaims.length})
              </h3>
              <p className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">
                Approve when delivered, or refund points back to your child.
              </p>
            </div>

            {pendingClaims.length === 0 ? (
              <p className="relative z-10 py-4 px-3.5 text-xs text-[#516354] dark:text-[#A9BBA8] bg-[#FBFDF7]/90 dark:bg-[#131E16]/90 rounded-xl border border-[#EDF3E7] dark:border-[#24362A]">
                No pending requests right now. Redeemed family rewards appear here for approval.
              </p>
            ) : (
              <div className="relative z-10 space-y-2.5">
                {pendingClaims.map((claim) => (
                  <div
                    key={claim.id}
                    className="p-3 rounded-xl bg-[#FEF5DF]/60 dark:bg-[#2E2514]/75 border border-[#EFE0B8] dark:border-[#5A461C] space-y-2.5"
                  >
                    <div>
                      <div className="text-[11px] font-semibold text-[#8A5A0A] dark:text-[#FDE68A]">
                        {claim.childName} · {claim.costPoints} pts
                      </div>
                      <div className="font-display text-sm font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                        {claim.rewardTitle}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void resolveRewardClaim(claim.id, 'approved')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void resolveRewardClaim(claim.id, 'refunded')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8] text-xs font-semibold hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D] cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Refund</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 4: ACCOUNT, SECURITY & OFFICIAL LIST INFO */}
      {activeTab === 'settings' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Unified Account & Security Card */}
          <div className="relative overflow-hidden lg:col-span-5 bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4">
            <SoftCardBackdrop variant="botanical" intensity="subtle" />
            <div className="relative z-10 divide-y divide-[#EDF3E7] dark:divide-[#24362A]">
            <form onSubmit={(e) => void handleSaveParentName(e)} className="pb-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  Parent Account Name
                </h3>
                <HelpTip
                  align="right"
                  text="Shown in the Family Accounts switcher and synced to your Google account."
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={80}
                  value={parentNameDraft}
                  onChange={(e) => setParentNameDraft(e.target.value)}
                  placeholder="e.g., Mom & Dad"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-xs"
                />
                <button
                  type="submit"
                  disabled={!parentNameDraft.trim()}
                  className="px-3.5 py-2 rounded-xl bg-[#1C2B1E] text-white dark:bg-[#F5B82E] dark:text-[#1C2B1E] text-xs font-semibold disabled:opacity-45 cursor-pointer whitespace-nowrap"
                >
                  Save
                </button>
              </div>
              {parentNameSaved && (
                <div className="text-xs font-medium text-[#2A7D4F] dark:text-[#4ADE80]">
                  Parent name saved.
                </div>
              )}
            </form>

            <form onSubmit={(e) => void handleSavePin(e)} className="pt-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[#1C2B1E] dark:text-[#F2F7F0]">
                  <KeyRound className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
                  <h3 className="font-display text-sm font-bold">Parent Gate PIN</h3>
                </div>
                <HelpTip
                  align="right"
                  text="4-digit code to unlock Parent Hub from Kid Mode."
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinDraft}
                  onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  className="w-28 px-3 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] font-mono text-sm tracking-widest text-center"
                />
                <button
                  type="submit"
                  disabled={pinDraft.length !== 4}
                  className="px-4 py-2 rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] disabled:opacity-45 cursor-pointer"
                >
                  Save PIN
                </button>
              </div>
              {pinSavedMsg && (
                <div className="text-xs font-medium text-[#2A7D4F] dark:text-[#4ADE80]">
                  PIN updated and synced.
                </div>
              )}
            </form>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4 space-y-2">
              <SoftCardBackdrop variant="sky" intensity="subtle" />
              <h3 className="relative z-10 font-display text-sm font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                About the Word List &amp; Official Sources
              </h3>
              <p className="relative z-10 text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                {OFFICIAL_LIST_INFO ? (
                  <>
                    MeadowBee includes the official {OFFICIAL_LIST_INFO.year}{' '}
                    <em>Words of the Champions</em> list ({OFFICIAL_LIST_INFO.count.toLocaleString()}{' '}
                    words across One, Two, and Three Bee). Any custom edits you save on Word Bank cards
                    sync to your parent account.
                  </>
                ) : (
                  <>
                    MeadowBee currently shows {TOTAL_WORD_COUNT} curated practice words (
                    {HIDDEN_GENERATED_WORD_COUNT.toLocaleString()} unverified auto-generated entries
                    hidden). Sign in with Google to unlock the official Words of the Champions list.
                  </>
                )}
              </p>
              <div className="relative z-10 flex flex-wrap items-center gap-4 pt-1">
                <a
                  href="https://spellingbee.com/resources"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1F6899] dark:text-[#7DD3FC] hover:underline"
                >
                  <span>Scripps study resources</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <a
                  href="https://unabridged.merriam-webster.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1F6899] dark:text-[#7DD3FC] hover:underline"
                >
                  <span>Merriam-Webster Unabridged</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            <PWAInstallButton variant="card" />
          </div>
        </section>
      )}

      {patternPrintSheet && (
        <PrintSheetModal
          title={patternPrintSheet.title}
          subtitle={patternPrintSheet.subtitle}
          words={patternPrintSheet.words}
          childName={isTogetherMode ? 'All Kids' : inspectedChild.name}
          onClose={() => setPatternPrintSheet(null)}
        />
      )}
    </div>
  );
};
