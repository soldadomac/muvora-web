import PostHog from 'posthog-react-native';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

// Read the project token optionally from app.config.js extras. Never construct a
// PostHog client with a placeholder token when POSTHOG_PROJECT_TOKEN is unset.
const token = Constants.expoConfig?.extra?.posthogProjectToken?.trim() || undefined;
const host = Constants.expoConfig?.extra?.posthogHost?.trim() || 'https://us.i.posthog.com';
const environment =
  Constants.expoConfig?.extra?.posthogEnvironment?.trim() ||
  (__DEV__ ? 'development' : 'production');

if (!token && __DEV__) {
  console.error(
    'POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once POSTHOG_PROJECT_TOKEN is configured'
  );
}

// One client is shared by the app. A short flush interval and flushAt: 1 make
// low-volume preview sessions visible promptly instead of waiting for a large batch.
export const posthog = token
  ? new PostHog(token, {
      host,
      captureAppLifecycleEvents: true,
      flushAt: 1,
      flushInterval: 5000,
      maxBatchSize: 100,
      maxQueueSize: 1000,
      logs: {
        serviceName: 'muvora-app',
        environment,
      },
      errorTracking: {
        autocapture: {
          uncaughtExceptions: true,
          unhandledRejections: true,
          console: [],
        },
      },
    })
  : null;

if (posthog && __DEV__) {
  posthog.debug(true);
}

// A dedicated startup event confirms that the configured client can enqueue an
// event in each runtime. Flush immediately so preview checks do not depend on
// the SDK's batch threshold or the user staying on the page.
if (posthog) {
  posthog.capture('muvora_app_started', {
    platform: Platform.OS,
    environment,
  });
  posthog.flush().catch((error) => {
    if (__DEV__) console.warn('PostHog initial flush failed:', error?.message || error);
  });
}
