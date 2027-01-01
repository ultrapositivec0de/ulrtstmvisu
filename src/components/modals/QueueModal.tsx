import React, { useState } from 'react';
import {
  List as ListIcon,
  Calendar,
  Trash2,
  Rocket,
  Lock,
  BatteryCharging,
  Clock,
  AlertCircle,
  Loader2,
  Check,
  X,
} from 'lucide-react';
import { BaseModal } from './BaseModal';
import { getModalPreloadHandlers, loadUnlockPinModal } from './modalLoaders';
import { cn } from '../../lib/utils';
import { QueueItem } from '../../types';

interface QueueModalProps {
  isOpen: boolean;
  onClose: () => void;
  queue: QueueItem[];
  setQueue: React.Dispatch<React.SetStateAction<QueueItem[]>> | ((items: QueueItem[]) => void);
  publishFromQueue: (id: string) => void;
  removeFromQueue?: (id: string) => Promise<void> | void;
  rescheduleQueueItem?: (
    id: string,
    nextScheduledAt: number | null,
    reason?: 'manual' | 'rc_recovery'
  ) => Promise<void> | void;
  awaitingVaultIds?: string[];
  onUnlockVault?: () => void;
  confirmDialog: (msg: string) => Promise<boolean>;
  t: (key: any) => string;
}

function toDatetimeLocalValue(ms?: number | null): string {
  if (!ms || !Number.isFinite(ms)) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const QueueModal: React.FC<QueueModalProps> = ({
  isOpen,
  onClose,
  queue,
  setQueue,
  publishFromQueue,
  removeFromQueue,
  rescheduleQueueItem,
  awaitingVaultIds = [],
  onUnlockVault,
  confirmDialog,
  t,
}) => {
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [scheduleDraftValue, setScheduleDraftValue] = useState('');

  const handleDelete = async (id: string) => {
    if (!(await confirmDialog(t('delete') + '?'))) return;
    if (removeFromQueue) {
      await removeFromQueue(id);
    } else {
      setQueue(queue.filter((i) => i.id !== id));
    }
  };

  const handleSaveReschedule = async (id: string) => {
    const parsed = scheduleDraftValue ? Date.parse(scheduleDraftValue) : null;
    const validMs = parsed && Number.isFinite(parsed) ? parsed : null;
    if (rescheduleQueueItem) {
      await rescheduleQueueItem(id, validMs, 'manual');
    } else {
      setQueue(
        queue.map((i) =>
          i.id === id
            ? {
                ...i,
                scheduledAt: validMs,
                scheduledTime: validMs ? new Date(validMs).toISOString() : '',
                scheduleReason: 'manual',
                status: 'pending',
              }
            : i
        )
      );
    }
    setEditingScheduleId(null);
    setScheduleDraftValue('');
  };

  const pendingCount = queue.filter((i) => i.status === 'pending' || i.status === 'publishing').length;

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      icon={ListIcon}
      title={`${t('queue')} ${pendingCount > 0 ? `(${pendingCount})` : ''}`}
      modalKey="modal-queue"
      bodyClassName="p-5 sm:p-6 space-y-4"
    >
      {awaitingVaultIds.length > 0 && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold min-w-0">
            <Lock size={16} className="shrink-0 text-amber-400" />
            <span className="truncate">
              {t('queueAwaitingVaultNotify').replace('{count}', String(awaitingVaultIds.length))}
            </span>
          </div>
          {onUnlockVault && (
            <button
              type="button"
              {...getModalPreloadHandlers(loadUnlockPinModal)}
              onClick={() => {
                onClose();
                onUnlockVault();
              }}
              className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-[11px] font-bold shrink-0 cursor-pointer transition-colors"
            >
              {t('unlock')}
            </button>
          )}
        </div>
      )}

      {queue.length === 0 ? (
        <div className="text-center py-12 text-[var(--text-muted)] text-xs sm:text-sm space-y-1">
          <p className="font-medium">{t('queueEmpty')}</p>
          <p className="text-[11px] opacity-75">{t('queueSchedulerHint')}</p>
        </div>
      ) : (
        <div className="space-y-3 max-h-[60vh] overflow-y-auto custom-scrollbar pr-1">
          {queue.map((item) => {
            const isAwaitingVault = awaitingVaultIds.includes(item.id);
            const effectiveStatus = item.status === 'error' ? 'failed' : item.status;
            const accountName = item.account || (item.authType === 'VAULT' ? item.selectedVaultUser : item.username);
            const displayTime = item.scheduledAt
              ? new Date(item.scheduledAt).toLocaleString()
              : item.scheduledTime
                ? new Date(item.scheduledTime).toLocaleString()
                : '';
            const errText = item.lastError || item.error;

            return (
              <div
                key={item.id}
                className="p-4 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-xl group hover:border-[var(--accent)]/40 transition-all"
              >
                <div className="flex justify-between items-start gap-3 mb-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-xs sm:text-sm text-[var(--text-main)] truncate">
                      {item.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1.5 text-[11px] text-[var(--text-muted)]">
                      <span className="font-mono text-[var(--text-main)]/90">@{accountName}</span>
                      {item.permlink && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono truncate max-w-[160px] opacity-80">
                            /{item.permlink}
                          </span>
                        </>
                      )}
                      {item.beneficiaries && item.beneficiaries.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {t('beneficiaries')}: {item.beneficiaries.length}
                          </span>
                        </>
                      )}
                      {displayTime && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[var(--accent)] inline-flex items-center gap-1 font-medium tabular-nums">
                            {item.scheduleReason === 'rc_recovery' ? (
                              <BatteryCharging size={13} />
                            ) : (
                              <Calendar size={13} />
                            )}
                            {displayTime}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {effectiveStatus !== 'published' && effectiveStatus !== 'publishing' && (
                      <button
                        type="button"
                        onClick={() => {
                          if (editingScheduleId === item.id) {
                            setEditingScheduleId(null);
                          } else {
                            setEditingScheduleId(item.id);
                            setScheduleDraftValue(toDatetimeLocalValue(item.scheduledAt));
                          }
                        }}
                        className="p-1.5 text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                        title={t('queueRescheduleBtn')}
                      >
                        <Clock size={17} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDelete(item.id)}
                      className="p-1.5 text-[var(--text-muted)] hover:text-rose-400 transition-colors cursor-pointer"
                      title={t('delete')}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>

                {editingScheduleId === item.id && (
                  <div className="mt-2.5 p-2.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] flex flex-wrap items-center gap-2">
                    <input
                      type="datetime-local"
                      value={scheduleDraftValue}
                      onChange={(e) => setScheduleDraftValue(e.target.value)}
                      className="flex-1 min-w-[180px] bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-main)] font-mono outline-none focus:border-[var(--accent)]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveReschedule(item.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-text,white)] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Check size={13} />
                      {t('save')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingScheduleId(null)}
                      className="p-1.5 rounded-lg border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                      title={t('cancel')}
                    >
                      <X size={13} />
                    </button>
                  </div>
                )}

                {errText && (
                  <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-[11px] text-rose-300 flex items-start gap-1.5">
                    <AlertCircle size={13} className="shrink-0 mt-0.5 text-rose-400" />
                    <span className="break-words min-w-0">
                      {errText}
                      {(item.retryCount ?? 0) > 0 ? ` (${t('queueRetriesLabel')}: ${item.retryCount})` : ''}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-[var(--border-color)]/60 gap-2">
                  <div className="flex items-center gap-2 text-[11px] font-bold">
                    {isAwaitingVault ? (
                      <span className="text-amber-400 inline-flex items-center gap-1">
                        <Lock size={12} /> {t('queueStatusAwaitingVault')}
                      </span>
                    ) : effectiveStatus === 'publishing' ? (
                      <span className="text-[var(--accent)] inline-flex items-center gap-1">
                        <Loader2 size={12} className="animate-spin" /> {t('publishing')}
                      </span>
                    ) : effectiveStatus === 'published' ? (
                      <span className="text-emerald-400">{t('published')}</span>
                    ) : effectiveStatus === 'failed' ? (
                      <span className="text-rose-400">{t('error')}</span>
                    ) : (
                      <span className="text-amber-400">
                        {item.scheduleReason === 'rc_recovery'
                          ? t('queueReasonRcRecovery')
                          : t('pending')}
                      </span>
                    )}
                  </div>

                  {effectiveStatus !== 'published' && effectiveStatus !== 'publishing' && (
                    <button
                      type="button"
                      onClick={() => publishFromQueue(item.id)}
                      className="text-xs font-bold text-[var(--accent)] hover:opacity-85 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--accent)]/10 hover:bg-[var(--accent)]/15 transition-colors cursor-pointer"
                    >
                      <Rocket size={14} /> {t('publishNowBtn')}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </BaseModal>
  );
};
