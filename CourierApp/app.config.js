const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '.env') });

module.exports = ({ config }) => {
  const googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY
    || config.android?.config?.googleMaps?.apiKey;

  return {
    ...config,
    android: {
      ...config.android,
      config: {
        ...config.android?.config,
        ...(googleMapsApiKey ? { googleMaps: { apiKey: googleMapsApiKey } } : {})
      }
    },
    extra: {
      ...config.extra,
      ...(googleMapsApiKey ? { googleMapsApiKey } : {})
    }
  };
};
