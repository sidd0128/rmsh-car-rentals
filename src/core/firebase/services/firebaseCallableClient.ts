import {
  getFunctions,
  httpsCallable,
  type Functions,
} from 'firebase/functions';
import { getFirebaseAppOrNull } from '@core/firebase/services/firebaseAppInitializationService';
import { regionalFunctionsOrigin } from '@core/firebase/services/firebaseFunctionsEndpoint';

type CallableFetch = (
  url: string,
  init?: {
    method?: string;
    body?: string | null;
    headers?: Record<string, string>;
  },
) => Promise<Response>;

type FunctionsWithFetch = Functions & { fetchImpl?: CallableFetch };

/**
 * React Native's fetch exposes callable replies as blobs. response.json() then
 * fails and the SDK reports a network error. Read the body as text.
 */
const callableFetch: CallableFetch = (url, init) =>
  new Promise(resolve => {
    const xhr = new XMLHttpRequest();
    xhr.open((init?.method || 'POST').toUpperCase(), url);
    xhr.responseType = 'text';
    const headers = init?.headers ?? {};
    Object.keys(headers).forEach(name => {
      const value = headers[name];
      if (value != null) {
        xhr.setRequestHeader(name, String(value));
      }
    });
    xhr.onload = () => {
      const body = typeof xhr.responseText === 'string' ? xhr.responseText : '';
      resolve(
        new Response(body, {
          status: xhr.status || 503,
          headers: {
            'Content-Type':
              xhr.getResponseHeader('Content-Type') || 'application/json',
          },
        }),
      );
    };
    xhr.onerror = () => {
      resolve(
        new Response(
          JSON.stringify({
            error: {
              status: 'UNAVAILABLE',
              message: 'The agreement service could not be reached.',
            },
          }),
          {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      );
    };
    xhr.send(init?.body ?? null);
  });

/** Signed-in call to a function deployed in australia-southeast1. */
export async function callRegionalFunction<T>(
  name: string,
  data?: unknown,
): Promise<T> {
  const app = getFirebaseAppOrNull();
  const projectId = app?.options.projectId;
  if (!app || !projectId) {
    throw new Error('AUTH_REQUIRED');
  }
  const functions = getFunctions(
    app,
    regionalFunctionsOrigin(projectId),
  ) as FunctionsWithFetch;
  functions.fetchImpl = callableFetch;
  return (await httpsCallable<unknown, T>(functions, name)(data)).data;
}
