import { useState, useEffect } from 'react';
import {
  cleanAccountName,
  isValidSteemAccountFormat,
  checkAccountExists,
} from '../../../services/steem/activeWalletService';

export type AccountValidationState = 'idle' | 'checking' | 'valid' | 'invalid';

export function useSteemAccountCheck(
  accountInput: string,
  options?: { excludeUsername?: string; skipIfSelf?: boolean },
): AccountValidationState {
  const [status, setStatus] = useState<AccountValidationState>('idle');
  const excludeUsername = options?.excludeUsername;
  const skipIfSelf = options?.skipIfSelf ?? false;

  useEffect(() => {
    const clean = cleanAccountName(accountInput);
    if (!clean) {
      setStatus('idle');
      return;
    }
    if (skipIfSelf && excludeUsername && clean === excludeUsername) {
      setStatus('idle');
      return;
    }
    if (!isValidSteemAccountFormat(clean) || (!skipIfSelf && excludeUsername && clean === excludeUsername)) {
      setStatus('invalid');
      return;
    }

    setStatus('checking');
    const timer = setTimeout(() => {
      void checkAccountExists(clean)
        .then((exists) => setStatus(exists ? 'valid' : 'invalid'))
        .catch(() => setStatus('idle'));
    }, 350);

    return () => clearTimeout(timer);
  }, [accountInput, excludeUsername, skipIfSelf]);

  return status;
}
