module.exports = ({ config }) => {
  const sentryOrganization = process.env.SENTRY_ORG;
  const sentryProject = process.env.SENTRY_PROJECT;
  const sentryAuthToken = process.env.SENTRY_AUTH_TOKEN;
  const sentryPlugins = sentryOrganization && sentryProject && sentryAuthToken
    ? [[
      '@sentry/react-native/expo',
      {
        organization: sentryOrganization,
        project: sentryProject,
        url: 'https://sentry.io/',
      },
    ]]
    : [];

  return {
    ...config,
    plugins: [...(config.plugins || []), ...sentryPlugins],
  };
};
