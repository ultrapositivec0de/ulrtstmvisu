import React, { useEffect, useState } from 'react';
import { m, AnimatePresence } from 'motion/react';
import { Copy, ChevronDown, Terminal, Sparkles, User, Bot, Code, RotateCcw, RefreshCw, ExternalLink, CheckCircle2, AlertTriangle, Compass } from 'lucide-react';
import { cn } from '../../../lib/utils';
import type { ChangelogEntry } from '../../../data/changelog';
import { DEFAULT_APP_AGENT } from '../../../hooks/usePostSettings';
import { useOnboardingStore } from '../../../store/onboardingStore';
import {
  checkForAppUpdates,
  DEFAULT_GITHUB_UPDATE_REPO,
  getConfiguredUpdateRepo,
  getCurrentAppVersion,
  getLastCachedUpdateCheck,
  getRuntimePlatformLabel,
  setConfiguredUpdateRepo,
  type UpdateCheckResult,
} from '../../../services/updateCheckService';
import { getSafeHttpHref } from '../../../utils/urlSafety';

export interface SettingsAboutTabProps {
  showAdvancedSettings: boolean;
  setShowAdvancedSettings: (val: boolean) => void;
  appAgent: string;
  setAppAgent: (val: string) => void;
  onCloseModal?: () => void;
  t: (key: any) => string;
}

export const SettingsAboutTab: React.FC<SettingsAboutTabProps> = ({
  showAdvancedSettings,
  setShowAdvancedSettings,
  appAgent,
  setAppAgent,
  onCloseModal,
  t,
}) => {
  const currentVersion = getCurrentAppVersion();
  const runtimePlatform = getRuntimePlatformLabel();
  const [updateRepo, setUpdateRepo] = useState<string>(() => getConfiguredUpdateRepo());
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(() => getLastCachedUpdateCheck());
  const [changelog, setChangelog] = useState<ChangelogEntry[]>([]);
  const [getChangelogTextFn, setGetChangelogTextFn] = useState<(() => string) | null>(null);
  const isInteractiveGuideEnabled = useOnboardingStore((s) => s.isInteractiveGuideEnabled);
  const setInteractiveGuideEnabled = useOnboardingStore((s) => s.setInteractiveGuideEnabled);
  const startTour = useOnboardingStore((s) => s.startTour);

  useEffect(() => {
    let active = true;
    import('../../../data/changelog')
      .then((mod) => {
        if (!active) return;
        setChangelog(mod.APP_CHANGELOG);
        setGetChangelogTextFn(() => mod.getChangelogText);
      })
      .catch(() => {
        // Ignore transient chunk load failures offline
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRestartTour = () => {
    onCloseModal?.();
    setTimeout(() => {
      startTour();
    }, 150);
  };

  const handleCheckUpdates = async () => {
    if (isCheckingUpdate) return;
    setIsCheckingUpdate(true);
    try {
      const res = await checkForAppUpdates(updateRepo);
      setUpdateResult(res);
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="p-6 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-2xl text-center space-y-4">
        <div className="w-16 h-16 bg-cyan-500/10 rounded-2xl mx-auto flex items-center justify-center text-cyan-400 font-black text-2xl shadow-md shadow-cyan-500/10">S</div>
        <div>
          <h3 className="text-xl font-black tracking-tight text-[var(--text-main)]">SteemEditor <span className="text-cyan-400">Pro</span></h3>
          <p className="text-[10px] text-[var(--text-muted)] uppercase font-black tracking-[0.2em] pt-1">
            {t('aboutVersionLabel')} {currentVersion} &quot;Quantum&quot; · {runtimePlatform.toUpperCase()}
          </p>
        </div>

        {/* Non-intrusive opt-in App Update Check */}
        <div className="p-3 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl text-left space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[var(--text-main)]">{t('updateCheckerTitle')}</p>
              <p className="text-[10px] text-[var(--text-muted)]">{t('updateCheckerDesc')}</p>
            </div>
            <button
              type="button"
              onClick={handleCheckUpdates}
              disabled={isCheckingUpdate}
              className="px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 transition-colors flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw size={12} className={isCheckingUpdate ? 'animate-spin' : ''} />
              {isCheckingUpdate ? t('updateCheckingBtn') : t('updateCheckNowBtn')}
            </button>
          </div>

          {updateResult && (
            <div
              className={cn(
                'p-2.5 rounded-lg border text-[11px] flex flex-wrap items-center justify-between gap-2',
                updateResult.status === 'update-available'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : updateResult.status === 'error'
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                  : 'bg-[var(--bg-main)]/70 border-[var(--border-color)] text-[var(--text-main)]'
              )}
            >
              <div className="flex items-center gap-2 min-w-0">
                {updateResult.status === 'update-available' ? (
                  <Sparkles size={14} className="shrink-0" />
                ) : updateResult.status === 'error' ? (
                  <AlertTriangle size={14} className="shrink-0" />
                ) : (
                  <CheckCircle2 size={14} className="shrink-0 text-cyan-400" />
                )}
                <span className="truncate">
                  {updateResult.status === 'update-available'
                    ? t('updateAvailableStatus').replace('{version}', `v${updateResult.latestVersion || ''}`)
                    : updateResult.status === 'error'
                    ? `${t('updateCheckFailedStatus')}: ${updateResult.errorMessage || ''}`
                    : t('updateUpToDateStatus').replace('{version}', `v${updateResult.currentVersion}`)}
                </span>
              </div>
              {getSafeHttpHref(updateResult.releaseUrl) && (
                <a
                  href={getSafeHttpHref(updateResult.releaseUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-cyan-400 hover:text-cyan-300 underline-offset-2 hover:underline shrink-0"
                >
                  {t('updateViewReleaseLink')}
                  <ExternalLink size={11} />
                </a>
              )}
            </div>
          )}
        </div>

        {/* Interactive Guided Tour, Live Guide & Editor Hints */}
        <div className="p-3 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl text-left space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[var(--text-main)] flex items-center gap-1.5">
                <Compass size={14} className="text-cyan-400" />
                {t('onboardingSettingsTitle')}
              </p>
              <p className="text-[10px] text-[var(--text-muted)]">{t('onboardingSettingsDesc')}</p>
            </div>
            <button
              type="button"
              onClick={handleRestartTour}
              className="px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-cyan-600 hover:bg-cyan-500 text-on-accent transition-colors cursor-pointer"
            >
              {t('onboardingRestartTourBtn')}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--border-color)]/60">
            <div>
              <p className="text-xs font-semibold text-[var(--text-main)]">{t('onboardingLiveGuideTitle')}</p>
              <p className="text-[10px] text-[var(--text-muted)]">{t('onboardingLiveGuideDesc')}</p>
            </div>
            <button
              type="button"
              onClick={() => setInteractiveGuideEnabled(!isInteractiveGuideEnabled)}
              aria-pressed={isInteractiveGuideEnabled}
              className={cn(
                'w-10 h-5 rounded-full transition-all relative shrink-0 cursor-pointer border',
                isInteractiveGuideEnabled
                  ? 'bg-cyan-600 border-cyan-500'
                  : 'bg-[var(--bg-main)] border-[var(--border-color)]'
              )}
            >
              <div
                className={cn(
                  'absolute top-0.5 w-3.5 h-3.5 rounded-full bg-[var(--switch-thumb)] transition-all shadow-xs',
                  isInteractiveGuideEnabled ? 'left-5' : 'left-0.5'
                )}
              />
            </button>
          </div>
        </div>

        <label className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] px-1 pt-2 block border-t border-[var(--border-color)]">Changelog &amp; Updates</label>
        <div className="mt-2 p-3 bg-[var(--bg-card)] border border-cyan-500/20 rounded-xl text-left">
          <p className="text-xs text-[var(--text-main)] font-medium">
            New in {changelog[0]?.version || `v${currentVersion}`}{changelog[0]?.changes[0] ? `: ${changelog[0].changes[0]}` : ''}
          </p>
        </div>

        <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl p-3">
          {changelog.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] animate-pulse">{t('loadingModal')}</p>
          ) : (
            changelog.map((log, index) => (
              <div key={`${log.version}-${index}`} className={cn("space-y-1", index > 0 && "pt-2 border-t border-[var(--border-color)]/50")}>
                <div className="flex items-center gap-2">
                  <span className={cn("text-[10px] font-bold px-1.5 py-0.5 rounded", index === 0 ? "text-cyan-400 bg-cyan-500/10" : "text-[var(--text-muted)] bg-[var(--bg-main)]")}>{log.version}</span>
                  <span className="text-[9px] text-[var(--text-muted)]">{log.date}</span>
                </div>
                <ul className={cn("text-xs list-inside list-disc pl-1 leading-snug", index === 0 ? "text-[var(--text-main)] space-y-1.5" : "text-[var(--text-muted)] space-y-1")}>
                  {log.changes.map((change, i) => (
                    <li key={i}>{change}</li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>

        <div className="flex justify-end pt-1">
          <button
            disabled={!getChangelogTextFn}
            onClick={() => {
              if (!getChangelogTextFn) return;
              navigator.clipboard.writeText(getChangelogTextFn());
              const btn = document.getElementById('copy-changelog-btn');
              if (btn) {
                const orig = btn.innerText;
                btn.innerText = "COPIED!";
                setTimeout(() => btn.innerText = orig, 2000);
              }
            }}
            id="copy-changelog-btn"
            className="text-[9px] font-bold text-[var(--text-muted)] hover:text-cyan-400 transition-colors uppercase tracking-widest px-2.5 py-1 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg flex gap-1 items-center cursor-pointer disabled:opacity-50"
          >
            <Copy size={11} /> COPY LOG
          </button>
        </div>
      </div>

      <div className="space-y-4 pt-2 text-left">
        {/* Credits & Development */}
        <div className="space-y-3">
          <label className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] px-1 flex items-center gap-1.5">
            <Sparkles size={12} className="text-cyan-400" /> {t('credits')}
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-xl space-y-2 hover:border-[var(--border-focus)] transition-all">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-500/10 text-blue-400 rounded-lg">
                  <User size={16} />
                </div>
                <div>
                  <span className="text-xs font-bold text-[var(--text-main)] block">{t('humanCredits')}</span>
                  <span className="text-[9px] text-[var(--text-muted)] font-medium">{t('developer')} / {t('architectRole')}</span>
                </div>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-snug">{t('humanTasks')}</p>
            </div>

            <div className="p-3.5 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-xl space-y-2 hover:border-[var(--border-focus)] transition-all">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-cyan-500/10 text-cyan-400 rounded-lg">
                  <Bot size={16} />
                </div>
                <div>
                  <span className="text-xs font-bold text-cyan-400 block">{t('aiCredits')}</span>
                  <span className="text-[9px] text-[var(--text-muted)] font-medium">{t('techImplementationRole')}</span>
                </div>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-snug">{t('aiTasks')}</p>
            </div>
          </div>

          <div className="p-2.5 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl flex items-center justify-between text-[10px] text-[var(--text-muted)] px-3">
            <span className="flex items-center gap-1.5">
              <Code size={12} className="text-cyan-400" /> {t('license')}: Apache 2.0 (Open Source)
            </span>
            <span className="text-[var(--text-muted)] font-mono text-[9px]">© 2026 SteemEditor Pro</span>
          </div>
        </div>

        <div className="pt-2">
          <label className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] px-1">{t('npmPackagesAudit')}</label>
          <div className="mt-2 space-y-2 max-h-64 overflow-y-auto custom-scrollbar pr-1">
            {[
              { n: 'react', v: '19.0.0', d: t('pkgDesc_react') },
              { n: '@blazeapps/dsteem', v: '0.12.2', d: t('pkgDesc_dsteem') },
              { n: 'motion', v: '13.1.0', d: t('pkgDesc_motion') },
              { n: 'marked', v: '18.0.7', d: t('pkgDesc_marked') },
              { n: 'dompurify', v: '3.4.13', d: t('pkgDesc_dompurify') },
              { n: 'lucide-react', v: '1.31.0', d: t('pkgDesc_lucide') },
              { n: 'buffer', v: '6.0.3', d: t('pkgDesc_buffer') },
              { n: 'fflate', v: '0.8.3', d: t('pkgDesc_fflate') },
              { n: 'exifreader', v: '4.38.1', d: t('pkgDesc_exifreader') },
              { n: 'idb-keyval', v: '6.2.2', d: t('pkgDesc_idb') },
              { n: 'idiomorph', v: '0.7.4', d: t('pkgDesc_idiomorph') },
              { n: 'zustand', v: '5.0.14', d: t('pkgDesc_zustand') }
            ].map(pkg => (
              <div key={pkg.n} className="p-2.5 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-xl flex flex-col gap-1 hover:border-[var(--border-focus)] transition-all">
                <div className="flex justify-between items-center">
                  <span className="text-[11px] font-black text-cyan-400 font-mono leading-none">{pkg.n}</span>
                  <span className="text-[9px] text-[var(--text-muted)] font-mono font-bold">v.{pkg.v} (STABLE)</span>
                </div>
                <p className="text-[10px] text-[var(--text-muted)] leading-normal">{pkg.d}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="text-[9px] text-[var(--text-muted)] italic px-2 text-center pt-2">{t('aboutSecurityDisclaimer')}</p>
      </div>

      <section className="space-y-4 border-t border-[var(--border-color)] pt-6">
        <button
          onClick={() => setShowAdvancedSettings(!showAdvancedSettings)}
          className="flex items-center gap-2 w-full text-left cursor-pointer"
        >
          <ChevronDown className={cn("text-[var(--text-muted)] transition-transform", showAdvancedSettings && "rotate-180")} size={20} />
          <h3 className="text-sm font-bold flex items-center gap-2 text-[var(--text-main)]">
            <Terminal size={20} className="text-cyan-400" /> {t('advanced')}
          </h3>
        </button>

        <AnimatePresence>
          {showAdvancedSettings && (
            <m.div
              key="settings-advanced-panel"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="space-y-4 bg-[var(--bg-main)]/60 p-4 rounded-xl border border-[var(--border-color)] overflow-hidden"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase block">{t('appAgent')}</label>
                  {appAgent !== DEFAULT_APP_AGENT && (
                    <button
                      type="button"
                      onClick={() => {
                        setAppAgent(DEFAULT_APP_AGENT);
                      }}
                      className="text-[9px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-mono transition-colors cursor-pointer"
                      title={DEFAULT_APP_AGENT}
                    >
                      <RotateCcw size={10} /> {DEFAULT_APP_AGENT}
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={appAgent}
                  onChange={e => {
                    setAppAgent(e.target.value);
                  }}
                  className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg p-2.5 text-xs text-[var(--text-main)] outline-none focus:ring-1 focus:ring-cyan-500 font-mono"
                  placeholder={t('appAgentPlaceholder')}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase block">{t('updateRepoSlugLabel')}</label>
                  {updateRepo !== DEFAULT_GITHUB_UPDATE_REPO && (
                    <button
                      type="button"
                      onClick={() => {
                        const normalized = setConfiguredUpdateRepo(DEFAULT_GITHUB_UPDATE_REPO);
                        setUpdateRepo(normalized);
                      }}
                      className="text-[9px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-mono transition-colors cursor-pointer"
                    >
                      <RotateCcw size={10} /> {DEFAULT_GITHUB_UPDATE_REPO}
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={updateRepo}
                  onChange={(e) => {
                    setUpdateRepo(e.target.value);
                  }}
                  onBlur={() => {
                    const normalized = setConfiguredUpdateRepo(updateRepo);
                    setUpdateRepo(normalized);
                  }}
                  className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg p-2.5 text-xs text-[var(--text-main)] outline-none focus:ring-1 focus:ring-cyan-500 font-mono"
                  placeholder={DEFAULT_GITHUB_UPDATE_REPO}
                />
              </div>
            </m.div>
          )}
        </AnimatePresence>
      </section>
    </section>
  );
};
