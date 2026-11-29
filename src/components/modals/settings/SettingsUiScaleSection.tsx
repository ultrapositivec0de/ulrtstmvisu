import React from 'react';
import { RotateCcw, Sliders } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { UiScalePreset } from '../../../hooks/useThemeAndStyles';
import { useDeviceStore } from '../../../store/deviceStore';

export interface SettingsUiScaleSectionProps {
  uiScalePreset?: UiScalePreset;
  setUiScalePreset?: (preset: UiScalePreset) => void;
  applyUiScalePreset?: (preset: UiScalePreset) => void;
  headerIconSize?: number;
  setHeaderIconSize?: (size: number) => void;
  headerHeight?: number;
  setHeaderHeight?: (height: number) => void;
  headerHeightAuto?: boolean;
  setHeaderHeightAuto?: (auto: boolean) => void;
  galleryIconSize?: number;
  setGalleryIconSize?: (size: number) => void;
  t: (key: any) => string;
}

export const SettingsUiScaleSection: React.FC<SettingsUiScaleSectionProps> = ({
  uiScalePreset,
  setUiScalePreset,
  applyUiScalePreset,
  headerIconSize,
  setHeaderIconSize,
  headerHeight,
  setHeaderHeight,
  headerHeightAuto,
  setHeaderHeightAuto,
  galleryIconSize,
  setGalleryIconSize,
  t,
}) => {
  return (
    <div className="p-4 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-2xl space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-cyan-500/10 text-cyan-400 rounded-lg">
            <Sliders size={18} />
          </div>
          <div>
            <p className="text-sm font-bold text-[var(--text-main)]">{t('uiScaleTitle')}</p>
            <p className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">{t('uiScaleSubtitle')}</p>
          </div>
        </div>
        <button
          onClick={() => {
            const devState = useDeviceStore.getState();
            const isTouchOrMobile = devState.isMobileLayout || devState.formFactor === 'phone' || devState.isTouchDevice;
            applyUiScalePreset?.(isTouchOrMobile ? 'touch' : 'normal');
            setHeaderHeightAuto?.(true);
          }}
          className="text-[10px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-semibold px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/20 transition-all cursor-pointer"
          title={t('uiScaleResetTitle')}
        >
          <RotateCcw size={12} />
          <span>{t('uiScaleResetBtn')}</span>
        </button>
      </div>

      {/* Presets Grid */}
      <div className="space-y-1.5 pt-1">
        <div className="flex justify-between items-center">
          <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest block">
            {t('uiScalePresetsLabel')}
          </label>
          {uiScalePreset === 'custom' && (
            <span className="text-[9px] font-mono text-amber-400 bg-amber-500/10 border border-amber-500/30 px-1.5 py-0.2 rounded uppercase">
              {t('uiScaleCustomBadge')}
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-[var(--bg-main)]/60 p-1 rounded-xl border border-[var(--border-color)]">
          {[
            { id: 'compact', label: t('uiScaleCompact'), desc: "16px" },
            { id: 'normal', label: t('uiScaleNormal'), desc: "18px" },
            { id: 'large', label: t('uiScaleLarge'), desc: "20px" },
            { id: 'touch', label: t('uiScaleTouch'), desc: "22px" },
          ].map(preset => (
            <button
              key={preset.id}
              onClick={() => applyUiScalePreset?.(preset.id as any)}
              className={cn(
                "py-2 px-1 rounded-lg text-[10px] font-semibold uppercase transition-all flex flex-col items-center justify-center cursor-pointer",
                uiScalePreset === preset.id
                  ? "bg-cyan-600 text-on-accent shadow"
                  : "text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-card)]/50"
              )}
            >
              <span>{preset.label}</span>
              <span className="text-[8px] opacity-75 font-mono">{preset.desc}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Header Auto-height toggle */}
      <div className="flex items-center justify-between p-2.5 bg-[var(--bg-card)]/40 rounded-xl border border-[var(--border-color)]">
        <div>
          <p className="text-xs font-semibold text-[var(--text-main)]">{t('headerAutoHeightTitle')}</p>
          <p className="text-[10px] text-[var(--text-muted)] leading-tight">{t('headerAutoHeightDesc')}</p>
        </div>
        <button
          onClick={() => setHeaderHeightAuto?.(!headerHeightAuto)}
          className={cn(
            "w-10 h-5 rounded-full transition-all relative shrink-0 cursor-pointer border border-transparent",
            headerHeightAuto ? "bg-cyan-600 border-cyan-500" : "bg-[var(--bg-card)] border-[var(--border-color)]"
          )}
        >
          <div className={cn(
            "absolute top-0.5 w-3.5 h-3.5 rounded-full bg-[var(--switch-thumb)] transition-all shadow-xs",
            headerHeightAuto ? "left-5" : "left-0.5"
          )} />
        </button>
      </div>

      {/* Sliders for Manual Overrides */}
      <div className="space-y-3 pt-2 border-t border-[var(--border-color)]/60">
        {/* Header Icon Size Slider */}
        <div className="space-y-1">
          <div className="flex justify-between items-center">
            <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">
              {t('headerIconSizeLabel')}
            </label>
            <span className="text-xs font-mono font-bold text-cyan-400 bg-cyan-950/40 border border-cyan-800/30 px-2 py-0.5 rounded">
              {headerIconSize || 18} px
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[10px] text-[var(--text-muted)] font-mono">14px</span>
            <input
              type="range"
              min="14"
              max="28"
              value={headerIconSize || 18}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                setUiScalePreset?.('custom');
                setHeaderIconSize?.(val);
              }}
              className="flex-1 accent-cyan-500 bg-[var(--bg-card)] h-1.5 rounded-lg appearance-none cursor-pointer border border-[var(--border-color)]"
            />
            <span className="text-[10px] text-[var(--text-muted)] font-mono">28px</span>
          </div>
        </div>

        {/* Header Height Slider */}
        <div className="space-y-1">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
              <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">
                {t('headerHeightLabel')}
              </label>
              {headerHeightAuto && (
                <span className="text-[9px] text-cyan-400 font-semibold bg-cyan-950/50 px-1.5 py-0.2 rounded border border-cyan-800/40">
                  {t('headerHeightAutoBadge')}
                </span>
              )}
            </div>
            <span className="text-xs font-mono font-bold text-cyan-400 bg-cyan-950/40 border border-cyan-800/30 px-2 py-0.5 rounded">
              {headerHeight || 56} px
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[10px] text-[var(--text-muted)] font-mono">40px</span>
            <input
              type="range"
              min="40"
              max="80"
              disabled={headerHeightAuto}
              value={headerHeight || 56}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                setUiScalePreset?.('custom');
                setHeaderHeightAuto?.(false);
                setHeaderHeight?.(val);
              }}
              className={cn(
                "flex-1 accent-cyan-500 bg-[var(--bg-card)] h-1.5 rounded-lg appearance-none border border-[var(--border-color)]",
                headerHeightAuto ? "opacity-40 cursor-not-allowed" : "cursor-pointer"
              )}
            />
            <span className="text-[10px] text-[var(--text-muted)] font-mono">80px</span>
          </div>
        </div>

        {/* Gallery Icon Size Slider */}
        <div className="space-y-1">
          <div className="flex justify-between items-center">
            <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">
              {t('galleryIconSizeLabel')}
            </label>
            <span className="text-xs font-mono font-bold text-cyan-400 bg-cyan-950/40 border border-cyan-800/30 px-2 py-0.5 rounded">
              {galleryIconSize || 16} px
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[10px] text-[var(--text-muted)] font-mono">12px</span>
            <input
              type="range"
              min="12"
              max="26"
              value={galleryIconSize || 16}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                setUiScalePreset?.('custom');
                setGalleryIconSize?.(val);
              }}
              className="flex-1 accent-cyan-500 bg-[var(--bg-card)] h-1.5 rounded-lg appearance-none cursor-pointer border border-[var(--border-color)]"
            />
            <span className="text-[10px] text-[var(--text-muted)] font-mono">26px</span>
          </div>
        </div>
      </div>
    </div>
  );
};
