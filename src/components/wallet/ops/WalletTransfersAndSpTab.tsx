import React, { useState } from 'react';
import { Send, Zap, Users } from 'lucide-react';
import { cn } from '../../../lib/utils';
import type {
  ActiveSignerMode,
  ActiveWalletSnapshot,
} from '../../../services/steem/activeWalletService';
import type { TranslationKey } from '../../../locales';
import { WalletTransferForm } from './WalletTransferForm';
import { WalletPowerOpsPanel } from './WalletPowerOpsPanel';
import { WalletDelegationsPanel } from './WalletDelegationsPanel';

interface WalletTransfersAndSpTabProps {
  snapshot: ActiveWalletSnapshot;
  isUnlocked: boolean;
  signerMode?: ActiveSignerMode;
  onRefresh: () => Promise<void>;
  confirmDialog: (msg: string) => Promise<boolean>;
  notify: (msg: string, type?: 'success' | 'error' | 'loading') => void;
  t: (key: TranslationKey) => string;
}

type OpSubTab = 'transfer' | 'power' | 'delegations';

export const WalletTransfersAndSpTab: React.FC<WalletTransfersAndSpTabProps> = ({
  snapshot,
  isUnlocked,
  signerMode = 'ACTIVE_VAULT',
  onRefresh,
  confirmDialog,
  notify,
  t,
}) => {
  const [subTab, setSubTab] = useState<OpSubTab>('transfer');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5 bg-[var(--bg-main)]/60 p-1 rounded-xl border border-token">
        {(
          [
            { id: 'transfer', icon: Send, label: t('walletSubTabTransfer') },
            { id: 'power', icon: Zap, label: t('walletSubTabPower') },
            { id: 'delegations', icon: Users, label: t('walletSubTabDelegations') },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={cn(
                'flex-1 min-w-[100px] py-1.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer',
                active
                  ? 'bg-cyan-600 text-on-accent shadow-xs'
                  : 'text-muted-token hover:text-primary',
              )}
            >
              <Icon size={13} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {subTab === 'transfer' && (
        <WalletTransferForm
          snapshot={snapshot}
          isUnlocked={isUnlocked}
          signerMode={signerMode}
          onRefresh={onRefresh}
          confirmDialog={confirmDialog}
          notify={notify}
          t={t}
        />
      )}

      {subTab === 'power' && (
        <WalletPowerOpsPanel
          snapshot={snapshot}
          isUnlocked={isUnlocked}
          signerMode={signerMode}
          onRefresh={onRefresh}
          confirmDialog={confirmDialog}
          notify={notify}
          t={t}
        />
      )}

      {subTab === 'delegations' && (
        <WalletDelegationsPanel
          snapshot={snapshot}
          isUnlocked={isUnlocked}
          signerMode={signerMode}
          onRefresh={onRefresh}
          confirmDialog={confirmDialog}
          notify={notify}
          t={t}
        />
      )}
    </div>
  );
};
