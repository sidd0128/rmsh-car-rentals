import { callRegionalFunction } from '@core/firebase/services/firebaseCallableClient';

export type AccountLinkBlockReason =
  | 'LOGIN_REMOVED'
  | 'PROFILE_DISABLED'
  | 'ALREADY_CLAIMED'
  | 'MISSING';

export interface AccountLinkCandidate {
  id: string;
  name: string;
  email: string;
  licenseNumber: string;
  phone: string;
  matchesEmail: boolean;
  matchesLicense: boolean;
  blacklisted: boolean;
  canApprove: boolean;
  blockReason?: AccountLinkBlockReason;
}

export interface AccountLinkReview {
  id: string;
  email: string;
  licenseNumber: string;
  reason: 'ambiguous' | 'disabled';
  status: 'pending' | 'rejected';
  updatedAt: string;
  loginActive: boolean;
  candidates: AccountLinkCandidate[];
}

export interface AccountLinkDecision {
  reviewId: string;
  decision: 'approve' | 'reject';
  customerId?: string;
}

async function call<T>(name: string, data?: unknown): Promise<T> {
  try {
    return await callRegionalFunction<T>(name, data);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (!message || message === 'AUTH_REQUIRED') {
      throw new Error('Sign in as an administrator to review profile links.');
    }
    throw new Error(message);
  }
}

export const accountLinkReviewService = {
  list: () => call<{ reviews: AccountLinkReview[] }>('listAccountLinkReviews'),
  decide: (decision: AccountLinkDecision) =>
    call<{ status: 'approved' | 'rejected'; customerId?: string }>(
      'decideAccountLink',
      decision,
    ),
};
