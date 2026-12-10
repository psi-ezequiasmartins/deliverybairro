const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '.env') });

const app = require('./app.json').expo;
const googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY
  || app.android?.config?.googleMaps?.apiKey;

module.exports = {
  ...app,
  android: {
    ...app.android,
    config: {
      ...app.android?.config,
      ...(googleMapsApiKey ? { googleMaps: { apiKey: googleMapsApiKey } } : {})
    }
  },
  extra: {
    ...app.extra,
    ...(googleMapsApiKey ? { googleMapsApiKey } : {})
  }
};
