import React, { useState } from 'react';
import { Alert, Text } from 'react-native';
import AuthLayout from '../components/AuthLayout';
import FormField from '../components/FormField';
import PrimaryButton from '../components/PrimaryButton';
import { useAuth } from '../contexts/AuthContext';
import { getApiErrorMessage } from '../utils/errors';
import { colors } from '../theme';

export default function ResetPassword() {
  const { requestPasswordReset, resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function sendCode() {
    if (!email.trim()) {
      Alert.alert('E-mail obrigatório', 'Informe o e-mail da conta.');
      return;
    }
    setLoading(true);
    try {
      await requestPasswordReset(email);
      setCodeSent(true);
      Alert.alert('Solicitação enviada', 'Se a conta estiver cadastrada, você receberá um código para redefinir a senha.');
    } catch (error) {
      Alert.alert('Não foi possível enviar o código', getApiErrorMessage(error, error.message || 'Tente novamente.'));
    } finally {
      setLoading(false);
    }
  }

  async function submit() {
    if (!/^\d{6}$/.test(code) || password.length < 6) {
      Alert.alert('Dados inválidos', 'Informe o código de 6 dígitos e uma nova senha com pelo menos 6 caracteres.');
      return;
    }
    setLoading(true);
    try {
      await resetPassword(email, code, password);
      Alert.alert('Senha atualizada', 'A nova senha também será usada para entrar no UserApp.');
    } catch (error) {
      Alert.alert('Não foi possível redefinir a senha', getApiErrorMessage(error, error.message || 'Tente novamente.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout title="Recuperar senha" subtitle="A senha é compartilhada com sua conta UserApp.">
      <FormField
        label="E-mail"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        editable={!codeSent}
      />
      {!codeSent ? (
        <>
          <PrimaryButton title="Enviar código" loading={loading} onPress={sendCode} />
          <Text style={{ color: colors.muted, marginTop: 12, textAlign: 'center' }}>
            O código será enviado para o e-mail da conta associada ao perfil Courier.
          </Text>
        </>
      ) : (
        <>
          <FormField label="Código de 6 dígitos" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} />
          <FormField label="Nova senha" value={password} onChangeText={setPassword} secureTextEntry />
          <PrimaryButton title="Atualizar senha" loading={loading} onPress={submit} />
        </>
      )}
    </AuthLayout>
  );
}
