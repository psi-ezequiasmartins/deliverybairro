import React, { useState } from 'react';
import { Alert, Text, TouchableOpacity, View } from 'react-native';
import AuthLayout from '../components/AuthLayout';
import FormField from '../components/FormField';
import PrimaryButton from '../components/PrimaryButton';
import { useAuth } from '../contexts/AuthContext';
import { getApiErrorMessage } from '../utils/errors';
import { colors } from '../theme';

const transports = [
  { value: 'DRIVING', label: 'Carro / moto' },
  { value: 'BICYCLING', label: 'Bicicleta' },
  { value: 'WALKING', label: 'A pé' }
];

export default function Register() {
  const { register } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [transport, setTransport] = useState('DRIVING');
  const [plate, setPlate] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!email.trim() || !password) {
      Alert.alert('Dados obrigatórios', 'Informe os dados da sua conta já cadastrada no UserApp.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Senha inválida', 'A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    setLoading(true);
    try {
      await register(email, password, transport, plate);
    } catch (error) {
      Alert.alert('Não foi possível enviar a solicitação', getApiErrorMessage(error, error.message || 'Tente novamente.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Solicitar perfil"
      subtitle="Use sua conta existente. Nenhum novo usuário ou senha será criado."
    >
      <FormField
        label="E-mail da conta UserApp"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
      />
      <FormField
        label="Senha da conta UserApp"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
      />
      <Text style={{ color: colors.ink, fontWeight: '600', marginBottom: 8 }}>Meio de transporte</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12 }}>
        {transports.map((item) => (
          <TouchableOpacity
            key={item.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: transport === item.value }}
            onPress={() => setTransport(item.value)}
            style={{
              backgroundColor: transport === item.value ? colors.primary : colors.white,
              borderColor: transport === item.value ? colors.primary : colors.border,
              borderRadius: 20,
              borderWidth: 1,
              marginBottom: 8,
              marginRight: 8,
              paddingHorizontal: 14,
              paddingVertical: 9
            }}
          >
            <Text style={{ color: transport === item.value ? colors.white : colors.ink }}>{item.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <FormField
        label="Placa (opcional)"
        value={plate}
        onChangeText={setPlate}
        autoCapitalize="characters"
        maxLength={10}
      />
      <PrimaryButton title="Enviar para aprovação" loading={loading} onPress={submit} />
      <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 12, textAlign: 'center' }}>
        O nome, telefone e senha são os da sua conta em usuarios. O Delivery precisa ativar o perfil antes do primeiro acesso.
      </Text>
    </AuthLayout>
  );
}
