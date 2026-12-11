import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BASE_URL } from '@env';

if (!BASE_URL) {
  throw new Error('BASE_URL não está definida no arquivo .env');
}

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json'
  }
});

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('courier_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default api;
