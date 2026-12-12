const FUNCTION_REGION = 'australia-southeast1';

/**
 * React Native's URL parser accepts a bare region such as "australia-southeast1"
 * as a valid address. Firebase then requests "/agreementList" on the phone
 * instead of Cloud Functions. Callers must pass this full host.
 */
export function regionalFunctionsOrigin(projectId: string): string {
  return `https://${FUNCTION_REGION}-${projectId}.cloudfunctions.net`;
}
