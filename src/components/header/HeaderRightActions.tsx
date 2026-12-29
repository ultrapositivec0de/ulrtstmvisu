import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronDown,
  Sun,
  Moon,
  Palette,
  Layers,
  FileDown,
  FilePlus,
  Save,
  CheckCircle,
  FileUp,
  Download,
  Settings,
  Rocket,
  List as ListIcon,
  FolderOpen,
  Languages,
  Check
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { IconButton } from '../common/IconButton';
import { ShieldUserIcon } from '../common/ShieldUserIcon';
import { AVAILABLE_LANGUAGES, detectDeviceLanguage } from '../../locales';
import { useEditorStore } from '../../store';
import { ThemeSwatchGrid } from '../theme/ThemeSwatchGrid';
import { parseMarkdownDocument } from '../../utils/yamlFrontmatter';
import { loadKeysModal, loadSettingsModal, loadPublishModal } from '../modals/modalLoaders';

interface HeaderRightActionsProps {
  isHeaderCompact: boolean;
  isMobileLayout: boolean;
  activeView: string;
  editorMode: string;
  lang: string;
  setLang: (lang: string) => void;
  showLangMenu: boolean;
  setShowLangMenu: (show: boolean) => void;
  isDarkMode: boolean;
  setIsDarkMode: (dark: boolean) => void;
  setThemeColor?: (color: string) => void;
  performanceMode: boolean;
  showMobileTools1: boolean;
  setShowMobileTools1: (open: boolean) => void;
  showMobileTools2: boolean;
  setShowMobileTools2: (open: boolean) => void;
  setShowMobileToolsOpen: (open: boolean) => void;
  setShowNotificationList: (show: boolean) => void;
  setActiveModal: (modal: any) => void;
  setSettingsTab: (tab: any) => void;
  downloadFile: () => void;
  saveDraft: () => void;
  isPwaInstalled: boolean;
  handleInstallPwa: () => void;
  isTauriEnv: () => boolean;
  isNeutralinoEnv: () => boolean;
  editorRef: React.RefObject<any>;
  wysiwygRef: React.RefObject<any>;
  isSyncingRef: React.MutableRefObject<boolean>;
  getMarked: () => any;
  setContent: (content: string) => void;
  setPubTitle: (t: string) => void;
  setPubTags: (t: string) => void;
  setCurrentDraftId: (id: string | null) => void;
  confirmDialog: (options: any) => Promise<boolean>;
  updateWysiwygEmptyStatus: (ref: any) => void;
  editingPermlink?: string | null;
  setEditingPermlink?: (p: string | null) => void;
  setEditingOriginalTitle?: (t: string | null) => void;
  setIsPubTitleManuallyEdited?: (v: boolean) => void;
  setAllowTitleChangeInEdit?: (v: boolean) => void;
  setBeneficiaries?: (b: any[]) => void;
  notify?: (msg: string, type?: any) => void;
  t: (key: any) => string;
}

export const HeaderRightActions: React.FC<HeaderRightActionsProps> = ({
  isHeaderCompact,
  isMobileLayout,
  activeView,
  editorMode,
  lang,
  setLang,
  showLangMenu,
  setShowLangMenu,
  isDarkMode,
  setIsDarkMode,
  setThemeColor,
  performanceMode,
  showMobileTools1,
  setShowMobileTools1,
  showMobileTools2,
  setShowMobileTools2,
  setShowMobileToolsOpen,
  setShowNotificationList,
  setActiveModal,
  setSettingsTab,
  downloadFile,
  saveDraft,
  isPwaInstalled,
  handleInstallPwa,
  isTauriEnv,
  isNeutralinoEnv,
  editorRef,
  wysiwygRef,
  isSyncingRef,
  getMarked,
  setContent,
  setPubTitle,
  setPubTags,
  setCurrentDraftId,
  confirmDialog,
  updateWysiwygEmptyStatus,
  editingPermlink,
  setEditingPermlink,
  setEditingOriginalTitle,
  setIsPubTitleManuallyEdited,
  setAllowTitleChangeInEdit,
  setBeneficiaries,
  notify,
  t
}) => {
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const langMode = useEditorStore((s) => s.langMode);
  const detectedLang = detectDeviceLanguage(
    undefined,
    AVAILABLE_LANGUAGES.map((l) => l.code),
  ).lang;

  useEffect(() => {
    const handleOutside = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && !target.closest('.theme-menu-container')) {
        setShowThemeMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowThemeMenu(false);
        setShowLangMenu(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [setShowLangMenu]);

  return (
    <>
      <div className="h-4 w-px bg-[var(--border-color)] hidden min-[400px]:block shrink-0" />

      <div className="flex items-center bg-[var(--bg-card)]/30 p-0.5 rounded-xl border border-subtle-token shrink-0">
        <div className="relative shrink-0 theme-menu-container">
          <button
            id="header-theme-toggle-btn"
            data-tour="settings-themes"
            type="button"
            aria-expanded={showThemeMenu}
            aria-haspopup="dialog"
            aria-label={t('theme')}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              const nextState = !showThemeMenu;
              setShowThemeMenu(nextState);
              if (nextState) {
                setShowLangMenu(false);
                setShowMobileToolsOpen(false);
                setShowMobileTools1(false);
                setShowMobileTools2(false);
                setShowNotificationList(false);
              }
            }}
            className={cn(
              "size-7 min-[400px]:size-8 sm:w-auto sm:h-8 sm:px-1.5 rounded-lg transition-all shrink-0 flex items-center justify-center gap-1 cursor-pointer",
              showThemeMenu
                ? "text-[var(--accent)] bg-[rgb(var(--accent-color)/0.12)]"
                : "text-muted-token hover:text-primary"
            )}
            title={t('theme')}
          >
            {isDarkMode ? (
              <Sun className="shrink-0" style={{ width: 'var(--header-icon-size, 18px)', height: 'var(--header-icon-size, 18px)' }} />
            ) : (
              <Moon className="shrink-0" style={{ width: 'var(--header-icon-size, 18px)', height: 'var(--header-icon-size, 18px)' }} />
            )}
            <ChevronDown size={10} className={cn("hidden sm:inline transition-transform opacity-70", showThemeMenu && "rotate-180")} />
          </button>

          <AnimatePresence>
            {showThemeMenu && (
              <motion.div
                key="header-theme-popover"
                initial={performanceMode ? false : { opacity: 0, y: 6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={performanceMode ? undefined : { opacity: 0, y: 6, scale: 0.96 }}
                transition={{ duration: performanceMode ? 0 : 0.15 }}
                className="fixed top-[calc(var(--header-height,3.5rem)+env(safe-area-inset-top,0px)+0.5rem)] left-2 right-2 sm:absolute sm:top-full sm:left-auto sm:right-0 sm:mt-2 sm:w-[310px] max-w-[calc(100vw-1rem)] max-h-[75vh] overflow-y-auto overscroll-contain custom-scrollbar bg-[var(--modal-bg)] border border-[var(--modal-border)] rounded-2xl shadow-2xl p-3 z-[250] space-y-3 mx-auto sm:mx-0"
              >
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--border-subtle)]">
                  <span className="text-xs font-bold text-[var(--text-main)] flex items-center gap-1.5 min-w-0 truncate">
                    <Palette size={14} className="text-[var(--accent)] shrink-0" />
                    <span className="truncate">{t('appearance')}</span>
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setIsDarkMode(!isDarkMode)}
                      className="p-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)]/70 hover:bg-[var(--bg-card-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
                      title={t('theme')}
                      aria-label={t('theme')}
                    >
                      {isDarkMode ? <Sun size={13} /> : <Moon size={13} />}
                    </button>
                    <button
                      type="button"
                      onPointerEnter={() => { void loadSettingsModal(); }}
                      onFocus={() => { void loadSettingsModal(); }}
                      onClick={() => {
                        setShowThemeMenu(false);
                        setSettingsTab('general');
                        setActiveModal('settings');
                      }}
                      className="text-[10px] font-bold text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      {t('settings')}
                    </button>
                  </div>
                </div>
                <ThemeSwatchGrid
                  compact
                  onSelectTheme={(item) => {
                    setThemeColor?.(item.recommendedAccent);
                  }}
                  t={t}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="hidden sm:block h-4 w-px bg-[var(--border-subtle)] mx-0.5 sm:mx-1 shrink-0" />
        <div className="hidden sm:block relative shrink-0 lang-menu-container">
          <button
            id="header-language-toggle-btn"
            type="button"
            aria-expanded={showLangMenu}
            aria-haspopup="menu"
            aria-label={t('language')}
            title={t('language')}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              const nextState = !showLangMenu;
              setShowLangMenu(nextState);
              if (nextState) {
                setShowThemeMenu(false);
                setShowMobileToolsOpen(false);
                setShowMobileTools1(false);
                setShowMobileTools2(false);
                setShowNotificationList(false);
              }
            }}
            className={cn(
              "h-8 px-2 rounded-lg text-[10px] font-black uppercase transition-all flex items-center justify-center gap-1 cursor-pointer shrink-0",
              showLangMenu
                ? "text-[var(--accent)] bg-[rgb(var(--accent-color)/0.12)]"
                : "text-muted-token hover:text-primary"
            )}
          >
            <span>{lang}</span>
            <ChevronDown size={9} className={cn("transition-transform opacity-70", showLangMenu && "rotate-180")} />
          </button>

          <AnimatePresence>
            {showLangMenu && (
              <motion.div
                key="header-language-panel"
                initial={performanceMode ? false : { opacity: 0, y: 6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={performanceMode ? undefined : { opacity: 0, y: 6, scale: 0.96 }}
                transition={{ duration: performanceMode ? 0 : 0.15 }}
                className="fixed top-[calc(var(--header-height,3.5rem)+env(safe-area-inset-top,0px)+0.5rem)] left-2 right-2 sm:absolute sm:top-full sm:left-auto sm:right-0 sm:mt-2 sm:min-w-[215px] max-w-[calc(100vw-1rem)] bg-[var(--modal-bg)] border border-[var(--modal-border)] rounded-2xl shadow-2xl overflow-hidden z-[250] mx-auto sm:mx-0"
              >
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setLang('auto');
                    setShowLangMenu(false);
                  }}
                  className={cn(
                    "flex items-center justify-between w-full text-left px-3 py-2.5 text-[11px] font-bold transition-colors border-b border-[var(--border-subtle)] gap-2 cursor-pointer",
                    langMode === 'auto'
                      ? "bg-[rgb(var(--accent-color)/0.15)] text-[var(--accent)]"
                      : "text-muted-token hover:text-primary hover:surface-card-hover"
                  )}
                >
                  <span className="flex items-center gap-1.5 min-w-0 truncate">
                    <Languages size={13} className="shrink-0" />
                    <span className="truncate">{t('languageAutoOption')}</span>
                  </span>
                  <span className="text-[10px] font-mono uppercase opacity-80 shrink-0 flex items-center gap-1">
                    {detectedLang}
                    {langMode === 'auto' && <Check size={12} />}
                  </span>
                </button>
                {AVAILABLE_LANGUAGES.map((item, idx) => {
                  const isManualSelected = langMode === 'manual' && lang === item.code;
                  return (
                    <button
                      key={`header-lang-${item.code}-${idx}`}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setLang(item.code);
                        setShowLangMenu(false);
                      }}
                      className={cn(
                        "flex items-center justify-between w-full text-left px-3 py-2 text-[11px] font-black uppercase transition-colors border-b last:border-0 border-subtle-token gap-2 cursor-pointer",
                        isManualSelected
                          ? "bg-[rgb(var(--accent-color)/0.15)] text-cyan-400"
                          : lang === item.code
                            ? "bg-[rgb(var(--accent-color)/0.06)] text-primary"
                            : "text-muted-token hover:text-primary hover:surface-card-hover"
                      )}
                    >
                      <span className="flex items-center gap-1.5">
                        {item.flag && <span className="text-xs leading-none">{item.flag}</span>}
                        <span>{item.label}</span>
                      </span>
                      <span className="text-[10px] font-normal normal-case opacity-75 flex items-center gap-1">
                        <span>{item.nativeName}</span>
                        {isManualSelected && <Check size={12} className="text-cyan-400 shrink-0" />}
                      </span>
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Tools Popover / Bar */}
      <div className="relative shrink-0 z-50 mobile-tools-container">
        <button
          id="mobile-tools-layers-btn"
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            const nextState = !showMobileTools1;
            setShowMobileTools1(nextState);
            if (nextState) {
              setShowMobileTools2(false);
              setShowMobileToolsOpen(false);
              setShowNotificationList(false);
              setShowLangMenu(false);
            }
          }}
          className={cn("flex items-center justify-center bg-[var(--bg-card)]/30 rounded-xl border border-subtle-token text-muted-token hover:text-primary hover:bg-[var(--bg-card-hover)]/50 transition-all size-8 sm:size-9", !isHeaderCompact && "hidden")}
          title={t('tools')}
        >
          <Layers className="shrink-0" style={{ width: 'var(--header-icon-size, 18px)', height: 'var(--header-icon-size, 18px)' }} />
        </button>
        <div className={cn(
          isHeaderCompact
            ? cn(
                "absolute top-full right-0 mt-2 bg-[var(--modal-bg)] border border-[var(--border-color)] p-2 rounded-xl shadow-2xl min-w-max max-w-[calc(100vw-1rem)] flex-col items-center gap-1.5 z-50",
                showMobileTools1 ? "flex" : "hidden"
              )
            : "flex flex-row items-center gap-0.5 bg-[var(--bg-card)]/30 border border-subtle-token p-0.5 rounded-xl static shadow-none mt-0 z-10"
        )}>
          <IconButton icon={Layers} onClick={() => { setActiveModal('splitPost'); setShowMobileTools1(false); }} title={t('splitPost')} className="shrink-0 size-8 sm:size-9" />
          <IconButton icon={ListIcon} onClick={() => { setActiveModal('queue'); setShowMobileTools1(false); }} title={t('queue')} className="shrink-0 size-8 sm:size-9" />
          <IconButton icon={FolderOpen} onClick={() => { setActiveModal('drafts'); setShowMobileTools1(false); }} title={t('drafts')} className="shrink-0 size-8 sm:size-9" />
          <div className={cn("shrink-0 bg-[var(--border-subtle)]", isHeaderCompact ? "w-full h-px my-0.5" : "w-px h-5 mx-0.5")} />
          <label className="size-8 sm:size-9 bg-[rgb(var(--accent-color)/0.1)] border border-[rgb(var(--accent-color)/0.3)] text-cyan-400 hover:bg-[rgb(var(--accent-color)/0.2)] rounded-lg transition-colors cursor-pointer shrink-0 flex items-center justify-center shadow-sm" title={t('importMd')}>
            <FileDown className="shrink-0" style={{ width: 'var(--header-icon-size, 18px)', height: 'var(--header-icon-size, 18px)' }} />
            <input type="file" accept=".md,.txt,.markdown,text/markdown,text/plain" className="hidden" onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                const reader = new FileReader();
                reader.onload = (ev) => {
                  const rawText = (ev.target?.result as string) || '';
                  const parsed = parseMarkdownDocument(rawText);
                  const currentContent = useEditorStore.getState().content;
                  const importedBody = parsed.body;
                  const newContent = currentContent ? currentContent + '\n\n' + importedBody : importedBody;

                  if (!currentContent.trim()) {
                    const fallbackTitle = f.name.replace(/\.[^/.]+$/, '');
                    if (parsed.meta.title) {
                      setPubTitle(parsed.meta.title);
                      setIsPubTitleManuallyEdited?.(true);
                    } else if (parsed.hasFrontmatter && fallbackTitle) {
                      setPubTitle(fallbackTitle);
                    }
                    if (parsed.meta.tags && parsed.meta.tags.length > 0) {
                      setPubTags(parsed.meta.tags.join(' '));
                    }
                    if (parsed.meta.beneficiaries && parsed.meta.beneficiaries.length > 0 && setBeneficiaries) {
                      setBeneficiaries(parsed.meta.beneficiaries);
                    }
                  } else {
                    if (parsed.meta.tags && parsed.meta.tags.length > 0) {
                      setPubTags(parsed.meta.tags.join(' '));
                    }
                    if (parsed.meta.title) {
                      setPubTitle(parsed.meta.title);
                      setIsPubTitleManuallyEdited?.(true);
                    }
                    if (parsed.meta.beneficiaries && parsed.meta.beneficiaries.length > 0 && setBeneficiaries) {
                      setBeneficiaries(parsed.meta.beneficiaries);
                    }
                  }

                  if (parsed.hasFrontmatter || (parsed.meta.tags && parsed.meta.tags.length > 0)) {
                    notify?.(t('frontmatterImportedNotify'), 'success');
                  }

                  useEditorStore.setState({ content: newContent });

                  if (editorMode === 'markdown' && editorRef.current) {
                    editorRef.current.value = newContent;
                    editorRef.current.dispatchEvent(new Event('input', { bubbles: true }));
                  } else if (editorMode === 'visual') {
                    setContent(newContent);
                    if (wysiwygRef.current) {
                      isSyncingRef.current = true;
                      const m = getMarked();
                      if (m) {
                        m.parse(newContent).then((parsedHtml: any) => {
                          if (wysiwygRef.current) {
                            wysiwygRef.current.innerHTML = parsedHtml;
                          }
                          isSyncingRef.current = false;
                        });
                      } else {
                        isSyncingRef.current = false;
                      }
                    }
                  } else {
                    setContent(newContent);
                  }

                  setShowMobileTools1(false);
                  e.target.value = '';
                };
                reader.readAsText(f);
              }
            }} />
          </label>
          <IconButton icon={FileUp} onClick={() => { downloadFile(); setShowMobileTools1(false); }} title={t('exportMd')} className="shrink-0 size-8 sm:size-9 text-muted-token hover:text-cyan-400" />
          {isHeaderCompact && !isPwaInstalled && !isTauriEnv() && !isNeutralinoEnv() && (
            <>
              <div className="shrink-0 bg-[var(--border-subtle)] w-full h-px my-0.5" />
              <button
                type="button"
                onClick={() => {
                  setShowMobileTools1(false);
                  handleInstallPwa();
                }}
                title={t('installApp')}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[rgb(var(--accent-color)/0.12)] border border-[rgb(var(--accent-color)/0.35)] text-cyan-400 hover:bg-[rgb(var(--accent-color)/0.2)] flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase transition-colors cursor-pointer"
              >
                <Download className="shrink-0" size={14} />
                <span>{t('installApp')}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Files / Draft Actions Popover / Bar */}
      <div className="relative shrink-0 z-40 mobile-tools-container">
        <button
          id="mobile-tools-files-btn"
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            const nextState = !showMobileTools2;
            setShowMobileTools2(nextState);
            if (nextState) {
              setShowMobileTools1(false);
              setShowMobileToolsOpen(false);
              setShowNotificationList(false);
              setShowLangMenu(false);
            }
          }}
          className={cn("flex items-center justify-center bg-[var(--bg-card)]/30 rounded-xl border border-subtle-token text-muted-token hover:text-primary hover:bg-[var(--bg-card-hover)]/50 transition-all size-8 sm:size-9", !isHeaderCompact && "hidden")}
          title={t('files')}
        >
          <FilePlus className="shrink-0" style={{ width: 'var(--header-icon-size, 18px)', height: 'var(--header-icon-size, 18px)' }} />
        </button>
        <div className={cn(
          isHeaderCompact
            ? cn(
                "absolute top-full right-0 mt-2 bg-[var(--modal-bg)] border border-[var(--border-color)] p-2 rounded-xl shadow-2xl min-w-max max-w-[calc(100vw-1rem)] flex-col items-stretch gap-1.5 z-40",
                showMobileTools2 ? "flex" : "hidden"
              )
            : "flex flex-row items-center gap-0.5 bg-[var(--bg-card)]/30 border border-subtle-token p-0.5 rounded-xl static shadow-none mt-0 z-10"
        )}>
          <IconButton
            icon={FilePlus}
            onClick={async () => {
              setShowMobileTools2(false);
              if (useEditorStore.getState().content.trim() !== '') {
                const saveFirst = await confirmDialog(t('saveDraftBeforeNew'));
                if (saveFirst) saveDraft();
                else if (!await confirmDialog(t('confirmNewPost'))) return;
              }
              const wasEditing = Boolean(editingPermlink);
              setPubTitle(''); setContent(''); setPubTags(''); setCurrentDraftId(null);
              setEditingPermlink?.(null);
              setEditingOriginalTitle?.(null);
              setIsPubTitleManuallyEdited?.(false);
              setAllowTitleChangeInEdit?.(false);
              if (wasEditing) {
                notify?.(t('editModeExitedNotify'), 'info');
              }
              localStorage.removeItem('steem_autosave_temp_visual_html');
              if (wysiwygRef.current) {
                wysiwygRef.current.innerHTML = '<p><br></p>';
                updateWysiwygEmptyStatus(wysiwygRef.current);
              }
            }}
            title={t('newPost')}
            className="shrink-0 size-8 sm:size-9 flex mx-auto"
          />
          <div className={cn("shrink-0 bg-[var(--border-subtle)]", isHeaderCompact ? "w-full h-px my-0.5" : "w-px h-5 mx-0.5")} />
          <div className="flex flex-row items-center surface-sidebar border border-token rounded-lg overflow-hidden shrink-0">
            <button onClick={() => { saveDraft(); setShowMobileTools2(false); }} className="px-2 py-1.5 hover:surface-card text-secondary border-r border-token flex items-center justify-center gap-1 text-[10px] font-bold uppercase transition-colors" title={t('saveDraft')}>
              <Save className="shrink-0" style={{ width: 'var(--header-icon-size, 18px)', height: 'var(--header-icon-size, 18px)' }} />
              <span className={cn(isHeaderCompact ? "inline" : "hidden")}>{t('saveDraft')}</span>
            </button>
            <button onClick={() => { saveDraft(); setShowMobileTools2(false); }} className="px-2 py-1.5 flex items-center justify-center transition-colors hover:bg-[rgb(var(--accent-color)/0.1)] text-[rgb(var(--accent-color))] hover:text-[rgb(var(--accent-color))]" title={t('ready')}>
              <CheckCircle className="shrink-0" style={{ width: 'var(--header-icon-size, 18px)', height: 'var(--header-icon-size, 18px)' }} />
            </button>
          </div>
        </div>
      </div>

      <div className="h-6 w-px bg-[var(--border-color)] mx-0.5 hidden min-[400px]:block shrink-0" />

      <div className="flex items-center gap-0.5 sm:gap-1 bg-[var(--bg-card)]/30 p-0.5 sm:p-1 rounded-xl border border-subtle-token shrink-0">
        {!isPwaInstalled && !isTauriEnv() && !isNeutralinoEnv() && (
          <IconButton
            icon={Download}
            onClick={handleInstallPwa}
            title={t('installApp')}
            className={cn("shrink-0 size-8 text-cyan-400 bg-[rgb(var(--accent-color)/0.12)] border border-[rgb(var(--accent-color)/0.35)] hover:bg-[rgb(var(--accent-color)/0.2)] active:scale-95 transition-transform", isHeaderCompact ? "hidden" : "flex")}
          />
        )}
        <IconButton
          icon={ShieldUserIcon}
          onPointerEnter={() => { void loadKeysModal(); }}
          onFocus={() => { void loadKeysModal(); }}
          onClick={() => setActiveModal('keys')}
          title={t('keys')}
          className="shrink-0 max-[399px]:!min-w-7 max-[399px]:!min-h-7 max-[399px]:size-7 size-8 flex"
        />
        <IconButton
          icon={Settings}
          onPointerEnter={() => { void loadSettingsModal(); }}
          onFocus={() => { void loadSettingsModal(); }}
          onClick={() => { setSettingsTab('general'); setActiveModal('settings'); }}
          title={t('settings')}
          className={cn("shrink-0 size-8", isMobileLayout ? "hidden" : "flex")}
        />

        {activeView === 'editor' && (
          <IconButton
            data-tour="publish-preflight"
            icon={Rocket}
            onPointerEnter={() => { void loadPublishModal(); }}
            onFocus={() => { void loadPublishModal(); }}
            onClick={() => setActiveModal('publish')}
            title={t('publish')}
            className={cn("shrink-0 max-[399px]:!min-w-7 max-[399px]:!min-h-7 max-[399px]:size-7 size-8 bg-cyan-600 text-on-accent hover:bg-cyan-500 border border-cyan-500/30 transition-all", performanceMode ? "shadow-none" : "shadow-lg shadow-cyan-500/30 hover:scale-105 active:scale-95")}
          />
        )}
      </div>
    </>
  );
};
