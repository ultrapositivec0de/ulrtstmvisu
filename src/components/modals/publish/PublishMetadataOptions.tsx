import React from 'react';
import { Check, CheckCircle, AtSign, X } from 'lucide-react';
import { cn } from '../../../lib/utils';

export interface PublishTitleFieldProps {
  pubTitle: string;
  setPubTitle: (title: string) => void;
  editingPermlink: string | null;
  editingOriginalTitle: string | null;
  allowTitleChangeInEdit: boolean;
  setAllowTitleChangeInEdit?: (v: boolean) => void;
  setIsPubTitleManuallyEdited?: (v: boolean) => void;
  removeTitleLine: boolean;
  setRemoveTitleLine: (val: boolean) => void;
  t: (key: any) => string;
}

export const PublishTitleField: React.FC<PublishTitleFieldProps> = ({
  pubTitle,
  setPubTitle,
  editingPermlink,
  editingOriginalTitle,
  allowTitleChangeInEdit,
  setAllowTitleChangeInEdit,
  setIsPubTitleManuallyEdited,
  removeTitleLine,
  setRemoveTitleLine,
  t,
}) => {
  return (
    <div>
      <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase mb-1 block">{t('title')}</label>
      <input
        type="text"
        value={(editingPermlink && !allowTitleChangeInEdit && editingOriginalTitle != null) ? editingOriginalTitle : (pubTitle || '')}
        readOnly={Boolean(editingPermlink && !allowTitleChangeInEdit)}
        onChange={e => {
          const val = e.target.value;
          setPubTitle(val);
          if (!editingPermlink) {
            setIsPubTitleManuallyEdited?.(val.trim().length > 0);
          }
        }}
        className={cn(
          "w-full border border-[var(--border-color)] text-[var(--text-main)] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm outline-none focus:ring-1 focus:ring-cyan-500 transition-all",
          editingPermlink && !allowTitleChangeInEdit
            ? "bg-[var(--bg-main)]/60 opacity-80 cursor-not-allowed"
            : "bg-[var(--bg-card)]"
        )}
        placeholder={t('title')}
      />
      {editingPermlink ? (
        <label key="pub-edit-title-label" className="flex items-center gap-2 mt-2 min-h-[40px] cursor-pointer group">
          <div className="relative flex items-center justify-center">
            <input
              key="pub-edit-title-checkbox"
              type="checkbox"
              checked={Boolean(allowTitleChangeInEdit)}
              onChange={(e) => {
                const checked = e.target.checked;
                setAllowTitleChangeInEdit?.(checked);
                if (!checked && editingOriginalTitle != null) {
                  setPubTitle(editingOriginalTitle);
                }
              }}
              className="sr-only"
            />
            <div className={cn("w-4 h-4 rounded border flex items-center justify-center transition-colors", allowTitleChangeInEdit ? "bg-amber-500 border-amber-500" : "border-[var(--border-color)] group-hover:border-[var(--border-focus)]")}>
              {allowTitleChangeInEdit && <Check size={12} className="text-white" />}
            </div>
          </div>
          <span className="text-xs text-[var(--text-muted)] group-hover:text-[var(--text-main)] leading-snug">{t('editModeAllowTitleChange')}</span>
        </label>
      ) : (
        <label key="pub-remove-title-label" className="flex items-center gap-2 mt-2 cursor-pointer group">
          <div className="relative flex items-center justify-center">
            <input
              key="pub-remove-title-checkbox"
              type="checkbox"
              checked={Boolean(removeTitleLine)}
              onChange={(e) => {
                setRemoveTitleLine(e.target.checked);
                localStorage.setItem('steem_remove_title_line', e.target.checked.toString());
              }}
              className="sr-only"
            />
            <div className={cn("w-4 h-4 rounded border flex items-center justify-center transition-colors", removeTitleLine ? "bg-cyan-500 border-cyan-500" : "border-[var(--border-color)] group-hover:border-[var(--border-focus)]")}>
              {removeTitleLine && <Check size={12} className="text-on-accent" />}
            </div>
          </div>
          <span className="text-xs text-[var(--text-muted)] group-hover:text-[var(--text-main)]">{t('removeFirstLine')}</span>
        </label>
      )}
    </div>
  );
};

export interface PublishRewardAndStatusProps {
  rewardType: string;
  setRewardType: (reward: any) => void;
  contentForPublish: string;
  pubLog: { msg: string; type: 'success' | 'error' | 'loading' | null };
  t: (key: any) => string;
}

export const PublishRewardTypeSelector: React.FC<{
  rewardType: string;
  setRewardType: (reward: any) => void;
  t: (key: any) => string;
}> = ({ rewardType, setRewardType, t }) => (
  <div className="pt-3 border-t border-[var(--border-color)] space-y-2">
    <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase">{t('rewardType')}</label>
    <div className="grid grid-cols-3 gap-1.5">
      {(['50', 'SP', '0'] as const).map((type, idx) => (
        <button
          key={`pub-reward-type-${type}-${idx}`}
          onClick={() => {
            setRewardType(type);
            localStorage.setItem('steem_reward_type', type);
          }}
          className={cn(
            "text-[10px] py-2 rounded-xl border transition-all font-bold uppercase cursor-pointer",
            rewardType === type
              ? "bg-[var(--accent-hex)] border-[var(--accent-hex)] text-on-accent shadow-sm font-bold"
              : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-muted)] hover:border-[var(--border-focus)] hover:text-[var(--text-main)]"
          )}
        >
          {t(`rewards${type}` as any)}
        </button>
      ))}
    </div>
  </div>
);

export const PublishSignatureAndStatus: React.FC<{
  contentForPublish: string;
  pubLog: { msg: string; type: 'success' | 'error' | 'loading' | null };
  t: (key: any) => string;
}> = ({ contentForPublish, pubLog, t }) => {
  const hasSignature =
    contentForPublish.includes('✍️') ||
    contentForPublish.includes('center') ||
    contentForPublish.toLowerCase().includes('signature');

  return (
    <>
      <div className="px-4 py-2.5 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-xl flex items-center justify-between">
        <div className="flex items-center gap-2">
          <AtSign size={15} className={cn("transition-colors", hasSignature ? "text-green-500" : "text-[var(--text-muted)]")} />
          <span className="text-[10px] text-[var(--text-muted)] uppercase font-bold tracking-wider">{t('signaturePolicy')}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {hasSignature ? (
            <CheckCircle size={15} className="text-green-500" />
          ) : (
            <div className="flex items-center gap-1">
              <span className="text-[9px] text-amber-400 font-bold uppercase italic">{t('signatureMissing')}.</span>
              <X size={15} className="text-amber-400 opacity-60" />
            </div>
          )}
        </div>
      </div>

      {pubLog.msg && (
        <div className={cn(
          "p-3.5 rounded-xl text-xs sm:text-sm font-medium border animate-in fade-in slide-in-from-top-2",
          pubLog.type === 'success' ? "bg-green-500/10 border-green-500/30 text-green-400" :
          pubLog.type === 'error' ? "bg-red-500/10 border-red-500/30 text-red-400" :
          "bg-cyan-500/10 border-cyan-500/30 text-cyan-400"
        )}>
          {pubLog.msg}
        </div>
      )}
    </>
  );
};
