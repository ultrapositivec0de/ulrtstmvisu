import { useState, useEffect } from 'react';
import {
  estimateUpvoteValue,
  type UpvoteValueEstimate,
} from '../../services/steem/voteCalculatorService';

export function useUpvoteEstimate(account: string | null | undefined, voteWeight: number) {
  const [estimate, setEstimate] = useState<UpvoteValueEstimate | null>(null);

  useEffect(() => {
    const cleanAccount = (account || '').trim().replace(/^@/, '');
    if (!cleanAccount) {
      setEstimate(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      void estimateUpvoteValue(cleanAccount, voteWeight).then((res) => {
        if (!cancelled) {
          setEstimate(res);
        }
      });
    }, 60);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [account, voteWeight]);

  return estimate;
}
