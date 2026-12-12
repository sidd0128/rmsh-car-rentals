import { getApp as getNativeApp } from '@react-native-firebase/app';
import {
  initializeAppCheck as initializeNativeAppCheck,
  getToken as getNativeAppCheckToken,
  ReactNativeFirebaseAppCheckProvider,
} from '@react-native-firebase/app-check';
import {
  CustomProvider,
  initializeAppCheck,
  type AppCheck,
} from 'firebase/app-check';
import type { FirebaseApp } from 'firebase/app';

let instance: AppCheck | undefined;
let providerReady: Promise<void> = Promise.resolve();
const TOKEN_WAIT_MS = 20000;

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('APP_CHECK_FAILED')),
      TOKEN_WAIT_MS,
    );
    promise.then(
      value => {
        clearTimeout(timer);
        resolve(value);
      },
      error => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error('APP_CHECK_FAILED'));
      },
    );
  });
}

/** Retains JS Auth/Firestore; native SDK supplies device attestation only. */
export function initializeFirebaseAppCheck(app: FirebaseApp): AppCheck {
  if (instance) return instance;
  const nativeApp = getNativeApp();
  if (nativeApp.options.projectId !== app.options.projectId) {
    throw new Error('Firebase native project configuration mismatch');
  }
  const provider = new ReactNativeFirebaseAppCheckProvider();
  provider.configure({
    android: { provider: __DEV__ ? 'debug' : 'playIntegrity' },
    apple: { provider: __DEV__ ? 'debug' : 'appAttestWithDeviceCheckFallback' },
  });
  const nativeCheck = initializeNativeAppCheck(nativeApp, {
    provider,
    isTokenAutoRefreshEnabled: false,
  });
  const configure = (
    nativeCheck as {
      initializeAppCheck?: (options: object) => Promise<void>;
    }
  ).initializeAppCheck;
  // Native setup is asynchronous. A token request before it finishes never reaches Cloud Functions.
  providerReady =
    typeof configure === 'function'
      ? configure
          .call(nativeCheck, { provider, isTokenAutoRefreshEnabled: false })
          .catch(() => undefined)
      : Promise.resolve();
  instance = initializeAppCheck(app, {
    provider: new CustomProvider({
      getToken: async () => {
        await Promise.race([
          providerReady,
          new Promise<void>(resolve => setTimeout(resolve, 5000)),
        ]);
        const result = await withTimeout(getNativeAppCheckToken(nativeCheck));
        if (!result.token) {
          throw new Error('APP_CHECK_FAILED');
        }
        // List and download do not consume tokens. A one-time token per rental
        // fails when a profile loads several agreements together.
        return {
          token: result.token,
          expireTimeMillis: Date.now() + 50 * 60 * 1000,
        };
      },
    }),
    isTokenAutoRefreshEnabled: false,
  });
  return instance;
}
