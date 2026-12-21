import React from 'react';
import { Lock, Image as ImageIcon } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { SecurityService } from '../../../services/securityService';

export interface KeysMediaApiSectionProps {
  isUnlocked: boolean;
  performanceMode: boolean;
  setPerformanceMode?: (val: boolean) => void;
  pexelsApiKey: string | null;
  setPexelsApiKey: (key: string | null) => void;
  pixabayApiKey: string | null;
  setPixabayApiKey: (key: string | null) => void;
  unsplashAccessKey: string | null;
  setUnsplashAccessKey: (key: string | null) => void;
  tempPexelsKey: string;
  setTempPexelsKey: (val: string) => void;
  tempPixabayKey: string;
  setTempPixabayKey: (val: string) => void;
  tempUnsplashAccessKey: string;
  setTempUnsplashAccessKey: (val: string) => void;
  savePexelsUnencrypted: boolean;
  setSavePexelsUnencrypted: (val: boolean) => void;
  notify: (msg: string, type?: any) => void;
  confirmDialog: (msg: string) => Promise<boolean>;
  t: (key: any) => string;
}

export const KeysMediaApiSection: React.FC<KeysMediaApiSectionProps> = ({
  isUnlocked,
  performanceMode,
  setPerformanceMode,
  pexelsApiKey,
  setPexelsApiKey,
  pixabayApiKey,
  setPixabayApiKey,
  unsplashAccessKey,
  setUnsplashAccessKey,
  tempPexelsKey,
  setTempPexelsKey,
  tempPixabayKey,
  setTempPixabayKey,
  tempUnsplashAccessKey,
  setTempUnsplashAccessKey,
  savePexelsUnencrypted,
  setSavePexelsUnencrypted,
  notify,
  confirmDialog,
  t,
}) => {
  return (
    <div className="space-y-4 pt-4 border-t border-[var(--border-color)]">
      <h3 className="text-xs sm:text-sm font-bold flex items-center gap-2 text-[var(--text-main)]">
        <ImageIcon size={18} className="text-cyan-400" /> {t('additional')}
      </h3>

      <div className="flex flex-col gap-4 bg-[var(--bg-main)]/40 p-4 rounded-xl border border-[var(--border-color)]">
        <div className="flex items-center justify-between">
          <div className="flex flex-col pr-3">
            <span className="text-xs font-bold text-[var(--text-main)]">{t('performanceMode')}</span>
            <span className="text-[10px] text-[var(--text-muted)]">{t('performanceDesc')}</span>
          </div>
          <button
            onClick={() => setPerformanceMode?.(!performanceMode)}
            className={cn(
              "w-10 h-5 rounded-full transition-all relative cursor-pointer border border-transparent",
              performanceMode ? "bg-cyan-600 border-cyan-500" : "bg-[var(--bg-card)] border-[var(--border-color)]"
            )}
          >
            <div className={cn(
              "absolute top-0.5 w-3.5 h-3.5 rounded-full bg-[var(--switch-thumb)] shadow-xs transition-all",
              performanceMode ? "left-5" : "left-0.5"
            )} />
          </button>
        </div>
      </div>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">{t('pexelsKey')}</label>
            {!savePexelsUnencrypted && !isUnlocked && (
              <span className="text-[9px] text-amber-400 flex items-center gap-1"><Lock size={10} /> {t('unlockVaultToSaveHint')}</span>
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              data-lpignore="true"
              data-1p-ignore="true"
              data-form-type="other"
              className="flex-1 bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-main)] rounded-xl px-3.5 py-2 text-xs sm:text-sm focus:ring-1 focus:ring-cyan-500 outline-none transition-all placeholder:text-[var(--text-muted)]"
              placeholder={pexelsApiKey ? '••••••••' : t('pexelsKey')}
              value={tempPexelsKey}
              onChange={e => setTempPexelsKey(e.target.value)}
            />
            <button
              onClick={async () => {
                if (!tempPexelsKey.trim()) return;
                try {
                  if (savePexelsUnencrypted) {
                    localStorage.setItem('steem_pexels_key_raw', tempPexelsKey.trim());
                  } else {
                    await SecurityService.savePexelsKey(tempPexelsKey.trim());
                  }
                  setPexelsApiKey(tempPexelsKey.trim());
                  setTempPexelsKey('');
                  notify(t('saveSuccess'));
                } catch (err: any) {
                  notify(err.message, 'error');
                }
              }}
              className="px-4 py-2 bg-[var(--bg-main)] hover:bg-[var(--border-color)] text-[var(--text-main)] border border-[var(--border-color)] rounded-xl text-xs font-bold cursor-pointer transition-colors"
            >
              {t('save')}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">{t('pixabayKey')}</label>
          <div className="flex gap-2">
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              data-lpignore="true"
              data-1p-ignore="true"
              data-form-type="other"
              className="flex-1 bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-main)] rounded-xl px-3.5 py-2 text-xs sm:text-sm focus:ring-1 focus:ring-cyan-500 outline-none transition-all placeholder:text-[var(--text-muted)]"
              placeholder={pixabayApiKey ? '••••••••' : t('pixabayKey')}
              value={tempPixabayKey}
              onChange={e => setTempPixabayKey(e.target.value)}
            />
            <button
              onClick={async () => {
                if (!tempPixabayKey.trim()) return;
                try {
                  if (savePexelsUnencrypted) {
                    localStorage.setItem('steem_pixabay_key', tempPixabayKey.trim());
                  } else {
                    await SecurityService.saveApiKey('pixabay', tempPixabayKey.trim());
                  }
                  setPixabayApiKey(tempPixabayKey.trim());
                  setTempPixabayKey('');
                  notify(t('saveSuccess'));
                } catch (e: any) {
                  notify(e.message, 'error');
                }
              }}
              className="px-4 py-2 bg-[var(--bg-main)] hover:bg-[var(--border-color)] text-[var(--text-main)] border border-[var(--border-color)] rounded-xl text-xs font-bold cursor-pointer transition-colors"
            >
              {t('save')}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">{t('unsplashAccessKey')}</label>
          <div className="flex gap-2">
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              data-lpignore="true"
              data-1p-ignore="true"
              data-form-type="other"
              className="flex-1 bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-main)] rounded-xl px-3.5 py-2 text-xs sm:text-sm focus:ring-1 focus:ring-cyan-500 outline-none transition-all placeholder:text-[var(--text-muted)]"
              placeholder={unsplashAccessKey ? '••••••••' : t('unsplashAccessKey')}
              value={tempUnsplashAccessKey}
              onChange={e => setTempUnsplashAccessKey(e.target.value)}
            />
            <button
              onClick={async () => {
                if (!tempUnsplashAccessKey.trim()) return;
                try {
                  if (savePexelsUnencrypted) {
                    localStorage.setItem('steem_unsplash_access_key', tempUnsplashAccessKey.trim());
                  } else {
                    await SecurityService.saveApiKey('unsplashAccess', tempUnsplashAccessKey.trim());
                  }
                  setUnsplashAccessKey(tempUnsplashAccessKey.trim());
                  setTempUnsplashAccessKey('');
                  notify(t('saveSuccess'));
                } catch (e: any) {
                  notify(e.message, 'error');
                }
              }}
              className="px-4 py-2 bg-[var(--bg-main)] hover:bg-[var(--border-color)] text-[var(--text-main)] border border-[var(--border-color)] rounded-xl text-xs font-bold cursor-pointer transition-colors"
            >
              {t('save')}
            </button>
          </div>
        </div>

        <label className="flex items-center gap-2 mt-2 cursor-pointer">
          <input
            type="checkbox"
            checked={savePexelsUnencrypted}
            onChange={e => {
              setSavePexelsUnencrypted(e.target.checked);
              localStorage.setItem('steem_pexels_unencrypted', String(e.target.checked));
            }}
            className="rounded border-[var(--border-color)] text-cyan-500 focus:ring-cyan-500 bg-[var(--bg-card)]"
          />
          <span className="text-xs text-[var(--text-muted)]">{t('saveUnencrypted')}</span>
        </label>

        <div className="pt-2">
          <button
            onClick={async () => {
              if (await confirmDialog(t('confirmClearApiKeys'))) {
                setPexelsApiKey('');
                setPixabayApiKey('');
                setUnsplashAccessKey('');
                localStorage.removeItem('steem_pexels_key_raw');
                localStorage.removeItem('steem_pixabay_key');
                localStorage.removeItem('steem_unsplash_app_id');
                localStorage.removeItem('steem_unsplash_access_key');
                localStorage.removeItem('steem_unsplash_secret_key');
                await SecurityService.clearAllApiKeys();
                notify(t('keysCleared'));
              }
            }}
            className="text-xs text-red-400 hover:text-red-300 underline cursor-pointer"
          >
            {t('clearApiKeys')}
          </button>
        </div>
      </div>
    </div>
  );
};
