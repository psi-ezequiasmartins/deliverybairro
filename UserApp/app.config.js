module.exports = ({ config }) => {
  const sentryOrganization = process.env.SENTRY_ORG;
  const sentryProject = process.env.SENTRY_PROJECT;
  const sentryDsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  const sentryEnvironment = process.env.SENTRY_ENVIRONMENT
    || process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT
    || 'preview';
  const sentryPlugins = sentryOrganization && sentryProject && sentryDsn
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
  const buildPropertiesPlugins = process.env.ANDROID_MINIFY_RELEASE === 'false'
    ? [[
      'expo-build-properties',
      {
        android: {
          enableMinifyInReleaseBuilds: false,
        },
      },
    ]]
    : [];

  return {
    ...config,
    plugins: [...(config.plugins || []), ...sentryPlugins, ...buildPropertiesPlugins],
  };
};
