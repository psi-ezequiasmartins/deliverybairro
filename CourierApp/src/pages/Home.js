import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import api from '../config/apiAxios';
import { colors } from '../theme';
import { getApiErrorMessage } from '../utils/errors';

function OrderCard({ order, active, onPress, onAccept, busy, canAccept = true }) {
  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onPress}
      style={styles.card}
    >
      <View style={styles.cardTop}>
        <Text style={styles.orderNumber}>Pedido #{order.orderId}</Text>
        <Text style={[styles.status, active ? styles.activeStatus : styles.availableStatus]}>
          {active ? 'Em andamento' : 'Disponível'}
        </Text>
      </View>
      <Text style={styles.deliveryName}>{order.deliveryName}</Text>
      <Text style={styles.lineLabel}>Retirada</Text>
      <Text style={styles.address}>{order.pickupAddress || 'Endereço do estabelecimento indisponível'}</Text>
      <Text style={styles.lineLabel}>Entrega para {order.customerName || 'cliente'}</Text>
      <Text style={styles.address}>{order.deliveryAddress}</Text>
      {active ? (
        <Text style={styles.openLink}>Abrir rota e atualizar entrega ›</Text>
      ) : (
        <TouchableOpacity
          disabled={busy || !canAccept}
          onPress={onAccept}
          style={[styles.acceptButton, (busy || !canAccept) && styles.disabled]}
        >
          {busy
            ? <ActivityIndicator color={colors.white} />
            : <Text style={styles.acceptText}>{canAccept ? 'Aceitar pedido' : 'Fique online para aceitar'}</Text>}
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
}

export default function Home({ navigation }) {
  const { courier, setCourier, signOut, sessionError } = useAuth();
  const [availableOrders, setAvailableOrders] = useState([]);
  const [acceptedOrders, setAcceptedOrders] = useState([]);
  const [availability, setAvailability] = useState(courier?.STATUS === 'online');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [acceptingId, setAcceptingId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setAvailability(courier?.STATUS === 'online');
  }, [courier?.STATUS]);

  const loadOrders = useCallback(async (isRefresh) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [available, accepted] = await Promise.all([
        api.get('/api/courier/orders/available'),
        api.get('/api/courier/orders/accepted')
      ]);
      setAvailableOrders(available.data.orders || []);
      setAcceptedOrders(accepted.data.orders || []);
      setError('');
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Não foi possível carregar os pedidos.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    loadOrders(false);
  }, [loadOrders]));

  async function changeAvailability(nextValue) {
    setAvailability(nextValue);
    try {
      const { data } = await api.put('/api/courier/availability', {
        STATUS: nextValue ? 'online' : 'offline'
      });
      setCourier((current) => ({ ...current, STATUS: data.status }));
    } catch (requestError) {
      setAvailability(!nextValue);
      Alert.alert('Não foi possível atualizar o status', getApiErrorMessage(requestError, 'Tente novamente.'));
    }
  }

  async function acceptOrder(order) {
    setAcceptingId(order.orderId);
    try {
      const { data } = await api.post(`/api/courier/orders/${order.orderId}/accept`);
      setAcceptedOrders((current) => [data.order, ...current]);
      setAvailableOrders((current) => current.filter((item) => item.orderId !== order.orderId));
      setCourier((current) => ({ ...current, STATUS: 'busy' }));
      navigation.navigate('Delivery', { order: data.order });
    } catch (requestError) {
      Alert.alert('Não foi possível aceitar', getApiErrorMessage(requestError, 'Atualize a lista e tente novamente.'));
      loadOrders(true);
    } finally {
      setAcceptingId(null);
    }
  }

  const renderActive = ({ item }) => (
    <OrderCard
      order={item}
      active
      onPress={() => navigation.navigate('Delivery', { order: item })}
    />
  );

  return (
    <View style={styles.container}>
      <View style={styles.profile}>
        <View style={styles.profileInfo}>
          <Text style={styles.greeting}>Olá, {courier?.NOME || 'entregador'}</Text>
          <Text style={styles.profileCaption}>Courier #{courier?.COURIER_ID} · Conta #{courier?.USER_ID}</Text>
        </View>
        <TouchableOpacity onPress={() => Alert.alert('Sair', 'Deseja encerrar a sessão?', [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Sair', style: 'destructive', onPress: signOut }
        ])}>
          <Text style={styles.signOut}>Sair</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.availability}>
        <View>
          <Text style={styles.availabilityTitle}>{availability ? 'Você está online' : 'Você está offline'}</Text>
          <Text style={styles.availabilityCaption}>Altere sua disponibilidade para entregas</Text>
        </View>
        <Switch
          value={availability}
          onValueChange={changeAvailability}
          trackColor={{ false: '#D0D5DD', true: '#F6B38F' }}
          thumbColor={availability ? colors.primary : '#F2F4F7'}
        />
      </View>

      <FlatList
        data={acceptedOrders}
        keyExtractor={(item) => String(item.orderId)}
        renderItem={renderActive}
        ListHeaderComponent={(
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Minhas entregas</Text>
            <Text style={styles.sectionCount}>{acceptedOrders.length}</Text>
          </View>
        )}
        ListEmptyComponent={!loading ? <Text style={styles.empty}>Nenhuma entrega em andamento.</Text> : null}
        ListFooterComponent={(
          <View>
            {sessionError ? <Text style={styles.error}>{sessionError}</Text> : null}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Pedidos para retirada</Text>
              <Text style={styles.sectionCount}>{availableOrders.length}</Text>
            </View>
            {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
            {loading ? <ActivityIndicator color={colors.primary} style={{ margin: 20 }} /> : null}
            {availableOrders.map((order) => (
              <OrderCard
                key={order.orderId}
                order={order}
                busy={acceptingId === order.orderId}
                canAccept={availability}
                onAccept={() => acceptOrder(order)}
                onPress={() => {}}
              />
            ))}
            {!loading && !availableOrders.length ? <Text style={styles.empty}>Não há pedidos aguardando retirada.</Text> : null}
          </View>
        )}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadOrders(true)} tintColor={colors.primary} />}
        contentContainerStyle={styles.list}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  profile: { alignItems: 'center', backgroundColor: colors.ink, flexDirection: 'row', justifyContent: 'space-between', padding: 18 },
  profileInfo: { flex: 1 },
  greeting: { color: colors.white, fontSize: 20, fontWeight: '700' },
  profileCaption: { color: '#D0D5DD', fontSize: 12, marginTop: 4 },
  signOut: { color: '#FFB18A', fontWeight: '700', padding: 8 },
  availability: { alignItems: 'center', backgroundColor: colors.white, borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 13 },
  availabilityTitle: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  availabilityCaption: { color: colors.muted, fontSize: 12, marginTop: 3 },
  list: { padding: 14, paddingBottom: 30 },
  sectionHeader: { alignItems: 'center', flexDirection: 'row', marginBottom: 10, marginTop: 8 },
  sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: '700' },
  sectionCount: { backgroundColor: '#FDE9DE', borderRadius: 12, color: colors.primary, fontWeight: '700', marginLeft: 8, overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 3 },
  card: { backgroundColor: colors.white, borderColor: '#EAECF0', borderRadius: 12, borderWidth: 1, marginBottom: 12, padding: 15 },
  cardTop: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  orderNumber: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  status: { borderRadius: 12, fontSize: 11, overflow: 'hidden', paddingHorizontal: 9, paddingVertical: 5 },
  activeStatus: { backgroundColor: '#DCFCE7', color: colors.success },
  availableStatus: { backgroundColor: '#FEF0C7', color: '#93370D' },
  deliveryName: { color: colors.ink, fontSize: 15, fontWeight: '600', marginTop: 12 },
  lineLabel: { color: colors.muted, fontSize: 12, fontWeight: '700', marginTop: 10 },
  address: { color: colors.ink, fontSize: 14, lineHeight: 20, marginTop: 3 },
  acceptButton: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: 8, marginTop: 14, minHeight: 44, justifyContent: 'center' },
  acceptText: { color: colors.white, fontSize: 15, fontWeight: '700' },
  disabled: { opacity: 0.6 },
  openLink: { color: colors.primary, fontWeight: '700', marginTop: 14 },
  empty: { color: colors.muted, fontSize: 14, marginBottom: 14, paddingVertical: 8 },
  error: { color: colors.danger, lineHeight: 20, marginBottom: 8 }
});
