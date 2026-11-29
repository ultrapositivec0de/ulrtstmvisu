import React from 'react';
import { Trash2, ShieldCheck } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { SecurityService } from '../../../services/securityService';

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
      </div>
    </section>
  );
};

export interface SettingsVaultTabProps {
  isUnlocked: boolean;
  vaultAccounts: string[];
  initVault: () => void;
  notify: (msg: string, type?: any) => void;
  confirmDialog: (msg: string) => Promise<boolean>;
  promptDialog: (message: string, defaultValue?: string, title?: string, inputType?: 'text' | 'password') => Promise<string | null>;
  t: (key: any) => string;
}

export const SettingsVaultTab: React.FC<SettingsVaultTabProps> = ({
  isUnlocked,
  vaultAccounts,
  initVault,
  notify,
  confirmDialog,
  promptDialog,
  t,
}) => {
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
    </section>
  );
};
