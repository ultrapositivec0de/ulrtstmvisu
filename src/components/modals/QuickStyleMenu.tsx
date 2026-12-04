import React from 'react';
import {
  Palette,
  Edit3,
  Eye,
  Download,
  Settings,
  Maximize2,
  Info,
} from 'lucide-react';
import { BaseModal } from './BaseModal';
import { cn } from '../../lib/utils';
import { ThemeSwatchGrid } from '../theme/ThemeSwatchGrid';
import { useAccessibilityStore } from '../../store/accessibilityStore';

interface ColorTheme {
  name: string;
  hex: string;
  rgb: string;
  [key: string]: any;
}

interface FontOption {
  id: string;
  label: string;
  family: string;
  group?: string;
}

interface QuickStyleMenuProps {
  isOpen: boolean;
  onClose: () => void;
  themeColor: string;
  setThemeColor: (val: string) => void;
  themes: ColorTheme[];
  editorFont: string;
  setEditorFont: (val: string) => void;
  fontOptions: FontOption[];
  beautifyEnabled: boolean;
  setBeautifyEnabled: (val: boolean) => void;
  isDarkMode: boolean;
  setIsDarkMode: (val: boolean) => void;
  visualStyle: 'standard' | 'neon';
  setVisualStyle: React.Dispatch<React.SetStateAction<'standard' | 'neon'>>;
  isPwaInstalled: boolean;
  isTauriEnv: () => boolean;
  isNeutralinoEnv: () => boolean;
  handleInstallPwa: () => void;
  setSettingsTab: (tab: any) => void;
  setActiveModal: (modal: any) => void;
  t: (key: any) => string;
}

export const QuickStyleMenu: React.FC<QuickStyleMenuProps> = ({
  isOpen,
  onClose,
  themeColor,
  setThemeColor,
  themes,
  editorFont,
  setEditorFont,
  fontOptions,
  beautifyEnabled,
  setBeautifyEnabled,
  isPwaInstalled,
  isTauriEnv,
  isNeutralinoEnv,
  handleInstallPwa,
  setSettingsTab,
  setActiveModal,
  t
}) => {
  const readingRulerEnabled = useAccessibilityStore((s) => s.readingRulerEnabled);
  const setReadingRulerEnabled = useAccessibilityStore((s) => s.setReadingRulerEnabled);
  const a11yFonts = fontOptions.filter((f) => f.group === 'accessibility');
  const regularFonts = fontOptions.filter((f) => f.group !== 'accessibility');

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      icon={Palette}
      title={t('settingsHubTitle')}
      subtitle={t('settingsHubSubtitle')}
      modalKey="modal-quick-style"
      bodyClassName="p-5 sm:p-6 overflow-y-auto custom-scrollbar space-y-6 max-h-[80vh]"
    >
      {/* 11-Theme Swatch Selector */}
      <ThemeSwatchGrid
        compact
        onSelectTheme={(item) => setThemeColor(item.recommendedAccent)}
        t={t}
      />

      {/* Theme Color Selector */}
      <div className="space-y-2">
        <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest flex items-center gap-2">
          <Palette size={14} className="text-cyan-400" /> {t('quickStyleThemeColor')}
        </label>
        <div className="grid grid-cols-5 gap-2">
          {themes.map(tItem => (
            <button
              key={tItem.name}
              type="button"
              onClick={() => {
                setThemeColor(tItem.name);
                localStorage.setItem('steem_theme_color', tItem.name);
              }}
              className={cn(
                "h-8 rounded-xl border flex items-center justify-center transition-all cursor-pointer",
                themeColor === tItem.name
                  ? "border-cyan-400 scale-105 shadow-md shadow-cyan-900/20 bg-cyan-500/10"
                  : "border-[var(--border-color)] opacity-60 hover:opacity-100 bg-[var(--bg-main)]/50"
              )}
              title={tItem.name}
            >
              <div className="w-3.5 h-3.5 rounded-md shadow-xs" style={{ backgroundColor: tItem.hex }} />
            </button>
          ))}
        </div>
      </div>

      {/* Grouped Typography Selector */}
      <div className="space-y-3">
        <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest flex items-center gap-2">
          <Edit3 size={14} className="text-cyan-400" /> {t('quickStyleTypography')}
        </label>

        {a11yFonts.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-wider">
              {t('fontGroupAccessibility')}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {a11yFonts.map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setEditorFont(f.id);
                    localStorage.setItem('steem_editor_font', f.id);
                  }}
                  className={cn(
                    "px-2.5 py-1.5 rounded-xl border text-center transition-all flex items-center gap-1.5 cursor-pointer text-xs",
                    editorFont === f.id
                      ? "bg-cyan-600 border-cyan-500 text-on-accent shadow-xs"
                      : "bg-[var(--bg-main)]/60 border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--border-focus)]"
                  )}
                  style={{ fontFamily: f.family }}
                >
                  <span className="font-bold text-sm">Аа</span>
                  <span className="text-[10px] font-bold">{f.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {regularFonts.map(f => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setEditorFont(f.id);
                localStorage.setItem('steem_editor_font', f.id);
              }}
              className={cn(
                "px-2.5 py-1.5 rounded-xl border text-center transition-all flex items-center gap-1.5 cursor-pointer text-xs",
                editorFont === f.id
                  ? "bg-cyan-600 border-cyan-500 text-on-accent shadow-xs"
                  : "bg-[var(--bg-main)]/60 border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--border-focus)]"
              )}
              style={{ fontFamily: f.family }}
            >
              <span className="font-bold text-sm">Aa</span>
              <span className="text-[10px] font-bold uppercase tracking-wider">{f.label.split(' ')[0]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Beautification + Reading Ruler Toggles */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between bg-[var(--bg-main)]/50 p-3.5 rounded-xl border border-[var(--border-color)]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-cyan-500/10 border border-cyan-500/20 rounded-xl flex items-center justify-center text-cyan-400">
              <Eye size={18} />
            </div>
            <div>
              <span className="text-xs sm:text-sm font-bold text-[var(--text-main)] block">{t('quickStyleBeautification')}</span>
              <span className="text-[10px] text-[var(--text-muted)] font-medium uppercase tracking-wider">{t('quickStyleBeautificationDesc')}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !beautifyEnabled;
              setBeautifyEnabled(next);
              localStorage.setItem('steem_beautify', next.toString());
            }}
            className={cn(
              "w-12 h-6 rounded-full transition-all duration-300 relative cursor-pointer border border-transparent",
              beautifyEnabled ? "bg-cyan-600 border-cyan-500" : "bg-[var(--bg-card)] border-[var(--border-color)]"
            )}
          >
            <div className={cn(
              "absolute top-1 w-4 h-4 rounded-full bg-[var(--switch-thumb)] shadow-md transition-all duration-300",
              beautifyEnabled ? "left-7" : "left-1"
            )} />
          </button>
        </div>

        <div className="flex items-center justify-between bg-[var(--bg-main)]/50 p-3.5 rounded-xl border border-[var(--border-color)]">
          <div>
            <span className="text-xs sm:text-sm font-bold text-[var(--text-main)] block">{t('a11yReadingRuler')}</span>
            <span className="text-[10px] text-[var(--text-muted)] font-medium">{t('a11yReadingRulerDesc')}</span>
          </div>
          <button
            type="button"
            onClick={() => setReadingRulerEnabled(!readingRulerEnabled)}
            className={cn(
              "w-12 h-6 rounded-full transition-all duration-300 relative cursor-pointer border border-transparent shrink-0",
              readingRulerEnabled ? "bg-cyan-600 border-cyan-500" : "bg-[var(--bg-card)] border-[var(--border-color)]"
            )}
          >
            <div className={cn(
              "absolute top-1 w-4 h-4 rounded-full bg-[var(--switch-thumb)] shadow-md transition-all duration-300",
              readingRulerEnabled ? "left-7" : "left-1"
            )} />
          </button>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="pt-2 flex flex-col gap-2.5 border-t border-[var(--border-color)]">
        {!isPwaInstalled && !isTauriEnv() && !isNeutralinoEnv() && (
          <button 
            onClick={() => {
              onClose();
              handleInstallPwa();
            }}
            className="w-full py-3 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 rounded-xl text-xs sm:text-sm font-bold text-[var(--text-on-accent)] flex items-center justify-center gap-2.5 transition-all shadow-md shadow-cyan-600/20 cursor-pointer"
          >
            <Download size={16} /> {t('installApp')}
          </button>
        )}
        <button 
          onClick={() => {
            onClose();
            setSettingsTab('general');
            setActiveModal('settings');
          }}
          className="w-full py-3 bg-cyan-600 hover:bg-cyan-500 rounded-xl text-xs sm:text-sm font-bold text-on-accent flex items-center justify-center gap-2.5 transition-all shadow-md shadow-cyan-600/20 cursor-pointer"
        >
          <Settings size={16} /> {t('advancedSettings')}
        </button>
        <a 
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 rounded-xl text-xs sm:text-sm font-bold text-[var(--text-on-accent)] flex items-center justify-center gap-2.5 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
        >
          <Maximize2 size={16} /> {t('fullPreviewTesting')}
        </a>
        <button 
          onClick={() => {
            onClose();
            setActiveModal('about');
          }}
          className="w-full py-3 bg-[var(--bg-main)] hover:bg-[var(--border-color)] border border-[var(--border-color)] rounded-xl text-xs sm:text-sm font-bold text-[var(--text-main)] flex items-center justify-center gap-2.5 transition-all cursor-pointer"
        >
          <Info size={16} /> {t('about')}
        </button>
      </div>
    </BaseModal>
  );
};
