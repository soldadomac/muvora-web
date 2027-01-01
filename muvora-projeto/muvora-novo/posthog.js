import PostHog from 'posthog-react-native';
import Constants from 'expo-constants';

// Read the project token optionally from app.config.js extras; never construct PostHog
// with a placeholder token when POSTHOG_PROJECT_TOKEN is unset.
const token = Constants.expoConfig?.extra?.posthogProjectToken?.trim() || undefined;
const host = Constants.expoConfig?.extra?.posthogHost?.trim() || 'https://us.i.posthog.com';
const environment = Constants.expoConfig?.extra?.posthogEnvironment?.trim() || (__DEV__ ? 'development' : 'production');

if (!token && __DEV__) {
  console.error(
    'POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once POSTHOG_PROJECT_TOKEN is configured'
  );
}

// PostHog client instance, or null when POSTHOG_PROJECT_TOKEN is unset.
// Import it from './posthog' and call it with optional chaining: posthog?.capture(...)
export const posthog = token
  ? new PostHog(token, {
      host,
      captureAppLifecycleEvents: true,
      // SDK-native log capture: only lines sent explicitly via posthog.logger / posthog.captureLog
      // are exported. Existing console.* output is not forwarded.
      logs: {
        serviceName: 'muvora-app',
        environment,
      },
      // Global exception autocapture: uncaught errors and unhandled promise rejections.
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

// Purpose-written log line marking app start; emitted and not awaited (flushed by the SDK in the background).
posthog?.logger.info('app_started');
