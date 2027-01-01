import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Beneficiary } from '../../../types';
import { getModalPreloadHandlers, loadMentionsModal } from '../modalLoaders';

export interface PublishBeneficiariesSectionProps {
  beneficiaries: Beneficiary[];
  setBeneficiaries: React.Dispatch<React.SetStateAction<Beneficiary[]>> | ((bens: any) => void);
  benName: string;
  setBenName: (name: string) => void;
  benWeight: number | string;
  setBenWeight: (weight: any) => void;
  mentions: string[];
  contentForPublish: string;
  extractMentions: (text: string) => string[];
  setActiveModal: (modal: any) => void;
  t: (key: any) => string;
}

export const PublishBeneficiariesSection: React.FC<PublishBeneficiariesSectionProps> = ({
  beneficiaries,
  setBeneficiaries,
  benName,
  setBenName,
  benWeight,
  setBenWeight,
  mentions,
  contentForPublish,
  extractMentions,
  setActiveModal,
  t,
}) => {
  const extractedMentions = extractMentions(contentForPublish).filter(m => Boolean(m && !mentions.includes(m)));

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center bg-[var(--bg-main)]/60 p-3 rounded-xl border border-[var(--border-color)]">
        <div className="flex gap-2 flex-1 items-end">
          <div className="space-y-1 flex-1">
            <label className="text-[8px] font-bold text-[var(--text-muted)] uppercase px-1">{t('username')}</label>
            <input
              type="text"
              value={benName || ''}
              onChange={e => setBenName(e.target.value.toLowerCase().replace('@', ''))}
              className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs outline-none focus:ring-1 focus:ring-cyan-500 text-[var(--text-main)]"
              placeholder={t('username')}
            />
          </div>
          <div className="space-y-1 w-16">
            <label className="text-[8px] font-bold text-[var(--text-muted)] uppercase px-1">%</label>
            <input
              type="number"
              value={benWeight || '5'}
              onChange={e => setBenWeight(e.target.value)}
              className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-cyan-500 text-center text-[var(--text-main)]"
            />
          </div>
          <button
            onClick={() => {
              if (!benName) return;
              const weight = parseFloat(String(benWeight));
              if (isNaN(weight)) return;
              setBeneficiaries([...beneficiaries, { account: benName.trim(), weight }]);
              setBenName('');
            }}
            className="btn-primary p-2 rounded-lg shrink-0"
            title={t('add')}
          >
            <Plus size={16} />
          </button>
        </div>
      </div>

      {mentions.length > 0 && (
        <div className="p-3 bg-[var(--bg-main)]/40 rounded-xl border border-[var(--border-color)]">
          <div className="flex justify-between items-center mb-2">
            <label className="text-[9px] font-bold text-[var(--text-muted)] uppercase tracking-wider">{t('mentions')}</label>
            <button type="button" {...getModalPreloadHandlers(loadMentionsModal)} onClick={() => setActiveModal('mentions')} className="text-[9px] text-cyan-400 hover:underline uppercase font-bold cursor-pointer">
              {t('editMentionsListBtn')}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {mentions.filter(Boolean).map((m, idx) => (
              <button
                key={m || `mention-${idx}`}
                onClick={() => {
                  if (beneficiaries.some(b => b.account === m)) return;
                  setBeneficiaries([...beneficiaries, { account: m, weight: 5 }]);
                }}
                disabled={beneficiaries.some(b => b.account === m)}
                className={cn(
                  "text-[10px] px-2.5 py-1 rounded-full border transition-all font-medium cursor-pointer",
                  beneficiaries.some(b => b.account === m)
                    ? "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-muted)] cursor-not-allowed opacity-50"
                    : "bg-cyan-500/10 border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/20"
                )}
              >
                @{m}
              </button>
            ))}
          </div>
        </div>
      )}

      {extractedMentions.length > 0 && (
        <div className="px-1">
          <span className="text-[8px] text-[var(--text-muted)] uppercase font-bold mb-1 block opacity-70">{t('fromMentions')}:</span>
          <div className="flex flex-wrap gap-1">
            {extractedMentions.map((m, idx) => (
              <button
                key={m || `extracted-mention-${idx}`}
                onClick={() => {
                  if (beneficiaries.some(b => b.account === m)) return;
                  setBeneficiaries([...beneficiaries, { account: m, weight: 5 }]);
                }}
                disabled={beneficiaries.some(b => b.account === m)}
                className={cn(
                  "text-[9px] px-2 py-0.5 rounded border transition-all cursor-pointer",
                  beneficiaries.some(b => b.account === m)
                    ? "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-muted)] opacity-50"
                    : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-cyan-400 hover:border-cyan-500/40"
                )}
              >
                @{m}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-1.5 pt-1">
        <label className="text-[8px] font-bold text-[var(--text-muted)] uppercase px-1">{t('beneficiaries')}</label>
        {beneficiaries.map((b, idx) => (
          <div key={b.account ? `ben-${b.account}` : `ben-idx-${idx}`} className="flex items-center justify-between bg-[var(--bg-main)]/60 p-2.5 rounded-xl border border-[var(--border-color)] text-xs hover:border-cyan-500/30 transition-colors">
            <span className="text-[var(--text-main)] font-bold tracking-tight">@{b.account}</span>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 px-2 py-1 bg-[var(--bg-card)] rounded-lg border border-[var(--border-color)]">
                <input
                  type="number"
                  className="w-10 bg-transparent text-center outline-none text-cyan-400 font-mono text-xs font-bold"
                  value={b.weight}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    if (isNaN(val)) return;
                    setBeneficiaries(beneficiaries.map((ben, i) => i === idx ? { ...ben, weight: val } : ben));
                  }}
                />
                <span className="text-[var(--text-muted)] text-[10px] font-bold">%</span>
              </div>
              <button
                onClick={() => setBeneficiaries(beneficiaries.filter((_, i) => i !== idx))}
                className="text-[var(--text-muted)] hover:text-red-400 transition-colors p-1 cursor-pointer"
                title={t('delete')}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
        {beneficiaries.length === 0 && (
          <div className="text-center py-3 bg-[var(--bg-main)]/30 rounded-xl border border-dashed border-[var(--border-color)] text-xs text-[var(--text-muted)] italic">
            {t('noBeneficiaries')}
          </div>
        )}
      </div>
    </div>
  );
};
