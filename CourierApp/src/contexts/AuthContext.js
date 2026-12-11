import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../config/apiAxios';

const AuthContext = createContext(null);
const TOKEN_KEY = 'courier_token';
const PROFILE_KEY = 'courier_profile';
const PENDING_KEY = 'courier_profile_pending';

export function AuthProvider({ children }) {
  const [loading, setLoading] = useState(true);
  const [courier, setCourier] = useState(null);
  const [pending, setPending] = useState(false);
  const [sessionError, setSessionError] = useState('');

  useEffect(() => {
    async function restoreSession() {
      try {
        const [token, savedProfile, savedPending] = await Promise.all([
          AsyncStorage.getItem(TOKEN_KEY),
          AsyncStorage.getItem(PROFILE_KEY),
          AsyncStorage.getItem(PENDING_KEY)
        ]);
        if (savedPending === 'true') {
          setPending(true);
        } else if (token && savedProfile) {
          const profile = JSON.parse(savedProfile);
          setCourier(profile);
          try {
            const { data } = await api.get('/api/courier/profile');
            const nextCourier = data.courier || profile;
            setCourier(nextCourier);
            await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(nextCourier));
          } catch (error) {
            if (error.response) {
              await AsyncStorage.multiRemove([TOKEN_KEY, PROFILE_KEY]);
              setCourier(null);
              setSessionError(error.response.data?.error || 'A sessão não é mais válida.');
            } else {
              setSessionError('Sem conexão com o servidor. A sessão salva será mantida até a conexão voltar.');
            }
          }
        } else if (token) {
          await AsyncStorage.multiRemove([TOKEN_KEY, PROFILE_KEY]);
        }
      } catch (error) {
        setSessionError(`Não foi possível restaurar a sessão: ${error.message}`);
      } finally {
        setLoading(false);
      }
    }
    restoreSession();
  }, []);

  async function signIn(email, password) {
    const { data } = await api.post('/api/courier/authenticate', {
      EMAIL: email.trim(),
      PASSWORD: password.trim(),
      timezoneOffset: new Date().getTimezoneOffset()
    });
    if (!data.token || !data.courier?.COURIER_ID || !data.courier?.USER_ID) {
      throw new Error('Resposta de autenticação inválida.');
    }
    await AsyncStorage.multiSet([
      [TOKEN_KEY, data.token],
      [PROFILE_KEY, JSON.stringify(data.courier)]
    ]);
    await AsyncStorage.removeItem(PENDING_KEY);
    setSessionError('');
    setPending(false);
    setCourier(data.courier);
  }

  async function register(email, password, transport, plate) {
    await api.post('/api/courier/register', {
      EMAIL: email.trim(),
      PASSWORD: password,
      TRANSPORTE: transport,
      PLACA: plate.trim()
    });
    await AsyncStorage.setItem(PENDING_KEY, 'true');
    setSessionError('');
    setPending(true);
  }

  async function requestPasswordReset(email) {
    await api.post('/api/courier/request-password-reset', { email: email.trim() });
  }

  async function resetPassword(email, code, password) {
    await api.post('/api/courier/reset-password', {
      email: email.trim(),
      code: code.trim(),
      PASSWORD: password
    });
  }

  async function signOut() {
    await AsyncStorage.multiRemove([TOKEN_KEY, PROFILE_KEY, PENDING_KEY]);
    setCourier(null);
    setPending(false);
    setSessionError('');
  }

  const value = useMemo(() => ({
    loading,
    courier,
    pending,
    sessionError,
    signIn,
    register,
    requestPasswordReset,
    resetPassword,
    signOut,
    setCourier
  }), [loading, courier, pending, sessionError]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return context;
}
