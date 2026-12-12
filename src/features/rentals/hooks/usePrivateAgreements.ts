import { useEffect, useState } from 'react';
import {
  privateAgreementService,
  type PrivateAgreement,
} from '../services/privateAgreementService';

function failureMessage(error: unknown): string {
  const message = error instanceof Error ? error.message.trim() : '';
  if (
    !message ||
    message === 'APP_CHECK_FAILED' ||
    message === 'AUTH_REQUIRED' ||
    message === 'internal'
  ) {
    return 'The signed agreement service rejected this sign-in.';
  }
  return message;
}

export function usePrivateAgreements(rentalId: string) {
  const [agreements, setAgreements] = useState<PrivateAgreement[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFailed(false);
    setErrorMessage('');
    setAgreements([]);
    privateAgreementService
      .list(rentalId)
      .then(result => {
        if (active) setAgreements(result.agreements ?? []);
      })
      .catch(error => {
        if (!active) return;
        setFailed(true);
        setErrorMessage(failureMessage(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [rentalId, attempt]);

  return {
    agreements,
    loading,
    failed,
    errorMessage,
    retry: () => setAttempt(value => value + 1),
  };
}
