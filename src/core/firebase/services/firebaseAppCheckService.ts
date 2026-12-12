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
    apple: {
      // App Attest stalls on device and does not fall back, so agreement calls
      // never leave the phone. DeviceCheck returns a token the function accepts.
      provider: 'deviceCheck',
    },
  });
  // initializeAppCheck resolves to the native instance. Token calls must await it.
  const nativeCheckPromise = initializeNativeAppCheck(nativeApp, {
    provider,
    isTokenAutoRefreshEnabled: false,
  });
  instance = initializeAppCheck(app, {
    provider: new CustomProvider({
      getToken: async () => {
        const result = await withTimeout(
          (async () => {
            const nativeCheck = await nativeCheckPromise;
            const tokenResult = await getNativeAppCheckToken(nativeCheck);
            if (!tokenResult.token) {
              throw new Error('APP_CHECK_FAILED');
            }
            return tokenResult;
          })(),
        );
        // List and download do not consume tokens. One token covers every rental
        // card on a profile.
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
