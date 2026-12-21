import React from 'react';
import { Download, Key, CheckCircle, ExternalLink, Sparkles } from 'lucide-react';
import { SecurityService } from '../../../services/securityService';

export interface SettingsKeysTabProps {
  isUnlocked: boolean;
  pexelsApiKey: string | null;
  setPexelsApiKey: (key: string | null) => void;
  pixabayApiKey: string | null;
  setPixabayApiKey: (key: string | null) => void;
  unsplashAccessKey: string | null;
  setUnsplashAccessKey: (key: string | null) => void;
  t: (key: any) => string;
}

export const SettingsKeysTab: React.FC<SettingsKeysTabProps> = ({
  isUnlocked,
  pexelsApiKey,
  setPexelsApiKey,
  pixabayApiKey,
  setPixabayApiKey,
  unsplashAccessKey,
  setUnsplashAccessKey,
  t,
}) => {
  return (
    <section className="space-y-6">
      <div className="space-y-4">
        <div className="p-4 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-xl space-y-4">
          <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest block">{t('pexelsKey')}</label>
          <div className="relative">
            <Key size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-cyan-400" />
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              data-lpignore="true"
              data-1p-ignore="true"
              data-form-type="other"
              value={pexelsApiKey || ''}
              onChange={async (e) => {
                const val = e.target.value;
                setPexelsApiKey(val);
                if (!isUnlocked) {
                  localStorage.setItem('steem_pexels_key_raw', val);
                } else {
                  await SecurityService.savePexelsKey(val);
                }
              }}
              className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-main)] rounded-lg py-2.5 pl-9 pr-3 text-xs outline-none focus:ring-1 focus:ring-cyan-500"
              placeholder={t('pexelsKey')}
            />
          </div>
          <p className="text-[9px] text-[var(--text-muted)] leading-tight">
            {isUnlocked ? t('storedInVault') : t('storedUnencrypted')}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4">
          <div className="p-4 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-xl space-y-2">
            <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest block">Pixabay</label>
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              data-lpignore="true"
              data-1p-ignore="true"
              data-form-type="other"
              value={pixabayApiKey || ''}
              onChange={(e) => {
                const val = e.target.value;
                setPixabayApiKey(val);
                SecurityService.saveApiKey('pixabay', val);
              }}
              className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-main)] rounded-lg py-2 pl-3 pr-3 text-xs outline-none focus:ring-1 focus:ring-cyan-500"
            />
          </div>
          <div className="p-4 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-xl space-y-2">
            <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest block">Unsplash</label>
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              data-lpignore="true"
              data-1p-ignore="true"
              data-form-type="other"
              value={unsplashAccessKey || ''}
              onChange={(e) => {
                const val = e.target.value;
                setUnsplashAccessKey(val);
                SecurityService.saveApiKey('unsplashAccess', val);
              }}
              className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-main)] rounded-lg py-2 pl-3 pr-3 text-xs outline-none focus:ring-1 focus:ring-cyan-500"
            />
          </div>
        </div>
      </div>
    </section>
  );
};

export interface SettingsPwaTabProps {
  isPwaInstalled: boolean;
  deferredPrompt?: any;
  handleInstallPwa: () => void;
  setShowPwaInstructionsModal: (val: boolean) => void;
  t: (key: any) => string;
}

export const SettingsPwaTab: React.FC<SettingsPwaTabProps> = ({
  isPwaInstalled,
  deferredPrompt,
  handleInstallPwa,
  setShowPwaInstructionsModal,
  t,
}) => {
  const isEmbeddedIframe = typeof window !== 'undefined' && window.self !== window.top;
  const standaloneHref = typeof window !== 'undefined' ? window.location.href : './';

  return (
    <section className="space-y-6">
      <div className="p-6 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-2xl text-center space-y-4">
        <div className="w-16 h-16 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-2xl mx-auto flex items-center justify-center text-[var(--text-on-accent)] font-black text-2xl shadow-md shadow-cyan-500/20">S</div>
        <div>
          <h3 className="text-xl font-black tracking-tight text-[var(--text-main)]">{t('pwaSupport')}</h3>
          <p className="text-[10px] text-[var(--text-muted)] uppercase font-black tracking-[0.2em] pt-1">{t('pwaPlatformSupport')}</p>
        </div>

        <p className="text-xs text-[var(--text-muted)] leading-relaxed text-left bg-[var(--bg-card)] p-4 rounded-xl border border-[var(--border-color)]">
          {t('pwaInstallDesc')}
        </p>

        {!isPwaInstalled && deferredPrompt && (
          <div className="py-2 px-3 bg-cyan-500/10 border border-cyan-500/30 rounded-xl text-cyan-400 font-bold text-xs flex items-center justify-center gap-1.5">
            <Sparkles size={14} />
            <span>{t('pwaReadyNativeBadge')}</span>
          </div>
        )}

        {!isPwaInstalled && !deferredPrompt && isEmbeddedIframe && (
          <div className="p-3.5 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl text-left space-y-2.5">
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              {t('pwaIframeNotice')}
            </p>
            <a
              href={standaloneHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-3 rounded-xl font-bold text-xs text-cyan-400 hover:text-[var(--text-main)] bg-[var(--bg-main)]/60 border border-[var(--border-color)] hover:border-cyan-500/40 transition-colors flex items-center justify-center gap-2"
            >
              <ExternalLink size={14} />
              <span>{t('pwaOpenStandaloneTabBtn')}</span>
            </a>
          </div>
        )}

        <div className="pt-2">
          {isPwaInstalled ? (
            <div className="py-3 px-4 bg-green-500/10 border border-green-500/30 rounded-xl text-green-400 font-bold text-xs flex items-center justify-center gap-2">
              <CheckCircle size={16} />
              {t('pwaAlreadyInstalled')}
            </div>
          ) : (
            <div className="space-y-3">
              <button
                onClick={handleInstallPwa}
                className="w-full py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-md bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-[var(--text-on-accent)] shadow-cyan-500/20 active:scale-95 cursor-pointer"
              >
                <Download size={16} />
                {t('installApp')}
              </button>
              <button
                onClick={() => setShowPwaInstructionsModal(true)}
                className="w-full py-2.5 px-3 rounded-xl font-bold text-xs text-[var(--text-muted)] hover:text-cyan-400 bg-[var(--bg-card)] border border-[var(--border-color)] transition-colors cursor-pointer"
              >
                {t('pwaHowToInstall')}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
