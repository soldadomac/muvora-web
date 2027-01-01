// Extends app.json (passed in as `config`) with values read from the environment at build time.
module.exports = ({ config }) => ({
  ...config,
  extra: {
    ...config.extra,
    posthogProjectToken: process.env.POSTHOG_PROJECT_TOKEN,
    posthogHost: process.env.POSTHOG_HOST || 'https://us.i.posthog.com',
    posthogEnvironment:
      process.env.POSTHOG_ENVIRONMENT ||
      (process.env.NODE_ENV === 'production' ? 'production' : 'development'),
  },
});
