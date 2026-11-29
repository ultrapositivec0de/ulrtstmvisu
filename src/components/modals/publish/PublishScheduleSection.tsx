import React from 'react';
import { Calendar, Info, X } from 'lucide-react';
import { cn } from '../../../lib/utils';

export interface PublishScheduleSectionProps {
  scheduledTime: string;
  setScheduledTime: (time: string) => void;
  scheduledDiff: { text: string; isPast: boolean } | null;
  handleApplyPreset: (type: '1h' | '3h' | 'morning' | 'evening') => void;
  t: (key: any) => string;
}

export const PublishScheduleSection: React.FC<PublishScheduleSectionProps> = ({
  scheduledTime,
  setScheduledTime,
  scheduledDiff,
  handleApplyPreset,
  t,
}) => {
  return (
    <div className="p-3.5 bg-[var(--bg-main)]/50 rounded-xl border border-[var(--border-color)] space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Calendar size={16} className="text-cyan-400" />
          <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">{t('schedule')}</span>
        </div>
        {scheduledTime && (
          <button
            type="button"
            onClick={() => setScheduledTime('')}
            className="text-[10px] font-extrabold text-red-400 hover:text-red-300 transition-colors flex items-center gap-1 cursor-pointer bg-red-500/5 hover:bg-red-500/10 px-2 py-0.5 rounded-full border border-red-500/10"
            title={t('clearScheduleTitle')}
          >
            <X size={10} /> {t('uiScaleResetBtn')}
          </button>
        )}
      </div>

      <div className="relative flex items-center">
        <input
          type="datetime-local"
          value={scheduledTime || ''}
          onChange={e => setScheduledTime(e.target.value)}
          className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl px-3 py-2.5 text-xs outline-none focus:ring-1 focus:ring-cyan-500 text-[var(--text-main)] font-mono transition-all pr-8"
        />
      </div>

      <div className="grid grid-cols-4 gap-1.5 pt-1">
        <button
          type="button"
          onClick={() => handleApplyPreset('1h')}
          className="py-1 px-2 text-[10px] font-bold text-[var(--text-muted)] hover:text-cyan-400 bg-[var(--bg-card)] hover:bg-[var(--border-color)] border border-[var(--border-color)] rounded-lg transition-all text-center truncate cursor-pointer"
        >
          {t('preset1h')}
        </button>
        <button
          type="button"
          onClick={() => handleApplyPreset('3h')}
          className="py-1 px-2 text-[10px] font-bold text-[var(--text-muted)] hover:text-cyan-400 bg-[var(--bg-card)] hover:bg-[var(--border-color)] border border-[var(--border-color)] rounded-lg transition-all text-center truncate cursor-pointer"
        >
          {t('preset3h')}
        </button>
        <button
          type="button"
          onClick={() => handleApplyPreset('morning')}
          className="py-1 px-1.5 text-[9px] font-bold text-[var(--text-muted)] hover:text-cyan-400 bg-[var(--bg-card)] hover:bg-[var(--border-color)] border border-[var(--border-color)] rounded-lg transition-all text-center truncate cursor-pointer"
          title={t('presetTomorrowMorningTitle')}
        >
          {t('presetTomorrowMorning')}
        </button>
        <button
          type="button"
          onClick={() => handleApplyPreset('evening')}
          className="py-1 px-1.5 text-[9px] font-bold text-[var(--text-muted)] hover:text-cyan-400 bg-[var(--bg-card)] hover:bg-[var(--border-color)] border border-[var(--border-color)] rounded-lg transition-all text-center truncate cursor-pointer"
          title={t('presetTomorrowEveningTitle')}
        >
          {t('presetTomorrowEvening')}
        </button>
      </div>

      {scheduledTime && scheduledDiff && (
        <div className={cn(
          "p-2.5 rounded-lg text-[10px] font-semibold border flex items-center gap-1.5 transition-all leading-normal",
          scheduledDiff.isPast
            ? "bg-amber-500/10 border-amber-500/20 text-amber-400"
            : "bg-indigo-500/10 border-indigo-500/20 text-indigo-300"
        )}>
          <Info size={12} className="shrink-0" />
          <span>{scheduledDiff.text}</span>
        </div>
      )}
    </div>
  );
};
