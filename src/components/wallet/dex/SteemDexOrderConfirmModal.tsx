import React from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeftRight,
  AlertTriangle,
  CheckCircle2,
  Clock,
  KeyRound,
  Loader2,
  ShieldCheck,
  User,
  XCircle,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { BaseModal } from '../../modals/BaseModal';
import type { ActiveSignerMode, DexOpenOrder } from '../../../services/steem/activeWalletService';

export type DexExpiryKey = '1h' | '24h' | '7d' | '28d';

export interface PendingDexCreateOrder {
  type: 'create';
  side: 'buy' | 'sell';
  orderId: number;
  sellAsset: 'STEEM' | 'SBD';
  receiveAsset: 'STEEM' | 'SBD';
  amountToSell: number;
  minToReceive: number;
  price: number;
  fillOrKill: boolean;
  expiry: DexExpiryKey;
  expirationIso: string;
}

export interface PendingDexCancelOrder {
  type: 'cancel';
  order: DexOpenOrder;
}

export type PendingDexOrderAction = PendingDexCreateOrder | PendingDexCancelOrder;

interface SteemDexOrderConfirmModalProps {
  action: PendingDexOrderAction | null;
  accountName: string;
  signerMode: ActiveSignerMode;
  submitting: boolean;
  errorMessage: string | null;
  onConfirm: () => void;
  onClose: () => void;
  t: (key: any) => string;
}

export const SteemDexOrderConfirmModal: React.FC<SteemDexOrderConfirmModalProps> = ({
  action,
  accountName,
  signerMode,
  submitting,
  errorMessage,
  onConfirm,
  onClose,
  t,
}) => {
  if (!action || typeof document === 'undefined') return null;

  const expiryLabels: Record<DexExpiryKey, string> = {
    '1h': t('walletDexConfirmExpiry1h'),
    '24h': t('walletDexConfirmExpiry24h'),
    '7d': t('walletDexConfirmExpiry7d'),
    '28d': t('walletDexConfirmExpiry28d'),
  };

  const signerLabel =
    signerMode === 'KEYCHAIN' ? t('walletSignerKeychain') : t('walletSignerActiveVault');

  const isCreate = action.type === 'create';
  const isBuy = isCreate && action.side === 'buy';

  const modalContent = (
    <BaseModal
      isOpen={Boolean(action)}
      onClose={submitting ? undefined : onClose}
      closeOnBackdropClick={!submitting}
      priority="critical"
      size="md"
      icon={isCreate ? ArrowLeftRight : XCircle}
      title={isCreate ? t('walletDexConfirmCreateTitle') : t('walletDexConfirmCancelTitle')}
      subtitle={
        isCreate ? t('walletDexConfirmCreateSubtitle') : t('walletDexConfirmCancelSubtitle')
      }
      backdropClassName="bg-[var(--modal-backdrop,rgba(0,0,0,0.45))] backdrop-blur-[2px]"
      bodyClassName="p-5 space-y-4"
      footer={
        <div className="px-5 py-3.5 border-t border-[var(--modal-border)] bg-[var(--modal-bg)] flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-token bg-[var(--bg-card)]/60 hover:bg-[var(--bg-card-hover)] text-secondary hover:text-primary text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            {errorMessage ? t('walletDexConfirmCloseBtn') : t('cancel')}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onConfirm}
            className={cn(
              'min-h-[40px] px-4 py-2 rounded-xl text-on-accent text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50',
              !isCreate
                ? 'bg-red-600 hover:bg-red-500'
                : isBuy
                  ? 'bg-emerald-600 hover:bg-emerald-500'
                  : 'bg-red-600 hover:bg-red-500',
            )}
          >
            {submitting ? (
              <Loader2 size={14} className="animate-spin" />
            ) : isCreate ? (
              <CheckCircle2 size={14} />
            ) : (
              <XCircle size={14} />
            )}
            <span>
              {isCreate ? t('walletDexConfirmSubmitBtn') : t('walletDexConfirmCancelOrderBtn')}
            </span>
          </button>
        </div>
      }
    >
      {isCreate ? (
        <>
          <div
            className={cn(
              'p-3.5 rounded-2xl border flex items-center justify-between gap-2',
              isBuy
                ? 'bg-emerald-500/10 border-emerald-500/35'
                : 'bg-red-500/10 border-red-500/35',
            )}
          >
            <span
              className={cn(
                'text-xs sm:text-sm font-bold',
                isBuy ? 'text-emerald-400' : 'text-red-400',
              )}
            >
              {isBuy ? t('walletDexConfirmSideBuy') : t('walletDexConfirmSideSell')}
            </span>
            <span className="text-[11px] font-mono tabular-nums text-muted-token">
              #{action.orderId}
            </span>
          </div>

          <div className="rounded-2xl bg-[var(--bg-main)]/60 border border-token divide-y divide-[var(--border-subtle)] text-xs">
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <span className="text-muted-token">{t('walletDexConfirmYouSell')}</span>
              <strong className="font-mono tabular-nums text-primary text-sm">
                {action.amountToSell.toFixed(3)} {action.sellAsset}
              </strong>
            </div>
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <span className="text-muted-token">{t('walletDexConfirmMinReceive')}</span>
              <strong className="font-mono tabular-nums text-emerald-400 text-sm">
                {action.minToReceive.toFixed(3)} {action.receiveAsset}
              </strong>
            </div>
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <span className="text-muted-token">{t('walletDexConfirmRate')}</span>
              <span className="font-mono tabular-nums text-primary font-semibold">
                {action.price.toFixed(6)} SBD / STEEM
              </span>
            </div>
            <div className="px-3.5 py-2.5 flex items-start justify-between gap-3">
              <span className="text-muted-token shrink-0">{t('walletDexConfirmMode')}</span>
              <span
                className={cn(
                  'text-right font-semibold',
                  action.fillOrKill ? 'text-amber-400' : 'text-secondary',
                )}
              >
                {action.fillOrKill
                  ? t('walletDexConfirmModeFok')
                  : t('walletDexConfirmModeLimit')}
              </span>
            </div>
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <span className="text-muted-token inline-flex items-center gap-1.5">
                <Clock size={12} />
                <span>{t('walletDexConfirmExpiry')}</span>
              </span>
              <span className="text-right font-semibold text-primary">
                {expiryLabels[action.expiry]}
              </span>
            </div>
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <span className="text-muted-token inline-flex items-center gap-1.5">
                <User size={12} />
                <span>{t('walletDexConfirmAccount')}</span>
              </span>
              <span className="font-mono font-bold text-cyan-400">@{accountName}</span>
            </div>
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <span className="text-muted-token inline-flex items-center gap-1.5">
                {signerMode === 'KEYCHAIN' ? <ShieldCheck size={12} /> : <KeyRound size={12} />}
                <span>{t('walletDexConfirmSigner')}</span>
              </span>
              <span className="font-semibold text-primary">{signerLabel}</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2 text-[11px] text-secondary leading-relaxed">
            <AlertTriangle size={14} className="text-amber-400 shrink-0 mt-0.5" />
            <span>{t('walletDexConfirmWarning')}</span>
          </div>
        </>
      ) : (
        <>
          <div className="rounded-2xl bg-[var(--bg-main)]/60 border border-token divide-y divide-[var(--border-subtle)] text-xs">
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <span className="text-muted-token">{t('walletDexConfirmOrderId')}</span>
              <strong className="font-mono tabular-nums text-cyan-400">
                #{action.order.orderid}
              </strong>
            </div>
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <span className="text-muted-token">{t('walletDexConfirmReturning')}</span>
              <strong className="font-mono tabular-nums text-emerald-400 text-sm">
                {action.order.forSale}
              </strong>
            </div>
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <span className="text-muted-token">{t('walletDexConfirmRate')}</span>
              <span className="font-mono tabular-nums text-primary font-semibold">
                {action.order.realPrice.toFixed(6)} SBD / STEEM
              </span>
            </div>
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <span className="text-muted-token inline-flex items-center gap-1.5">
                <User size={12} />
                <span>{t('walletDexConfirmAccount')}</span>
              </span>
              <span className="font-mono font-bold text-cyan-400">@{accountName}</span>
            </div>
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <span className="text-muted-token inline-flex items-center gap-1.5">
                {signerMode === 'KEYCHAIN' ? <ShieldCheck size={12} /> : <KeyRound size={12} />}
                <span>{t('walletDexConfirmSigner')}</span>
              </span>
              <span className="font-semibold text-primary">{signerLabel}</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2 text-[11px] text-secondary leading-relaxed">
            <AlertTriangle size={14} className="text-amber-400 shrink-0 mt-0.5" />
            <span>{t('walletDexConfirmCancelWarning')}</span>
          </div>
        </>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-red-500/10 border border-red-500/35 flex items-start gap-2 text-xs text-red-400 leading-relaxed"
        >
          <AlertTriangle size={15} className="shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="font-bold">{t('walletDexConfirmRetryErrorLabel')}</div>
            <div className="break-words opacity-90">{errorMessage}</div>
          </div>
        </div>
      )}
    </BaseModal>
  );

  return createPortal(modalContent, document.body);
};
