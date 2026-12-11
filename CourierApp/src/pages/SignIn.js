import React, { useState } from 'react';
import { Alert, Text, TouchableOpacity } from 'react-native';
import AuthLayout from '../components/AuthLayout';
import FormField from '../components/FormField';
import PrimaryButton from '../components/PrimaryButton';
import { useAuth } from '../contexts/AuthContext';
import { getApiErrorMessage } from '../utils/errors';
import { colors } from '../theme';

export default function SignIn({ navigation }) {
  const { signIn, sessionError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!email.trim() || !password) {
      Alert.alert('Dados obrigatórios', 'Informe o e-mail e a senha da sua conta DeliveryBairro.');
      return;
    }
    setLoading(true);
    try {
      await signIn(email, password);
    } catch (error) {
      Alert.alert('Não foi possível entrar', getApiErrorMessage(error, error.message || 'Verifique sua conexão e tente novamente.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Acesso do entregador"
      subtitle="Entre com a mesma conta usada no UserApp."
    >
      <FormField
        label="E-mail"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="next"
      />
      <FormField
        label="Senha"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="password"
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      {sessionError ? (
        <Text accessibilityRole="alert" style={{ color: colors.muted, lineHeight: 19, marginBottom: 8 }}>
          {getApiErrorMessage({ response: { data: { error: sessionError } } }, sessionError)}
        </Text>
      ) : null}
      <PrimaryButton title="Entrar" loading={loading} onPress={submit} />
      <TouchableOpacity onPress={() => navigation.navigate('Register')} style={{ padding: 14 }}>
        <Text style={{ color: colors.primary, fontWeight: '700', textAlign: 'center' }}>
          Ainda não tenho perfil de entregador
        </Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => navigation.navigate('ResetPassword')} style={{ padding: 8 }}>
        <Text style={{ color: colors.muted, textAlign: 'center' }}>Esqueci minha senha</Text>
      </TouchableOpacity>
    </AuthLayout>
  );
}
