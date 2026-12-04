import React from 'react';
import { Zap, Type, Sliders, Languages, Check } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { FONT_OPTIONS } from '../../../hooks/useThemeAndStyles';
import { ThemeSwatchGrid } from '../../theme/ThemeSwatchGrid';
import { ReadabilityControls } from '../../accessibility/ReadabilityControls';
import { AVAILABLE_LANGUAGES, detectDeviceLanguage } from '../../../locales';
import { useEditorStore } from '../../../store';

export interface SettingsAppearanceSectionProps {
  lang?: string;
  setLang?: (lang: string) => void;
  performanceMode: boolean;
  setPerformanceMode: (val: boolean) => void;
  lowGpuMode: boolean;
  setLowGpuMode: (val: boolean) => void;
  visualStyle: 'standard' | 'neon';
  setVisualStyle: (style: 'standard' | 'neon') => void;
  isDarkMode: boolean;
  neonTextColored: boolean;
  setNeonTextColored: (val: boolean) => void;
  editorFont: string;
  setEditorFont: (font: string) => void;
  themeColor: string;
  setThemeColor: (color: string) => void;
  t: (key: any) => string;
}

const STANDARD_QUICK_FONTS = FONT_OPTIONS.filter((f) => f.group !== 'accessibility');
const A11Y_FONTS = FONT_OPTIONS.filter((f) => f.group === 'accessibility');

export const SettingsAppearanceSection: React.FC<SettingsAppearanceSectionProps> = ({
  lang,
  setLang,
  performanceMode,
  setPerformanceMode,
  lowGpuMode,
  setLowGpuMode,
  visualStyle,
  neonTextColored,
  setNeonTextColored,
  editorFont,
  setEditorFont,
  themeColor,
  setThemeColor,
  t,
}) => {
  const storeLang = useEditorStore((s) => s.currentLang);
  const langMode = useEditorStore((s) => s.langMode);
  const activeLang = lang || storeLang;
  const detectedInfo = detectDeviceLanguage(
    undefined,
    AVAILABLE_LANGUAGES.map((l) => l.code),
  );

  return (
    <>
      {/* Interface Language & Device Auto-Detection */}
      {setLang && (
        <div className="space-y-3 p-4 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 bg-[rgb(var(--accent-color)/0.12)] text-[var(--accent)] rounded-lg shrink-0">
                <Languages size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[var(--text-main)] truncate">{t('language')}</p>
                <p className="text-[10px] text-[var(--text-muted)] leading-snug mt-0.5">
                  {t('languageAutoDesc')}
                </p>
              </div>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-muted)] shrink-0">
              {langMode === 'auto'
                ? `${t('languageDetectedLabel')}: ${detectedInfo.lang.toUpperCase()}`
                : `${t('languageManualLabel')}: ${activeLang.toUpperCase()}`}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setLang('auto')}
            className={cn(
              "w-full px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2",
              langMode === 'auto'
                ? "bg-[rgb(var(--accent-color)/0.14)] border-[var(--accent)] text-[var(--text-main)]"
                : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
            )}
          >
            <span className="text-xs font-bold flex items-center gap-2">
              <Languages size={14} className="text-[var(--accent)] shrink-0" />
              <span>{t('languageAutoOption')}</span>
            </span>
            <span className="text-[11px] font-mono uppercase opacity-80 flex items-center gap-1.5 shrink-0">
              <span>{detectedInfo.matchedTag || detectedInfo.lang}</span>
              {langMode === 'auto' && <Check size={14} className="text-[var(--accent)]" />}
            </span>
          </button>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {AVAILABLE_LANGUAGES.map((item) => {
              const isManualSelected = langMode === 'manual' && activeLang === item.code;
              const isAutoMatched = langMode === 'auto' && activeLang === item.code;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => setLang(item.code)}
                  className={cn(
                    "px-2.5 py-2 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-1.5",
                    isManualSelected
                      ? "bg-[rgb(var(--accent-color)/0.16)] border-[var(--accent)] text-[var(--text-main)]"
                      : isAutoMatched
                        ? "bg-[rgb(var(--accent-color)/0.07)] border-[rgb(var(--accent-color)/0.4)] text-[var(--text-main)]"
                        : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                  )}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold flex items-center gap-1">
                      {item.flag && <span>{item.flag}</span>}
                      <span>{item.label}</span>
                    </div>
                    <div className="text-[10px] opacity-75 truncate">{item.nativeName}</div>
                  </div>
                  {(isManualSelected || isAutoMatched) && (
                    <Check size={13} className="text-[var(--accent)] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Performance Mode */}
      <div className="flex items-center justify-between p-4 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-2xl">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-yellow-500/10 text-yellow-500 rounded-lg"><Zap size={18} /></div>
          <div>
            <p className="text-sm font-bold text-[var(--text-main)]">{t('performanceMode')}</p>
            <p className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">{t('performanceDesc')}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setPerformanceMode(!performanceMode)}
          className={cn(
            "w-10 h-5 rounded-full transition-all relative cursor-pointer border border-transparent shrink-0",
            performanceMode ? "bg-cyan-600 border-cyan-500" : "bg-[var(--bg-card)] border-[var(--border-color)]"
          )}
        >
          <div className={cn(
            "absolute top-0.5 w-3.5 h-3.5 rounded-full bg-[var(--switch-thumb)] transition-all shadow-xs",
            performanceMode ? "left-5" : "left-0.5"
          )} />
        </button>
      </div>

      {/* Low GPU / Minimal Compositing Mode */}
      <div className="flex items-center justify-between gap-3 p-4 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-2xl">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-lg shrink-0"><Sliders size={18} /></div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[var(--text-main)]">{t('lowGpuMode')}</p>
            <p className="text-[10px] text-[var(--text-muted)] tracking-wider leading-relaxed mt-0.5">{t('lowGpuModeDesc')}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setLowGpuMode(!lowGpuMode)}
          className={cn(
            "w-10 h-5 rounded-full transition-all relative cursor-pointer border border-transparent shrink-0",
            lowGpuMode ? "bg-emerald-600 border-emerald-500" : "bg-[var(--bg-card)] border-[var(--border-color)]"
          )}
        >
          <div className={cn(
            "absolute top-0.5 w-3.5 h-3.5 rounded-full bg-[var(--switch-thumb)] transition-all shadow-xs",
            lowGpuMode ? "left-5" : "left-0.5"
          )} />
        </button>
      </div>

      {/* 11-Theme Palette Swatch Registry */}
      <div className="space-y-2 p-4 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-2xl">
        <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest block">
          {t('appearance')}
        </label>
        <ThemeSwatchGrid
          onSelectTheme={(item) => setThemeColor(item.recommendedAccent)}
          t={t}
        />
      </div>

      {/* Neon Editor Text Color Toggle */}
      {visualStyle === 'neon' && (
        <div className="flex items-center justify-between p-4 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-2xl transition-all duration-300">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-cyan-500/10 text-cyan-400 rounded-lg"><Type size={18} /></div>
            <div>
              <p className="text-sm font-bold text-[var(--text-main)]">{t('coloredEditorText')}</p>
              <p className="text-[10px] text-[var(--text-muted)] uppercase tracking-wide leading-normal mt-0.5">{t('coloredEditorTextDesc')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setNeonTextColored(!neonTextColored)}
            className={cn(
              "w-10 h-5 rounded-full transition-all relative shrink-0 cursor-pointer border border-transparent",
              neonTextColored ? "bg-cyan-600 border-cyan-500" : "bg-[var(--bg-card)] border-[var(--border-color)]"
            )}
          >
            <div className={cn(
              "absolute top-0.5 w-3.5 h-3.5 rounded-full bg-[var(--switch-thumb)] transition-all shadow-xs",
              neonTextColored ? "left-5" : "left-0.5"
            )} />
          </button>
        </div>
      )}

      {/* Grouped Font Selector (Accessibility UA+Latin + Standard) */}
      <div className="space-y-3 p-4 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-2xl">
        <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest block">
          {t('font')}
        </label>

        <div className="space-y-1.5">
          <p className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-wider">
            {t('fontGroupAccessibility')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {A11Y_FONTS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setEditorFont(f.id);
                  localStorage.setItem('steem_editor_font', f.id);
                }}
                className={cn(
                  "px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2",
                  editorFont === f.id
                    ? "bg-[rgb(var(--accent-color)/0.14)] border-[var(--accent)] text-[var(--text-main)]"
                    : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                )}
                style={{ fontFamily: f.family }}
              >
                <span className="text-xs font-bold truncate">{f.label}</span>
                <span className="text-[11px] opacity-80 shrink-0">Аа Ґґ Її Aa</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5 pt-1">
          <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
            {t('fontGroupStandard')}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {STANDARD_QUICK_FONTS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setEditorFont(f.id);
                  localStorage.setItem('steem_editor_font', f.id);
                }}
                className={cn(
                  "px-2.5 py-1.5 rounded-xl border text-xs transition-colors cursor-pointer flex items-center gap-1.5",
                  editorFont === f.id
                    ? "bg-[rgb(var(--accent-color)/0.14)] border-[var(--accent)] text-[var(--text-main)]"
                    : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                )}
                style={{ fontFamily: f.family }}
              >
                <span className="font-bold">Aa</span>
                <span>{f.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Accessibility Readability Controls (line-height, letter-spacing, word-spacing, measure, contrast, ruler) */}
      <ReadabilityControls t={t} />

      {/* Accent Colors */}
      <div>
        <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest block mb-2">{t('theme')}</label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { id: 'cyan', label: t('themeCyan'), color: '#06b6d4' },
            { id: 'emerald', label: t('themeEmerald'), color: '#10b981' },
            { id: 'orange', label: t('themeOrange'), color: '#f97316' },
            { id: 'rose', label: t('themeRose'), color: '#f43f5e' }
          ].map(theme => (
            <button
              key={theme.id}
              type="button"
              onClick={() => {
                setThemeColor(theme.id);
                localStorage.setItem('steem_theme_color', theme.id);
              }}
              className={cn(
                "text-[10px] p-2.5 rounded-xl border transition-all text-center flex flex-col items-center gap-1.5 cursor-pointer font-bold",
                themeColor === theme.id
                  ? "bg-cyan-500/10 border-cyan-500/50 text-cyan-400 shadow-sm"
                  : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-muted)] hover:border-[var(--border-focus)] hover:text-[var(--text-main)]"
              )}
            >
              <div className="w-4 h-4 rounded-full" style={{ backgroundColor: theme.color }} />
              {theme.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
};
