import { useEffect } from 'react';
import { useEditorStore } from '../store';
import { useAppUIStore, type SettingsTab } from '../stores/useAppUIStore';
import { useModalStore } from '../stores/useModalStore';
import { usePerformanceStore } from '../stores/usePerformanceStore';
import { useEditorUiStore, type TargetReaderPost } from '../stores/useEditorUiStore';

export interface UseWorkspaceEditorStateParams {
  authType: string;
  selectedVaultUser: string;
  username: string;
  storageKeyUsers: string;
}

export interface WorkspaceEditorState {
  splitWords: number;
  setSplitWords: React.Dispatch<React.SetStateAction<number>>;
  performanceMode: boolean;
  setPerformanceMode: React.Dispatch<React.SetStateAction<boolean>>;
  activeMobileTab: 'editor' | 'preview';
  setActiveMobileTab: React.Dispatch<React.SetStateAction<'editor' | 'preview'>>;
  isEditorFocused: boolean;
  setIsEditorFocused: React.Dispatch<React.SetStateAction<boolean>>;
  isMiniGalleryOpen: boolean;
  setIsMiniGalleryOpen: React.Dispatch<React.SetStateAction<boolean>>;
  justInsertedUrl: string | null;
  setJustInsertedUrl: React.Dispatch<React.SetStateAction<string | null>>;
  onDemandSyncEnabled: boolean;
  setOnDemandSyncEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  syncScrollEnabled: boolean;
  setSyncScrollEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  isLivePreviewEnabled: boolean;
  setIsLivePreviewEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  toggleLivePreview: () => void;
  settingsTab: SettingsTab;
  setSettingsTab: React.Dispatch<React.SetStateAction<SettingsTab>>;
  mentions: string[];
  setMentions: React.Dispatch<React.SetStateAction<string[]>>;
  newMention: string;
  setNewMention: React.Dispatch<React.SetStateAction<string>>;
  currentUser: string;
  targetReaderPost: TargetReaderPost | null;
  setTargetReaderPost: React.Dispatch<React.SetStateAction<TargetReaderPost | null>>;
  editingPermlink: string | null;
  setEditingPermlink: (permlink: string | null) => void;
  editingOriginalTitle: string | null;
  setEditingOriginalTitle: (title: string | null) => void;
  isSMenuOpen: boolean;
  setIsSMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  beautifyEnabled: boolean;
  setBeautifyEnabled: React.Dispatch<React.SetStateAction<boolean>>;
}

export function useWorkspaceEditorState({
  authType,
  selectedVaultUser,
  username,
}: UseWorkspaceEditorStateParams): WorkspaceEditorState {
  const splitWords = useEditorUiStore((s) => s.splitWords);
  const setSplitWords = useEditorUiStore((s) => s.setSplitWords);
  const performanceMode = usePerformanceStore((s) => s.performanceMode);
  const setPerformanceMode = usePerformanceStore((s) => s.setPerformanceMode);
  const activeMobileTab = useEditorUiStore((s) => s.activeMobileTab);
  const setActiveMobileTab = useEditorUiStore((s) => s.setActiveMobileTab);
  const isEditorFocused = useEditorUiStore((s) => s.isEditorFocused);
  const setIsEditorFocused = useEditorUiStore((s) => s.setIsEditorFocused);
  const isMiniGalleryOpen = useEditorUiStore((s) => s.isMiniGalleryOpen);
  const setIsMiniGalleryOpen = useEditorUiStore((s) => s.setIsMiniGalleryOpen);
  const justInsertedUrl = useEditorUiStore((s) => s.justInsertedUrl);
  const setJustInsertedUrl = useEditorUiStore((s) => s.setJustInsertedUrl);
  const onDemandSyncEnabled = useEditorUiStore((s) => s.onDemandSyncEnabled);
  const setOnDemandSyncEnabled = useEditorUiStore((s) => s.setOnDemandSyncEnabled);

  const syncScrollEnabled = useEditorStore((s) => s.syncScrollEnabled);
  const setSyncScrollEnabled = useEditorStore((s) => s.setSyncScrollEnabled);
  const isLivePreviewEnabled = useEditorStore((s) => s.isLivePreviewEnabled);
  const setIsLivePreviewEnabled = useEditorStore((s) => s.setIsLivePreviewEnabled);
  const toggleLivePreview = useEditorStore((s) => s.toggleLivePreview);
  const beautifyEnabled = useEditorStore((s) => s.beautifyEnabled);
  const setBeautifyEnabled = useEditorStore((s) => s.setBeautifyEnabled);

  const settingsTab = useAppUIStore((s) => s.settingsTab);
  const setSettingsTab = useAppUIStore((s) => s.setSettingsTab);

  const isSMenuOpen = useModalStore((s) => s.isSMenuOpen);
  const setIsSMenuOpen = useModalStore((s) => s.setIsSMenuOpen);

  const mentions = useEditorUiStore((s) => s.mentions);
  const setMentions = useEditorUiStore((s) => s.setMentions);
  const newMention = useEditorUiStore((s) => s.newMention);
  const setNewMention = useEditorUiStore((s) => s.setNewMention);
  const currentUser = authType === 'VAULT' ? (selectedVaultUser || username) : username;

  useEffect(() => {
    if (username) {
      localStorage.setItem('steem_username', username);
    } else {
      localStorage.removeItem('steem_username');
    }
  }, [username]);

  const targetReaderPost = useEditorUiStore((s) => s.targetReaderPost);
  const setTargetReaderPost = useEditorUiStore((s) => s.setTargetReaderPost);
  const editingPermlink = useEditorStore((s) => s.editingPermlink);
  const setEditingPermlink = useEditorStore((s) => s.setEditingPermlink);
  const editingOriginalTitle = useEditorStore((s) => s.editingOriginalTitle);
  const setEditingOriginalTitle = useEditorStore((s) => s.setEditingOriginalTitle);

  return {
    splitWords,
    setSplitWords,
    performanceMode,
    setPerformanceMode,
    activeMobileTab,
    setActiveMobileTab,
    isEditorFocused,
    setIsEditorFocused,
    isMiniGalleryOpen,
    setIsMiniGalleryOpen,
    justInsertedUrl,
    setJustInsertedUrl,
    onDemandSyncEnabled,
    setOnDemandSyncEnabled,
    syncScrollEnabled,
    setSyncScrollEnabled,
    isLivePreviewEnabled,
    setIsLivePreviewEnabled,
    toggleLivePreview,
    settingsTab,
    setSettingsTab,
    mentions,
    setMentions,
    newMention,
    setNewMention,
    currentUser,
    targetReaderPost,
    setTargetReaderPost,
    editingPermlink,
    setEditingPermlink,
    editingOriginalTitle,
    setEditingOriginalTitle,
    isSMenuOpen,
    setIsSMenuOpen,
    beautifyEnabled,
    setBeautifyEnabled,
  };
}
