import { getFunctions, httpsCallable } from 'firebase/functions';
import { getFirebaseAppOrNull } from '@core/firebase/services/firebaseAppInitializationService';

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
  const app = getFirebaseAppOrNull();
  if (!app) throw new Error('Sign in as an administrator to review profile links.');
  try {
    return (await httpsCallable<unknown, T>(
      getFunctions(app, 'australia-southeast1'),
      name,
    )(data)).data;
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    throw new Error(message || 'Could not update this profile link.');
  }
}

export const accountLinkReviewService = {
  list: () => call<{ reviews: AccountLinkReview[] }>('listAccountLinkReviews'),
  decide: (decision: AccountLinkDecision) =>
    call<{ status: 'approved' | 'rejected'; customerId?: string }>('decideAccountLink', decision),
};
