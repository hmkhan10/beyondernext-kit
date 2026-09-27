import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import type { Analytics } from 'firebase/analytics';

// Firebase config. Every value here is public — they identify your project,
// they don't grant access to it. That's why they're all NEXT_PUBLIC_.
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

/**
 * Returns null when Firebase isn't configured.
 *
 * Analytics is optional in this kit — if someone doesn't set the keys, the
 * app should run, not crash on a missing env var during `next build`.
 */
export function getFirebaseApp(): FirebaseApp | null {
  if (!firebaseConfig.apiKey || !firebaseConfig.projectId) return null;

  // initializeApp() on an already-initialized app throws. This is the
  // standard guard for hot reload + multiple imports.
  return getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
}

let analyticsInstance: Analytics | null = null;
let analyticsPending: Promise<Analytics | null> | null = null;

/**
 * Lazily creates the Analytics singleton.
 *
 * `firebase/analytics` is imported dynamically because it touches
 * `window`/`document` at module load, and any file that reaches this one from
 * a Server Component would otherwise blow up during SSR.
 */
function ensureAnalytics(): Promise<Analytics | null> {
  if (analyticsInstance) return Promise.resolve(analyticsInstance);
  if (analyticsPending) return analyticsPending;

  analyticsPending = (async () => {
    if (typeof window === 'undefined') return null;

    const app = getFirebaseApp();
    if (!app) return null;

    try {
      const { getAnalytics, isSupported } = await import('firebase/analytics');

      // False for bots, Safari in some configurations, and users with ad
      // personalisation off. Returning null is correct — not an error.
      if (!(await isSupported())) return null;

      analyticsInstance = getAnalytics(app);
      return analyticsInstance;
    } catch (err) {
      console.warn('[analytics] init failed:', err);
      return null;
    }
  })();

  return analyticsPending;
}

/**
 * Fire an event. No-op when Firebase isn't set up, so you can scatter these
 * through the app without guarding every call site.
 *
 * Keep the event names boring and consistent: `page_view`, `signup`,
 * `checkout_started`, `plan_upgraded`. Renaming them later means losing
 * history.
 */
export async function logEvent(
  name: string,
  params: Record<string, string | number | boolean | undefined> = {}
) {
  const analytics = await ensureAnalytics();
  if (!analytics) return;

  const { logEvent: firebaseLogEvent } = await import('firebase/analytics');
  firebaseLogEvent(analytics, name, params);
}
