import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, Sun, Moon, Palette, Languages, Check } from 'lucide-react';
import { cn } from '../../lib/utils';
import { AVAILABLE_LANGUAGES, detectDeviceLanguage } from '../../locales';
import { useEditorStore } from '../../store';
import { ThemeSwatchGrid } from '../theme/ThemeSwatchGrid';
import { loadSettingsModal } from '../modals/modalLoaders';
import type { ModalType } from '../../store/modalStore';
import type { SettingsTab } from '../../store/appUIStore';
import type { TranslationKey } from '../../locales';

interface HeaderThemeAndLangMenusProps {
  lang: string;
  setLang: (lang: string) => void;
  showLangMenu: boolean;
  setShowLangMenu: (show: boolean) => void;
  isDarkMode: boolean;
  setIsDarkMode: (dark: boolean) => void;
  setThemeColor?: (color: string) => void;
  performanceMode: boolean;
  setShowMobileTools1: (open: boolean) => void;
  setShowMobileTools2: (open: boolean) => void;
  setShowMobileToolsOpen: (open: boolean) => void;
  setShowNotificationList: (show: boolean) => void;
  setActiveModal: (modal: ModalType) => void;
  setSettingsTab: (tab: SettingsTab | ((prev: SettingsTab) => SettingsTab)) => void;
  t: (key: TranslationKey) => string;
}

export const HeaderThemeAndLangMenus: React.FC<HeaderThemeAndLangMenusProps> = ({
  lang,
  setLang,
  showLangMenu,
  setShowLangMenu,
  isDarkMode,
  setIsDarkMode,
  setThemeColor,
  performanceMode,
  setShowMobileTools1,
  setShowMobileTools2,
  setShowMobileToolsOpen,
  setShowNotificationList,
  setActiveModal,
  setSettingsTab,
  t,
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
            'size-7 min-[400px]:size-8 sm:w-auto sm:h-8 sm:px-1.5 rounded-lg transition-all shrink-0 flex items-center justify-center gap-1 cursor-pointer',
            showThemeMenu
              ? 'text-[var(--accent)] bg-[rgb(var(--accent-color)/0.12)]'
              : 'text-muted-token hover:text-primary',
          )}
          title={t('theme')}
        >
          {isDarkMode ? (
            <Sun
              className="shrink-0"
              style={{ width: 'var(--header-icon-size, 18px)', height: 'var(--header-icon-size, 18px)' }}
            />
          ) : (
            <Moon
              className="shrink-0"
              style={{ width: 'var(--header-icon-size, 18px)', height: 'var(--header-icon-size, 18px)' }}
            />
          )}
          <ChevronDown
            size={10}
            className={cn('hidden sm:inline transition-transform opacity-70', showThemeMenu && 'rotate-180')}
          />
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
            'h-8 px-2 rounded-lg text-[10px] font-black uppercase transition-all flex items-center justify-center gap-1 cursor-pointer shrink-0',
            showLangMenu
              ? 'text-[var(--accent)] bg-[rgb(var(--accent-color)/0.12)]'
              : 'text-muted-token hover:text-primary',
          )}
        >
          <span>{lang}</span>
          <ChevronDown
            size={9}
            className={cn('transition-transform opacity-70', showLangMenu && 'rotate-180')}
          />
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
                  'flex items-center justify-between w-full text-left px-3 py-2.5 text-[11px] font-bold transition-colors border-b border-[var(--border-subtle)] gap-2 cursor-pointer',
                  langMode === 'auto'
                    ? 'bg-[rgb(var(--accent-color)/0.15)] text-[var(--accent)]'
                    : 'text-muted-token hover:text-primary hover:surface-card-hover',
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
                      'flex items-center justify-between w-full text-left px-3 py-2 text-[11px] font-black uppercase transition-colors border-b last:border-0 border-subtle-token gap-2 cursor-pointer',
                      isManualSelected
                        ? 'bg-[rgb(var(--accent-color)/0.15)] text-cyan-400'
                        : lang === item.code
                          ? 'bg-[rgb(var(--accent-color)/0.06)] text-primary'
                          : 'text-muted-token hover:text-primary hover:surface-card-hover',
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
  );
};
