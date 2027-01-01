import React, { useEffect, useState } from 'react';
import { 
  X, 
  Shield, 
  Terminal, 
  ChevronRight, 
  FileText, 
  Copy,
  Sparkles,
  User,
  Bot,
  Code,
  RotateCcw
} from 'lucide-react';
import { BaseModal } from './BaseModal';
import { cn } from '../../lib/utils';
import { DEFAULT_APP_AGENT } from '../../hooks/usePostSettings';

interface ChangelogEntry {
  version: string;
  date: string;
  changes: string[];
}

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
  appAgent: string;
  setAppAgent: (val: string) => void;
  t: (key: any) => string;
}

export const AboutModal: React.FC<AboutModalProps> = ({
  isOpen,
  onClose,
  appAgent,
  setAppAgent,
  t
}) => {
  const [changelog, setChangelog] = useState<ChangelogEntry[]>([]);
  const [getChangelogTextFn, setGetChangelogTextFn] = useState<(() => string) | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    import('../../data/changelog')
      .then((mod) => {
        if (!active) return;
        setChangelog(mod.APP_CHANGELOG);
        setGetChangelogTextFn(() => mod.getChangelogText);
      })
      .catch(() => {
        // Ignore transient chunk load failures in offline view
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      size="2xl"
      hideHeader
      modalKey="modal-about"
      bodyClassName="p-6 sm:p-8 relative"
    >
      <button 
        onClick={onClose}
        className="absolute top-6 right-6 p-1.5 text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--border-color)] rounded-xl transition-colors z-10"
        aria-label={t('close')}
      >
        <X size={20} />
      </button>

      <div className="text-center mb-8">
          <div className="w-20 h-20 bg-cyan-500 rounded-2xl flex items-center justify-center text-on-accent text-4xl font-bold mx-auto mb-6 shadow-none">U</div>
          <h2 className="text-3xl font-bold mb-2 tracking-tight">Ultra Steem <span className="text-cyan-400">Editor</span></h2>
          <p className="text-muted-token text-sm max-w-sm mx-auto leading-relaxed mb-4">{t('aboutDesc')}</p>
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-cyan-500/10 border border-cyan-500/20 rounded-full text-[10px] font-bold text-cyan-400 uppercase tracking-widest">
            <Shield size={14} /> Web Crypto AES-GCM Secured
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-left">
          {/* Credits Section */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-cyan-400 uppercase tracking-widest flex items-center gap-2">
              <Sparkles size={16} /> {t('credits')}
            </h3>
            
            <div className="space-y-3">
              {/* Human Role */}
              <div className="p-3 bg-[var(--bg-main)]/60 border border-token rounded-xl space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-blue-500/10 text-blue-400 rounded-lg">
                    <User size={14} />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-primary block">{t('humanCredits')}</span>
                    <span className="text-[9px] text-muted-token font-medium">{t('developer')} / {t('architectRole')}</span>
                  </div>
                </div>
                <p className="text-[10px] text-muted-token leading-snug">
                  {t('humanTasks')}
                </p>
              </div>

              {/* AI Role */}
              <div className="p-3 bg-[var(--bg-main)]/60 border border-token rounded-xl space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-cyan-500/10 text-cyan-400 rounded-lg">
                    <Bot size={14} />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-cyan-400 block">{t('aiCredits')}</span>
                    <span className="text-[9px] text-muted-token font-medium">{t('techDevRole')}</span>
                  </div>
                </div>
                <p className="text-[10px] text-muted-token leading-snug">
                  {t('aiTasks')}
                </p>
              </div>

              <div className="p-2 bg-[var(--bg-main)]/40 border border-subtle-token rounded-xl flex items-center justify-between text-[10px] text-muted-token px-3">
                <span className="flex items-center gap-1.5">
                  <Code size={12} className="text-cyan-400" /> {t('license')}: Apache 2.0 (Open Source)
                </span>
                <span className="text-muted-token font-mono text-[9px]">© 2026</span>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-bold text-muted-token uppercase tracking-widest">{t('appAgent')}</label>
                  {appAgent !== DEFAULT_APP_AGENT && (
                    <button
                      type="button"
                      onClick={() => {
                        setAppAgent(DEFAULT_APP_AGENT);
                      }}
                      className="text-[9px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-mono transition-colors"
                      title={DEFAULT_APP_AGENT}
                    >
                      <RotateCcw size={10} /> {DEFAULT_APP_AGENT}
                    </button>
                  )}
                </div>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    value={appAgent} 
                    onChange={(e) => {
                      setAppAgent(e.target.value);
                    }}
                    className="flex-1 surface-input border rounded-lg px-3 py-2 text-xs font-mono text-cyan-400 focus:outline-none focus:border-cyan-500/50"
                  />
                </div>
                <p className="text-[9px] text-muted-token italic">{t('appAgentDesc')}</p>
              </div>
            </div>
          </div>

          {/* Tech Stack Section */}
          <div className="space-y-6">
            <div>
              <h3 className="text-xs font-bold text-muted-token uppercase tracking-widest mb-3 flex items-center gap-2">
                 <Terminal size={18} /> {t('packagesUsed')}
              </h3>
              <div className="mt-2 space-y-2 max-h-48 overflow-y-auto custom-scrollbar pr-1">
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
                  <div key={pkg.n} className="p-2 bg-[var(--bg-main)]/60 border border-token rounded-xl flex flex-col gap-0.5">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-black text-cyan-400 font-mono leading-none">{pkg.n}</span>
                      <span className="text-[8px] text-muted-token font-mono font-bold">v.{pkg.v}</span>
                    </div>
                    <p className="text-[9px] text-muted-token leading-normal">{pkg.d}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2">
              <a
                href="https://github.com/ultrapositivecode/steem-editor-pro-react"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 surface-card hover:surface-card-hover text-primary rounded-2xl font-bold transition-all flex items-center justify-center gap-2 border border-subtle-token group"
              >
                 GitHub <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
              </a>
            </div>
          </div>
          
          {/* Changelog Section */}
          <div className="col-span-1 md:col-span-2 space-y-4 pt-6 mt-2 border-t border-token">
            <div className="flex items-center justify-between">
               <h3 className="text-xs font-bold text-cyan-400 uppercase tracking-widest flex items-center gap-2">
                 <FileText size={18} /> Changelog & Updates
               </h3>
               <button 
                 disabled={!getChangelogTextFn}
                 onClick={() => {
                   if (!getChangelogTextFn) return;
                   navigator.clipboard.writeText(getChangelogTextFn());
                   const btn = document.getElementById('copy-log-btn');
                   if (btn) {
                     const orig = btn.innerText;
                     btn.innerText = "COPIED!";
                     setTimeout(() => {
                       btn.innerText = orig;
                     }, 2000);
                   }
                 }}
                 id="copy-log-btn"
                 className="text-[9px] font-bold text-muted-token hover:text-cyan-400 transition-colors uppercase tracking-widest px-2 py-1 bg-[var(--bg-card)]/50 rounded flex gap-1 items-center disabled:opacity-50"
               >
                 <Copy size={10} /> COPY LOG
               </button>
            </div>
            
            <div className="space-y-4 max-h-48 overflow-y-auto custom-scrollbar surface-sidebar border border-token rounded-xl p-4">
               {changelog.length === 0 ? (
                 <p className="text-xs text-muted-token animate-pulse">{t('loadingModal')}</p>
               ) : (
                 changelog.map((log, index) => (
                   <div key={`${log.version}-${index}`} className={cn("space-y-2", index > 0 && "pt-3 border-t border-subtle-token")}>
                     <div className="flex items-center gap-2">
                       <span className={cn("text-xs font-bold px-2 py-0.5 rounded", index === 0 ? "text-cyan-400 bg-cyan-500/10" : "text-muted-token surface-card")}>{log.version}</span>
                       <span className="text-[10px] text-muted-token">{log.date}</span>
                     </div>
                     <ul className={cn("text-sm list-inside list-disc space-y-2 pl-1", index === 0 ? "text-secondary" : "text-muted-token space-y-1")}>
                       {log.changes.map((change, i) => (
                         <li key={i}>{change}</li>
                       ))}
                     </ul>
                   </div>
                 ))
               )}
             </div>
          </div>
        </div>
    </BaseModal>
  );
};
