import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import PrimaryButton from '../components/PrimaryButton';
import { useAuth } from '../contexts/AuthContext';
import { colors } from '../theme';

export default function PendingProfile() {
  const { signOut } = useAuth();
  return (
    <SafeAreaView style={styles.container}>
      <Image source={require('../../assets/logo.png')} style={styles.logo} resizeMode="contain" />
      <Text style={styles.title}>Solicitação enviada</Text>
      <Text style={styles.message}>
        Seu perfil está aguardando aprovação pelo Delivery. Você poderá entrar no CourierApp quando o cadastro for ativado.
      </Text>
      <View style={styles.button}>
        <PrimaryButton title="Voltar ao login" onPress={signOut} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', backgroundColor: colors.background, flex: 1, justifyContent: 'center', padding: 24 },
  logo: { height: 140, marginBottom: 20, width: 190 },
  title: { color: colors.ink, fontSize: 23, fontWeight: '700' },
  message: { color: colors.muted, fontSize: 16, lineHeight: 23, marginTop: 12, textAlign: 'center' },
  button: { marginTop: 20, width: '100%' }
});
