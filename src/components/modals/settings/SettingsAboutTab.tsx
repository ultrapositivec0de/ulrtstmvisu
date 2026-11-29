import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Copy, ChevronDown, Terminal, Sparkles, User, Bot, Code, RotateCcw } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { APP_CHANGELOG, getChangelogText } from '../../../data/changelog';
import { DEFAULT_APP_AGENT } from '../../../hooks/usePostSettings';

export interface SettingsAboutTabProps {
  showAdvancedSettings: boolean;
  setShowAdvancedSettings: (val: boolean) => void;
  appAgent: string;
  setAppAgent: (val: string) => void;
  t: (key: any) => string;
}

export const SettingsAboutTab: React.FC<SettingsAboutTabProps> = ({
  showAdvancedSettings,
  setShowAdvancedSettings,
  appAgent,
  setAppAgent,
  t,
}) => {
  return (
    <section className="space-y-6">
      <div className="p-6 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-2xl text-center space-y-4">
        <div className="w-16 h-16 bg-cyan-500/10 rounded-2xl mx-auto flex items-center justify-center text-cyan-400 font-black text-2xl shadow-md shadow-cyan-500/10">S</div>
        <div>
          <h3 className="text-xl font-black tracking-tight text-[var(--text-main)]">SteemEditor <span className="text-cyan-400">Pro</span></h3>
          <p className="text-[10px] text-[var(--text-muted)] uppercase font-black tracking-[0.2em] pt-1">
            Version {(APP_CHANGELOG[0]?.version || 'v4.8.11').replace(/^v/, '')} &quot;Quantum&quot;
          </p>
        </div>
        <label className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] px-1 pt-4 block border-t border-[var(--border-color)]">Changelog &amp; Updates</label>
        <div className="mt-2 p-3 bg-[var(--bg-card)] border border-cyan-500/20 rounded-xl text-left">
          <p className="text-xs text-[var(--text-main)] font-medium">
            New in {APP_CHANGELOG[0]?.version || 'v4.8.11'}: {APP_CHANGELOG[0]?.changes[0] || ''}
          </p>
        </div>

        <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl p-3">
          {APP_CHANGELOG.map((log, index) => (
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
          ))}
        </div>

        <div className="flex justify-end pt-1">
          <button
            onClick={() => {
              navigator.clipboard.writeText(getChangelogText());
              const btn = document.getElementById('copy-changelog-btn');
              if (btn) {
                const orig = btn.innerText;
                btn.innerText = "COPIED!";
                setTimeout(() => btn.innerText = orig, 2000);
              }
            }}
            id="copy-changelog-btn"
            className="text-[9px] font-bold text-[var(--text-muted)] hover:text-cyan-400 transition-colors uppercase tracking-widest px-2.5 py-1 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg flex gap-1 items-center cursor-pointer"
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
            <motion.div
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
                        localStorage.setItem('steem_app_agent', DEFAULT_APP_AGENT);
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
                    localStorage.setItem('steem_app_agent', e.target.value);
                  }}
                  className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg p-2.5 text-xs text-[var(--text-main)] outline-none focus:ring-1 focus:ring-cyan-500 font-mono"
                  placeholder={t('appAgentPlaceholder')}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </section>
  );
};
