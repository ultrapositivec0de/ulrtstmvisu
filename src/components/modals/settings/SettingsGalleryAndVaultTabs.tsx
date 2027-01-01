import React from 'react';
import { Trash2, ShieldCheck, KeyRound } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { SecurityService } from '../../../services/securityService';
import { useMediaPreferencesStore } from '../../../store/mediaPreferencesStore';
import type { CompressionOutputFormat, MaxImageDimension } from '../../../services/media/imageCompressionService';
import { WatermarkControlsSection } from '../../gallery/WatermarkControlsSection';
import { getModalPreloadHandlers, loadHiddenWalletModal } from '../modalLoaders';

export interface SettingsGalleryTabProps {
  imageInsertFormat: 'html' | 'markdown' | string;
  setImageInsertFormat: (format: any) => void;
  isTrafficOptimized: boolean;
  setIsTrafficOptimized: (val: boolean) => void;
  pexelsSettings: any;
  setPexelsSettings: React.Dispatch<React.SetStateAction<any>>;
  t: (key: any) => string;
}

export const SettingsGalleryTab: React.FC<SettingsGalleryTabProps> = ({
  imageInsertFormat,
  setImageInsertFormat,
  isTrafficOptimized,
  setIsTrafficOptimized,
  pexelsSettings,
  setPexelsSettings,
  t,
}) => {
  const {
    isCompressionEnabled,
    setCompressionEnabled,
    autoApplyWithoutPreview,
    setAutoApplyWithoutPreview,
    smartAntiBloatCompression,
    setSmartAntiBloatCompression,
    outputFormat,
    setOutputFormat,
    quality,
    setQuality,
    maxDimension,
    setMaxDimension,
    watermark,
    setWatermark,
  } = useMediaPreferencesStore();

  return (
    <section className="space-y-6">
      <div className="space-y-4 pt-2">
        <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest block">{t('gallerySettings')}</label>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <span className="text-[10px] font-bold text-[var(--text-muted)] block">{t('imageFormat')}</span>
            <div className="grid grid-cols-2 gap-1 bg-[var(--bg-main)]/60 p-1 rounded-xl border border-[var(--border-color)]">
              <button
                onClick={() => setImageInsertFormat('html')}
                className={cn("px-2 py-1 text-[10px] font-bold rounded cursor-pointer", imageInsertFormat === 'html' ? "bg-cyan-600 text-on-accent shadow-xs" : "text-[var(--text-muted)]")}
              >
                HTML
              </button>
              <button
                onClick={() => setImageInsertFormat('markdown')}
                className={cn("px-2 py-1 text-[10px] font-bold rounded cursor-pointer", imageInsertFormat === 'markdown' ? "bg-cyan-600 text-on-accent shadow-xs" : "text-[var(--text-muted)]")}
              >
                MD
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-[10px] font-bold text-[var(--text-muted)] block">{t('trafficOptimization')}</span>
            <button
              onClick={() => setIsTrafficOptimized(!isTrafficOptimized)}
              className={cn(
                "w-full py-1.5 text-[10px] rounded-xl font-bold border transition-all cursor-pointer",
                isTrafficOptimized ? "border-cyan-500 text-cyan-400 bg-cyan-400/10" : "border-[var(--border-color)] text-[var(--text-muted)] bg-[var(--bg-main)]/40"
              )}
            >
              {isTrafficOptimized ? "ON" : "OFF"}
            </button>
          </div>
        </div>

        <div className="p-4 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-tighter">{t('pexelsAttribution')}</span>
            <button
              onClick={() => setPexelsSettings((prev: any) => ({ ...prev, withAttribution: !prev.withAttribution }))}
              className={cn("w-8 h-4 rounded-full relative transition-all cursor-pointer", pexelsSettings.withAttribution ? "bg-cyan-600" : "surface-card-hover")}
            >
              <div className={cn("absolute top-0.5 w-3 h-3 rounded-full bg-[var(--switch-thumb)] transition-all shadow-xs", pexelsSettings.withAttribution ? "left-4.5" : "left-0.5")} />
            </button>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-tighter">{t('pexelsLink')}</span>
            <button
              onClick={() => setPexelsSettings((prev: any) => ({ ...prev, linkEmbedded: !prev.linkEmbedded }))}
              className={cn("w-8 h-4 rounded-full relative transition-all cursor-pointer", pexelsSettings.linkEmbedded ? "bg-cyan-600" : "surface-card-hover")}
            >
              <div className={cn("absolute top-0.5 w-3 h-3 rounded-full bg-[var(--switch-thumb)] transition-all shadow-xs", pexelsSettings.linkEmbedded ? "left-4.5" : "left-0.5")} />
            </button>
          </div>
        </div>

        {/* Opt-In Image Compression & Crop Profile */}
        <div className="p-4 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-xl space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-[var(--text-main)] block">
                {t('imgOptSettingsTitle')}
              </span>
              <span className="text-[11px] text-[var(--text-muted)] leading-snug block mt-0.5">
                {t('imgOptToggleHint')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setCompressionEnabled(!isCompressionEnabled)}
              className={cn("w-9 h-5 rounded-full relative transition-all cursor-pointer shrink-0", isCompressionEnabled ? "bg-cyan-600" : "surface-card-hover")}
            >
              <div className={cn("absolute top-0.5 w-4 h-4 rounded-full bg-[var(--switch-thumb)] transition-all shadow-xs", isCompressionEnabled ? "left-4.5" : "left-0.5")} />
            </button>
          </div>

          <div className="space-y-2 pt-1">
            <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase block">{t('imgOptFormatLabel')}</span>
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { value: 'original', label: t('imgOptFormatOriginal') },
                  { value: 'image/webp', label: 'WebP' },
                  { value: 'image/jpeg', label: 'JPEG' },
                  { value: 'image/png', label: 'PNG' },
                ] as Array<{ value: CompressionOutputFormat; label: string }>
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setOutputFormat(opt.value)}
                  className={cn(
                    "py-1.5 px-2 rounded-lg border text-[10px] font-bold transition-colors cursor-pointer truncate",
                    outputFormat === opt.value
                      ? "border-[var(--accent)] bg-[rgb(var(--accent-color)/0.16)] text-[var(--text-main)]"
                      : "border-[var(--border-color)] bg-[var(--bg-card)]/40 text-[var(--text-muted)]"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {(outputFormat === 'image/webp' || outputFormat === 'image/jpeg') && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[var(--text-muted)] font-semibold">{t('imgOptQualityLabel')}</span>
                <span className="font-mono font-bold text-[var(--accent)] tabular-nums">{quality}%</span>
              </div>
              <input
                type="range"
                min={60}
                max={98}
                step={1}
                value={Number.isFinite(quality) ? quality : 84}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-full accent-[var(--accent)] cursor-pointer"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase block">{t('imgOptMaxDimLabel')}</span>
            <div className="grid grid-cols-5 gap-1">
              {(
                [
                  { value: null, label: t('imgOptDimKeep') },
                  { value: 2560, label: '2560px' },
                  { value: 2048, label: '2048px' },
                  { value: 1600, label: '1600px' },
                  { value: 1200, label: '1200px' },
                ] as Array<{ value: MaxImageDimension; label: string }>
              ).map((opt) => (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => setMaxDimension(opt.value)}
                  className={cn(
                    "py-1 px-1 rounded-lg border text-[10px] font-bold transition-colors cursor-pointer truncate",
                    maxDimension === opt.value
                      ? "border-[var(--accent)] bg-[rgb(var(--accent-color)/0.16)] text-[var(--text-main)]"
                      : "border-[var(--border-color)] bg-[var(--bg-card)]/40 text-[var(--text-muted)]"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--border-color)]/60 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold text-[var(--text-main)] block">
                  {t('imgOptAutoApplyTitle')}
                </span>
                <span className="text-[10px] text-[var(--text-muted)] leading-snug block">
                  {t('imgOptAutoApplyHint')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAutoApplyWithoutPreview(!autoApplyWithoutPreview)}
                className={cn("w-8 h-4 rounded-full relative transition-all cursor-pointer shrink-0", autoApplyWithoutPreview ? "bg-cyan-600" : "surface-card-hover")}
              >
                <div className={cn("absolute top-0.5 w-3 h-3 rounded-full bg-[var(--switch-thumb)] transition-all shadow-xs", autoApplyWithoutPreview ? "left-4.5" : "left-0.5")} />
              </button>
            </div>

            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold text-[var(--text-main)] block">
                  {t('imgOptAntiBloatTitle')}
                </span>
                <span className="text-[10px] text-[var(--text-muted)] leading-snug block">
                  {t('imgOptAntiBloatHint')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSmartAntiBloatCompression(!smartAntiBloatCompression)}
                className={cn("w-8 h-4 rounded-full relative transition-all cursor-pointer shrink-0", smartAntiBloatCompression ? "bg-cyan-600" : "surface-card-hover")}
              >
                <div className={cn("absolute top-0.5 w-3 h-3 rounded-full bg-[var(--switch-thumb)] transition-all shadow-xs", smartAntiBloatCompression ? "left-4.5" : "left-0.5")} />
              </button>
            </div>
          </div>
        </div>

        {/* Default Watermark Stamp Profile */}
        <div className="p-4 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-xl">
          <WatermarkControlsSection
            watermark={watermark}
            onChange={setWatermark}
            t={t}
          />
        </div>
      </div>
    </section>
  );
};

export interface SettingsVaultTabProps {
  isUnlocked: boolean;
  vaultAccounts: string[];
  initVault: () => void;
  onOpenHiddenWallet?: () => void;
  notify: (msg: string, type?: any) => void;
  confirmDialog: (msg: string) => Promise<boolean>;
  promptDialog: (message: string, defaultValue?: string, title?: string, inputType?: 'text' | 'password') => Promise<string | null>;
  t: (key: any) => string;
}

export const SettingsVaultTab: React.FC<SettingsVaultTabProps> = ({
  isUnlocked,
  vaultAccounts,
  initVault,
  onOpenHiddenWallet,
  notify,
  confirmDialog,
  promptDialog,
  t,
}) => {
  const [showPrivateOps, setShowPrivateOps] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem('steem_private_ops_enabled') === 'true';
    } catch {
      return false;
    }
  });

  const togglePrivateOps = () => {
    setShowPrivateOps((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('steem_private_ops_enabled', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };
  return (
    <section className="space-y-6">
      <div className="p-4 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-xl space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-cyan-500/10 rounded-full flex items-center justify-center text-cyan-400">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[var(--text-main)]">{t('vaultSecurity')}</h4>
            <p className="text-[10px] text-[var(--text-muted)] uppercase font-black tracking-tighter">
              {isUnlocked ? t('sessionActive') : t('vaultClosed')}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={async () => {
              if (isUnlocked) SecurityService.lock();
              else {
                const pin = await promptDialog(t('enterPin'), '', undefined, 'password');
                if (pin) {
                  try {
                    await SecurityService.unlock(pin);
                    initVault();
                  } catch {
                    notify(t('error'), 'error');
                  }
                }
              }
            }}
            className={cn(
              "py-2 rounded-lg font-bold text-xs transition-all border cursor-pointer",
              isUnlocked ? "bg-red-500/10 border-red-500/30 text-red-500" : "bg-green-500/10 border-green-500/30 text-green-500"
            )}
          >
            {isUnlocked ? t('lock') : t('unlock')}
          </button>
          <button
            onClick={async () => {
              if (await confirmDialog(t('confirmResetVault'))) {
                await SecurityService.clearAll();
                initVault();
                notify(t('saveSuccess'));
              }
            }}
            className="py-2 bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] rounded-lg font-bold text-xs transition-colors cursor-pointer"
          >
            {t('confirmResetVault')}
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest px-1">{t('accounts')}</label>
        <div className="space-y-2">
          {vaultAccounts.filter(Boolean).map((acc, idx) => (
            <div key={acc || `settings-vault-acc-${idx}`} className="flex items-center justify-between p-3 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-xl">
              <span className="font-bold text-cyan-400">@{acc}</span>
              <button
                onClick={async () => {
                  if (await confirmDialog(t('confirmDeleteAccount').replace('{acc}', acc))) {
                    await SecurityService.deleteAccount(acc);
                    initVault();
                  }
                }}
                className="p-1.5 text-[var(--text-muted)] hover:text-red-400 transition-colors cursor-pointer"
              >
                <Trash2 size={18} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {onOpenHiddenWallet && (
        <div className="p-4 bg-[var(--bg-main)]/40 border border-[var(--border-color)] rounded-xl space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-[var(--text-main)] block">
                {t('walletSettingsToggleTitle')}
              </span>
              <span className="text-[11px] text-[var(--text-muted)] leading-snug block mt-0.5">
                {t('walletSettingsToggleDesc')}
              </span>
            </div>
            <button
              type="button"
              onClick={togglePrivateOps}
              className={cn(
                "w-9 h-5 rounded-full relative transition-all cursor-pointer shrink-0",
                showPrivateOps ? "bg-cyan-600" : "surface-card-hover"
              )}
              aria-label={t('walletSettingsToggleTitle')}
            >
              <div
                className={cn(
                  "absolute top-0.5 w-4 h-4 rounded-full bg-[var(--switch-thumb)] transition-all shadow-xs",
                  showPrivateOps ? "left-4.5" : "left-0.5"
                )}
              />
            </button>
          </div>

          {showPrivateOps && (
            <button
              type="button"
              {...getModalPreloadHandlers(loadHiddenWalletModal)}
              onClick={onOpenHiddenWallet}
              className="w-full py-2 px-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 hover:bg-amber-500/20 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <KeyRound size={14} />
              <span>{t('walletSettingsOpenBtn')}</span>
            </button>
          )}
        </div>
      )}
    </section>
  );
};
