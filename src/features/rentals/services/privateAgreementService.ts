import { callRegionalFunction } from '@core/firebase/services/firebaseCallableClient';

export interface PrivateAgreement {
  agreementId: string;
  signedAt: string;
}

export const privateAgreementService = {
  list: (rentalId: string) =>
    callRegionalFunction<{ agreements: PrivateAgreement[] }>('agreementList', {
      rentalId,
    }),
  download: (agreementId: string) =>
    callRegionalFunction<{ url: string }>('agreementDownload', { agreementId }),
};
