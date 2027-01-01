import React from 'react';
import { Compass } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { useOnboardingStore } from '../../../store/onboardingStore';
import { useEditorUiStore } from '../../../store/editorUiStore';
import { useDeviceStore } from '../../../store/deviceStore';
import type { CaretAnchorMode } from '../../../lib/viewportLayout';

export interface SettingsEditorControlsSectionProps {
  widgetPos: 'floating' | 'bottom' | 'hidden' | 'left' | 'right';
  setWidgetPos: (pos: any) => void;
  syncScrollEnabled: boolean;
  setSyncScrollEnabled: (val: boolean) => void;
  editorFontSize: string | number;
  setEditorFontSize: (size: any) => void;
  toolbarIconSize: string | number;
  setToolbarIconSize: (size: any) => void;
  wysiwygSpacing: string | number;
  setWysiwygSpacing: (spacing: any) => void;
  t: (key: any) => string;
}

export const SettingsEditorControlsSection: React.FC<SettingsEditorControlsSectionProps> = ({
  widgetPos,
  setWidgetPos,
  syncScrollEnabled,
  setSyncScrollEnabled,
  editorFontSize,
  setEditorFontSize,
  toolbarIconSize,
  setToolbarIconSize,
  wysiwygSpacing,
  setWysiwygSpacing,
  t,
}) => {
  const isInteractiveGuideEnabled = useOnboardingStore((s) => s.isInteractiveGuideEnabled);
  const setInteractiveGuideEnabled = useOnboardingStore((s) => s.setInteractiveGuideEnabled);
  const caretAnchorMode = useEditorUiStore((s) => s.caretAnchorMode);
  const setCaretAnchorMode = useEditorUiStore((s) => s.setCaretAnchorMode);
  const caretAnchorPercent = useEditorUiStore((s) => s.caretAnchorPercent);
  const setCaretAnchorPercent = useEditorUiStore((s) => s.setCaretAnchorPercent);

  const browserBottomInsetMode = useDeviceStore((s) => s.browserBottomInsetMode);
  const setBrowserBottomInsetMode = useDeviceStore((s) => s.setBrowserBottomInsetMode);
  const manualBrowserBottomInsetPx = useDeviceStore((s) => s.manualBrowserBottomInsetPx);
  const setManualBrowserBottomInsetPx = useDeviceStore((s) => s.setManualBrowserBottomInsetPx);
  const isMobileLayout = useDeviceStore((s) => s.isMobileLayout);
  const isGeckoMobileBrowser = useDeviceStore((s) => s.isGeckoMobileBrowser);
  const isStandalonePwa = useDeviceStore((s) => s.isStandalonePwa);

  const showBrowserInsetCalibration = !isStandalonePwa && (isMobileLayout || isGeckoMobileBrowser || browserBottomInsetMode === 'manual');

  return (
    <div className="space-y-4 pt-4 border-t border-[var(--border-color)]">
      {/* Widget Mode Selector */}
      <div>
        <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest block mb-2">{t('widgetPos')}</label>
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: 'bottom', label: t('widgetPosBottomIcon') },
            { id: 'floating', label: t('widgetPosFloatingIcon') },
            { id: 'hidden', label: t('widgetPosHiddenIcon') }
          ].map(pos => (
            <button
              key={pos.id}
              type="button"
              onClick={() => {
                setWidgetPos(pos.id as any);
              }}
              className={cn(
                "py-2 px-1 rounded-xl border text-[10px] font-bold uppercase transition-all text-center truncate cursor-pointer",
                widgetPos === pos.id
                  ? "bg-cyan-500/10 border-cyan-500/50 text-cyan-400 shadow-sm"
                  : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-muted)] hover:border-[var(--border-focus)] hover:text-[var(--text-main)]"
              )}
            >
              {pos.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-[var(--text-main)]">{t('syncScroll')}</span>
        <button
          onClick={() => {
            setSyncScrollEnabled(!syncScrollEnabled);
          }}
          className={cn(
            "w-9 h-5 rounded-full transition-all relative cursor-pointer border border-transparent",
            syncScrollEnabled ? "bg-cyan-600 border-cyan-500" : "bg-[var(--bg-card)] border-[var(--border-color)]"
          )}
        >
          <div className={cn(
            "absolute top-0.5 w-3.5 h-3.5 rounded-full bg-[var(--switch-thumb)] transition-all shadow-xs",
            syncScrollEnabled ? "left-4.5" : "left-0.5"
          )} />
        </button>
      </div>

      {/* Dedicated Opt-In Interactive Live Guide Switch */}
      <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)]/50">
        <div className="min-w-0">
          <p className="text-xs font-bold text-[var(--text-main)] flex items-center gap-1.5">
            <Compass size={14} className="text-[var(--accent)] shrink-0" />
            <span className="truncate">{t('onboardingLiveGuideTitle')}</span>
          </p>
          <p className="text-[10px] text-[var(--text-muted)] leading-snug mt-0.5">
            {t('onboardingLiveGuideDesc')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setInteractiveGuideEnabled(!isInteractiveGuideEnabled)}
          aria-pressed={isInteractiveGuideEnabled}
          className={cn(
            "w-10 h-5 rounded-full transition-all relative cursor-pointer border shrink-0",
            isInteractiveGuideEnabled
              ? "bg-cyan-600 border-cyan-500"
              : "bg-[var(--bg-card)] border-[var(--border-color)]"
          )}
        >
          <div className={cn(
            "absolute top-0.5 w-3.5 h-3.5 rounded-full bg-[var(--switch-thumb)] transition-all shadow-xs",
            isInteractiveGuideEnabled ? "left-5" : "left-0.5"
          )} />
        </button>
      </div>

      {/* Custom Editor Font Size Control */}
      <div className="space-y-2 pt-2 border-t border-[var(--border-color)]/60">
        <div className="flex justify-between items-center">
          <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">{t('fontSize')}</label>
          <span className="text-xs font-mono font-bold text-cyan-400 bg-cyan-950/40 border border-cyan-800/30 px-2 py-0.5 rounded">
            {editorFontSize} px
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1.5 bg-[var(--bg-main)]/60 p-1 rounded-xl border border-[var(--border-color)]">
          {[
            { id: 14, label: t('fontSizeSmall') },
            { id: 16, label: t('fontSizeNormal') },
            { id: 18, label: t('fontSizeLarge') },
            { id: 22, label: t('fontSizeMax') }
          ].map(preset => (
            <button
              key={preset.id}
              onClick={() => {
                setEditorFontSize(preset.id);
              }}
              className={cn(
                "py-1.5 px-1 rounded-lg text-[10px] font-semibold uppercase transition-all text-center truncate cursor-pointer",
                editorFontSize === preset.id
                  ? "bg-cyan-600 text-on-accent shadow"
                  : "text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-card)]/50"
              )}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 pt-1">
          <span className="text-[10px] text-[var(--text-muted)] font-mono">12px</span>
          <input
            type="range"
            min="12"
            max="32"
            value={editorFontSize}
            onChange={(e) => {
              setEditorFontSize(parseInt(e.target.value, 10));
            }}
            className="flex-1 accent-cyan-500 bg-[var(--bg-card)] h-1.5 rounded-lg appearance-none cursor-pointer border border-[var(--border-color)]"
          />
          <span className="text-[10px] text-[var(--text-muted)] font-mono">32px</span>
        </div>
      </div>

      {/* Custom Toolbar Icon Size Control */}
      <div className="space-y-2 pt-2 border-t border-[var(--border-color)]/60">
        <div className="flex justify-between items-center">
          <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">{t('iconSize')}</label>
          <span className="text-xs font-mono font-bold text-cyan-400 bg-cyan-950/40 border border-cyan-800/30 px-2 py-0.5 rounded">
            {toolbarIconSize} px
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 bg-[var(--bg-main)]/60 p-1 rounded-xl border border-[var(--border-color)]">
          {[
            { id: 14, label: t('iconSizeSmall') },
            { id: 20, label: t('iconSizeNormal') },
            { id: 26, label: t('iconSizeLarge') }
          ].map(preset => (
            <button
              key={preset.id}
              onClick={() => {
                setToolbarIconSize(preset.id);
              }}
              className={cn(
                "py-1.5 px-2 rounded-lg text-[10px] font-semibold uppercase transition-all text-center cursor-pointer",
                toolbarIconSize === preset.id
                  ? "bg-cyan-600 text-on-accent shadow"
                  : "text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-card)]/50"
              )}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 pt-1">
          <span className="text-[10px] text-[var(--text-muted)] font-mono">12px</span>
          <input
            type="range"
            min="12"
            max="32"
            value={toolbarIconSize}
            onChange={(e) => {
              setToolbarIconSize(parseInt(e.target.value, 10));
            }}
            className="flex-1 accent-cyan-500 bg-[var(--bg-card)] h-1.5 rounded-lg appearance-none cursor-pointer border border-[var(--border-color)]"
          />
          <span className="text-[10px] text-[var(--text-muted)] font-mono">32px</span>
        </div>
      </div>

      {/* Custom Visual Editor Spacing Control */}
      <div className="space-y-2 pt-2 border-t border-[var(--border-color)]/60">
        <div className="flex justify-between items-center">
          <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">{t('visualSpacing')}</label>
          <span className="text-xs font-mono font-bold text-cyan-400 bg-cyan-950/40 border border-cyan-800/30 px-2 py-0.5 rounded">
            {wysiwygSpacing} px
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1.5 bg-[var(--bg-main)]/60 p-1 rounded-xl border border-[var(--border-color)]">
          {[
            { id: 6, label: t('uiScaleCompact') },
            { id: 14, label: t('spacingBalanced') },
            { id: 20, label: t('uiScaleNormal') },
            { id: 28, label: t('spacingSpacious') }
          ].map(preset => (
            <button
              key={preset.id}
              onClick={() => {
                setWysiwygSpacing(preset.id);
              }}
              className={cn(
                "py-1.5 px-1 rounded-lg text-[10px] font-semibold uppercase transition-all text-center truncate cursor-pointer",
                wysiwygSpacing === preset.id
                  ? "bg-cyan-600 text-on-accent shadow"
                  : "text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-card)]/50"
              )}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 pt-1">
          <span className="text-[10px] text-[var(--text-muted)] font-mono">0px</span>
          <input
            type="range"
            min="0"
            max="40"
            value={wysiwygSpacing}
            onChange={(e) => {
              setWysiwygSpacing(parseInt(e.target.value, 10));
            }}
            className="flex-1 accent-cyan-500 bg-[var(--bg-card)] h-1.5 rounded-lg appearance-none cursor-pointer border border-[var(--border-color)]"
          />
          <span className="text-[10px] text-[var(--text-muted)] font-mono">40px</span>
        </div>
      </div>

      {/* Caret Scroll Anchor Mode */}
      <div className="space-y-2 pt-2 border-t border-[var(--border-color)]/60">
        <div className="flex justify-between items-center">
          <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">
            {t('caretAnchorModeLabel')}
          </label>
          {caretAnchorMode === 'custom' && (
            <span className="text-xs font-mono font-bold text-cyan-400 bg-cyan-950/40 border border-cyan-800/30 px-2 py-0.5 rounded">
              {caretAnchorPercent}%
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-[var(--bg-main)]/60 p-1 rounded-xl border border-[var(--border-color)]">
          {(
            [
              { id: 'optimal', label: t('caretAnchorOptimal') },
              { id: 'lower-third', label: t('caretAnchorLowerThird') },
              { id: 'center', label: t('caretAnchorCenter') },
              { id: 'custom', label: t('caretAnchorCustom') },
            ] as Array<{ id: CaretAnchorMode; label: string }>
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setCaretAnchorMode(mode.id)}
              className={cn(
                'py-1.5 px-1 rounded-lg text-[10px] font-semibold uppercase transition-all text-center truncate cursor-pointer',
                caretAnchorMode === mode.id
                  ? 'bg-cyan-600 text-on-accent shadow'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-card)]/50'
              )}
            >
              {mode.label}
            </button>
          ))}
        </div>

        {caretAnchorMode === 'custom' && (
          <div className="flex items-center gap-3 pt-1">
            <span className="text-[10px] text-[var(--text-muted)] font-mono">20%</span>
            <input
              type="range"
              min="20"
              max="80"
              value={caretAnchorPercent}
              onChange={(e) => setCaretAnchorPercent(parseInt(e.target.value, 10))}
              aria-label={t('caretAnchorPercentLabel')}
              className="flex-1 accent-cyan-500 bg-[var(--bg-card)] h-1.5 rounded-lg appearance-none cursor-pointer border border-[var(--border-color)]"
            />
            <span className="text-[10px] text-[var(--text-muted)] font-mono">80%</span>
          </div>
        )}
      </div>

      {/* Browser Bottom Toolbar Calibration (Mobile / GeckoView / Waterfox) */}
      {showBrowserInsetCalibration && (
        <div className="space-y-2 pt-2 border-t border-[var(--border-color)]/60">
          <div className="flex justify-between items-center gap-2">
            <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">
              {t('browserBottomInsetTitle')}
            </label>
            {browserBottomInsetMode === 'manual' && (
              <span className="text-xs font-mono font-bold text-cyan-400 bg-cyan-950/40 border border-cyan-800/30 px-2 py-0.5 rounded">
                {manualBrowserBottomInsetPx} px
              </span>
            )}
          </div>
          <p className="text-[10px] text-[var(--text-muted)] leading-snug">
            {t('browserBottomInsetDesc')}
          </p>

          <div className="grid grid-cols-2 gap-1.5 bg-[var(--bg-main)]/60 p-1 rounded-xl border border-[var(--border-color)]">
            {(['auto', 'manual'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setBrowserBottomInsetMode(mode)}
                className={cn(
                  'py-1.5 px-2 rounded-lg text-[10px] font-semibold uppercase transition-all text-center cursor-pointer',
                  browserBottomInsetMode === mode
                    ? 'bg-cyan-600 text-on-accent shadow'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-card)]/50'
                )}
              >
                {mode === 'auto' ? t('browserBottomInsetAuto') : t('browserBottomInsetManual')}
              </button>
            ))}
          </div>

          {browserBottomInsetMode === 'manual' && (
            <>
              <div className="grid grid-cols-4 gap-1.5 bg-[var(--bg-main)]/60 p-1 rounded-xl border border-[var(--border-color)]">
                {[0, 48, 56, 64].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setManualBrowserBottomInsetPx(preset)}
                    className={cn(
                      'py-1.5 px-1 rounded-lg text-[10px] font-semibold transition-all text-center cursor-pointer',
                      manualBrowserBottomInsetPx === preset
                        ? 'bg-cyan-600 text-on-accent shadow'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-card)]/50'
                    )}
                  >
                    {preset}px
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 pt-1">
                <span className="text-[10px] text-[var(--text-muted)] font-mono">0px</span>
                <input
                  type="range"
                  min="0"
                  max="120"
                  value={manualBrowserBottomInsetPx}
                  onChange={(e) => setManualBrowserBottomInsetPx(parseInt(e.target.value, 10))}
                  className="flex-1 accent-cyan-500 bg-[var(--bg-card)] h-1.5 rounded-lg appearance-none cursor-pointer border border-[var(--border-color)]"
                />
                <span className="text-[10px] text-[var(--text-muted)] font-mono">120px</span>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
