import { getFunctions, httpsCallable } from 'firebase/functions';
import { getFirebaseAppOrNull } from '@core/firebase/services/firebaseAppInitializationService';
export interface PrivateAgreement { agreementId: string; signedAt: string }
async function call<T>(name: string, data: unknown): Promise<T> {
  const app = getFirebaseAppOrNull();
  if (!app) throw new Error('AUTH_REQUIRED');
  return (await httpsCallable<unknown, T>(getFunctions(app, 'australia-southeast1'), name)(data)).data;
}
export const privateAgreementService = {
  list: (rentalId: string) => call<{ agreements: PrivateAgreement[] }>('agreementList', { rentalId }),
  download: (agreementId: string) => call<{ url: string }>('agreementDownload', { agreementId }),
};
