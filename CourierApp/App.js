/**
 * CourierApp.js
 * App para entregadores do DelireryBairro
 * Sistema de coletas e entregas integrado com UserApp e DeliveryApp
 */

import 'react-native-gesture-handler';
import { useContext, useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LogBox } from 'react-native';
import { AuthContext, AuthProvider } from './src/contexts/AuthContext';
import { OrderProvider } from './src/contexts/OrderContext';
import { TranslateProvider } from './src/contexts/TranslateContext';
import Logger from './src/utils/logger';
import './src/i18n';
import api from './src/config/apiAxios';
import Routes from './src/routes';

LogBox.ignoreAllLogs(true);

// Configura interceptor para logs de requisições
api.interceptors.request.use(
  (config) => {
    Logger.log('API Request:', config.method?.toUpperCase(), config.url);
    return config;
  },
  (error) => {
    Logger.error('API Request Error:', error);
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => {
    Logger.log('API Response:', response.status, response.config.url);
    return response;
  },
  (error) => {
    Logger.error('API Response Error:', error.response?.status, error.config?.url);
    return Promise.reject(error);
  }
);

function AuthenticatedOrderProvider({ children }) {
  const { authenticated } = useContext(AuthContext);
  return authenticated ? <OrderProvider>{children}</OrderProvider> : children;
}

function App() {
  useEffect(() => {
    Logger.log('CourierApp iniciado');
  }, []);

  return (
    <TranslateProvider>
      <AuthProvider>
        <AuthenticatedOrderProvider>
          <SafeAreaProvider>
            <NavigationContainer>
              <StatusBar style="auto" />
              <Routes />
            </NavigationContainer>
          </SafeAreaProvider>
        </AuthenticatedOrderProvider>
      </AuthProvider>
    </TranslateProvider>
  );
}

export default App;