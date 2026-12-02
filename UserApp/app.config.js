module.exports = ({ config }) => {
  const sentryOrganization = process.env.SENTRY_ORG;
  const sentryProject = process.env.SENTRY_PROJECT;
  const sentryAuthToken = process.env.SENTRY_AUTH_TOKEN;
  const sentryDsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  const sentryEnvironment = process.env.SENTRY_ENVIRONMENT
    || process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT
    || 'preview';
  const sentryPlugins = sentryOrganization && sentryProject && sentryAuthToken && sentryDsn
    ? [[
      '@sentry/react-native/expo',
      {
        organization: sentryOrganization,
        project: sentryProject,
        url: 'https://sentry.io/',
        useNativeInit: true,
        options: {
          dsn: sentryDsn,
          environment: sentryEnvironment,
          tracesSampleRate: 0,
        },
      },
    ]]
    : [];

  return {
    ...config,
    plugins: [...(config.plugins || []), ...sentryPlugins],
  };
};
