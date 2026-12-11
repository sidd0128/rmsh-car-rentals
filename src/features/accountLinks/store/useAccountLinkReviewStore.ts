import { create } from 'zustand';
import {
  accountLinkReviewService,
  type AccountLinkReview,
} from '../services/accountLinkReviewService';

interface AccountLinkReviewState {
  reviews: AccountLinkReview[];
  loading: boolean;
  deciding: boolean;
  error?: string;
  hydrate: () => Promise<void>;
  approve: (
    reviewId: string,
    customerId: string,
  ) => Promise<{ success: boolean; error?: string }>;
  reject: (reviewId: string) => Promise<{ success: boolean; error?: string }>;
}

const message = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

export const useAccountLinkReviewStore = create<AccountLinkReviewState>(set => ({
  reviews: [],
  loading: false,
  deciding: false,

  hydrate: async () => {
    set({ loading: true, error: undefined });
    try {
      const { reviews } = await accountLinkReviewService.list();
      set({ reviews, loading: false });
    } catch (error) {
      set({ loading: false, error: message(error, 'Could not load profile links.') });
    }
  },

  approve: async (reviewId, customerId) => {
    set({ deciding: true });
    try {
      await accountLinkReviewService.decide({ reviewId, decision: 'approve', customerId });
      const { reviews } = await accountLinkReviewService.list();
      set({ reviews, deciding: false, loading: false, error: undefined });
      return { success: true };
    } catch (error) {
      set({ deciding: false });
      return { success: false, error: message(error, 'Could not link this profile.') };
    }
  },

  reject: async reviewId => {
    set({ deciding: true });
    try {
      await accountLinkReviewService.decide({ reviewId, decision: 'reject' });
      const { reviews } = await accountLinkReviewService.list();
      set({ reviews, deciding: false, loading: false, error: undefined });
      return { success: true };
    } catch (error) {
      set({ deciding: false });
      return { success: false, error: message(error, 'Could not decline this profile link.') };
    }
  },
}));
