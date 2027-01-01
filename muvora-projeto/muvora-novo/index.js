import React from 'react';
import { registerRootComponent } from 'expo';
import { PostHogProvider } from 'posthog-react-native';

import App from './App';
import { posthog } from './posthog';

function Root() {
  // Skip the provider when PostHog is not configured (no project token).
  if (!posthog) return <App />;
  return (
    <PostHogProvider client={posthog} autocapture={{ captureScreens: false }}>
      <App />
    </PostHogProvider>
  );
}

// registerRootComponent calls AppRegistry.registerComponent('main', () => Root);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(Root);
