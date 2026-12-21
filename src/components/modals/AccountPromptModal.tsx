import React from 'react';
import { AtSign, Compass } from 'lucide-react';
import { BaseModal } from './BaseModal';
import { cn } from '../../lib/utils';
import { useOnboardingStore } from '../../store/onboardingStore';

export interface AccountPromptModalProps {
  showAccountPrompt: boolean;
  setShowAccountPrompt: (show: boolean) => void;
  username: string;
  setUsername: (username: string) => void;
  autoInbox?: boolean;
  setAutoInbox?: (auto: boolean) => void;
  t: (key: any) => string;
}

export const AccountPromptModal: React.FC<AccountPromptModalProps> = ({
  showAccountPrompt,
  setShowAccountPrompt,
  username,
  setUsername,
  autoInbox = false,
  setAutoInbox,
  t,
}) => {
  const isInteractiveGuideEnabled = useOnboardingStore((s) => s.isInteractiveGuideEnabled);
  const setInteractiveGuideEnabled = useOnboardingStore((s) => s.setInteractiveGuideEnabled);

  return (
    <BaseModal
      isOpen={showAccountPrompt}
      onClose={() => setShowAccountPrompt(false)}
      size="sm"
      priority="critical"
      icon={AtSign}
      title={t('welcomeTitle')}
      modalKey="modal-account-prompt"
      backdropClassName="bg-transparent"
      className="max-w-sm"
      footer={
        <div className="p-4 border-t border-[var(--border-color)] bg-[var(--bg-main)]/60 flex flex-col gap-2">
          <button 
            type="button"
            onClick={() => setShowAccountPrompt(false)}
            className="w-full py-2.5 sm:py-3 bg-[rgb(var(--accent-color))] hover:opacity-90 text-[var(--text-on-accent)] font-bold rounded-xl shadow-md shadow-cyan-900/30 transition-all active:scale-95 text-xs sm:text-sm uppercase cursor-pointer"
          >
            {t('saveAndStart')}
          </button>
          <button 
            type="button"
            onClick={() => setShowAccountPrompt(false)}
            className="w-full text-[10px] sm:text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] font-medium py-1 transition-colors cursor-pointer"
          >
            {t('skipForNow')}
          </button>
        </div>
      }
    >
      <div className="p-5 sm:p-6 text-center space-y-4">
        <div className="w-14 h-14 sm:w-16 sm:h-16 bg-cyan-500/10 border border-cyan-500/20 text-[var(--accent)] rounded-2xl flex items-center justify-center mx-auto">
          <AtSign size={32} className="sm:size-[36px]" />
        </div>

        <p className="text-[var(--text-muted)] text-xs sm:text-sm leading-relaxed">
          {t('welcomeDesc')}
        </p>
        
        <div className="text-left space-y-1.5 pt-1">
          <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest block">
            {t('usernameNoAt')}
          </label>
          <input 
            type="text"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            data-lpignore="true"
            data-form-type="other"
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase().trim())}
            placeholder={t('usernamePlaceholder')}
            className="w-full bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl px-4 py-2.5 text-[var(--text-main)] outline-none focus:ring-1 focus:ring-cyan-500 focus:border-cyan-500 transition-all font-bold placeholder:text-[var(--text-muted)] text-sm"
            onKeyDown={(e) => e.key === 'Enter' && setShowAccountPrompt(false)}
            autoFocus
          />
        </div>

        {setAutoInbox && (
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-[var(--text-muted)] font-medium text-left">{t('welcomeAutoInboxLabel')}</span>
            <button
              type="button"
              onClick={() => setAutoInbox(!autoInbox)}
              aria-pressed={autoInbox}
              className={cn(
                "px-3 py-1 rounded-lg text-xs font-bold transition-all border shrink-0 cursor-pointer",
                autoInbox
                  ? "bg-[rgb(var(--accent-color)/0.16)] text-[var(--accent)] border-[var(--accent)]"
                  : "bg-[var(--bg-main)] text-[var(--text-muted)] border-[var(--border-color)]"
              )}
            >
              {autoInbox ? t('on') : t('off')}
            </button>
          </div>
        )}

        {/* Opt-in Interactive Live Onboarding Proposal */}
        <div className="p-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)]/70 text-left space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--text-main)] flex items-center gap-1.5 min-w-0">
              <Compass size={14} className="text-[var(--accent)] shrink-0" />
              <span className="truncate">{t('welcomeOnboardingTitle')}</span>
            </span>
            <button
              type="button"
              onClick={() => setInteractiveGuideEnabled(!isInteractiveGuideEnabled)}
              aria-pressed={isInteractiveGuideEnabled}
              className={cn(
                "px-3 py-1 rounded-lg text-xs font-bold transition-all border shrink-0 cursor-pointer",
                isInteractiveGuideEnabled
                  ? "bg-[rgb(var(--accent-color)/0.16)] text-[var(--accent)] border-[var(--accent)]"
                  : "bg-[var(--bg-main)] text-[var(--text-muted)] border-[var(--border-color)] hover:text-[var(--text-main)]"
              )}
            >
              {isInteractiveGuideEnabled ? t('on') : t('off')}
            </button>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] leading-snug">
            {t('welcomeOnboardingDesc')}
          </p>
        </div>
      </div>
    </BaseModal>
  );
};
