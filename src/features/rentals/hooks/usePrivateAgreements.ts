import { useEffect, useState } from 'react';
import { privateAgreementService, type PrivateAgreement } from '../services/privateAgreementService';
export function usePrivateAgreements(rentalId: string) {
  const [agreements, setAgreements] = useState<PrivateAgreement[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true; setLoading(true); setFailed(false); setAgreements([]);
    privateAgreementService.list(rentalId).then(result => { if (active) setAgreements(result.agreements); })
      .catch(() => { if (active) setFailed(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [rentalId, attempt]);
  return { agreements, loading, failed, retry: () => setAttempt(value => value + 1) };
}
