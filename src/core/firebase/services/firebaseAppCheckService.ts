import { getApp as getNativeApp } from '@react-native-firebase/app';
import {
  initializeAppCheck as initializeNativeAppCheck,
  getLimitedUseToken,
  ReactNativeFirebaseAppCheckProvider,
} from '@react-native-firebase/app-check';
import { CustomProvider, initializeAppCheck, type AppCheck } from 'firebase/app-check';
import type { FirebaseApp } from 'firebase/app';

let instance: AppCheck | undefined;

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
  // Fetch tokens on demand: the short JS cache must not trigger background refresh.
  const nativeCheck = initializeNativeAppCheck(nativeApp, { provider, isTokenAutoRefreshEnabled: false });
  instance = initializeAppCheck(app, {
    provider: new CustomProvider({
      getToken: async () => {
        const result = await getLimitedUseToken(await nativeCheck);
        // Conservative cache lifetime; replay-protected callables request a fresh token.
        return { token: result.token, expireTimeMillis: Date.now() + 60000 };
      },
    }),
    isTokenAutoRefreshEnabled: false,
  });
  return instance;
}
