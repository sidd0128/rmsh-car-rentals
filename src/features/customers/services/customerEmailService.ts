import { getFunctions, httpsCallable } from 'firebase/functions';
import { executeWithFreshFirebaseSession } from '@core/firebase/auth/services/firebaseAuthSessionService';
import { getFirebaseAppOrNull } from '@core/firebase/services/firebaseAppInitializationService';

interface SendCustomerReportResponse {
  recipientCount: number;
}

export const customerEmailService = {
  async sendCustomerReport(customerId: string): Promise<number> {
    const app = getFirebaseAppOrNull();
    if (!app) {
      throw new Error('Firebase is not configured.');
    }

    return executeWithFreshFirebaseSession(async () => {
      const sendCustomerReport = httpsCallable<
        { customerId: string },
        SendCustomerReportResponse
      >(getFunctions(app), 'sendCustomerReport');
      const result = await sendCustomerReport({ customerId });
      return result.data.recipientCount;
    });
  },
};
