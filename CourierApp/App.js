import 'react-native-gesture-handler';
import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from './src/contexts/AuthContext';
import SignIn from './src/pages/SignIn';
import Register from './src/pages/Register';
import ResetPassword from './src/pages/ResetPassword';
import PendingProfile from './src/pages/PendingProfile';
import Home from './src/pages/Home';
import Delivery from './src/pages/Delivery';
import { colors } from './src/theme';

const Stack = createNativeStackNavigator();

function AppNavigation() {
  const { loading, courier, pending } = useAuth();
  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={{ marginTop: 12, color: colors.muted }}>Carregando CourierApp...</Text>
      </View>
    );
  }
  if (pending) return <PendingProfile />;

  return (
    <NavigationContainer>
      <Stack.Navigator
        key={courier ? 'courier' : 'auth'}
        screenOptions={{
          headerStyle: { backgroundColor: colors.ink },
          headerTintColor: colors.white,
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: colors.background }
        }}
      >
        {courier ? (
          <>
            <Stack.Screen name="Home" component={Home} options={{ title: 'CourierApp' }} />
            <Stack.Screen name="Delivery" component={Delivery} options={{ title: 'Rota da entrega' }} />
          </>
        ) : (
          <>
            <Stack.Screen name="SignIn" component={SignIn} options={{ headerShown: false }} />
            <Stack.Screen name="Register" component={Register} options={{ title: 'Perfil de entregador' }} />
            <Stack.Screen name="ResetPassword" component={ResetPassword} options={{ title: 'Recuperar senha' }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" backgroundColor={colors.ink} />
        <AppNavigation />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
