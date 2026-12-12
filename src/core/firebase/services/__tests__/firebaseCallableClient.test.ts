import { regionalFunctionsOrigin } from '../firebaseFunctionsEndpoint';

describe('regionalFunctionsOrigin', () => {
  it('addresses the australia-southeast1 function host directly', () => {
    expect(regionalFunctionsOrigin('rmsh-rentals-b7655')).toBe(
      'https://australia-southeast1-rmsh-rentals-b7655.cloudfunctions.net',
    );
  });
});
