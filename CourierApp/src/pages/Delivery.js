import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  StyleSheet,
  Text,
  View
} from 'react-native';
import * as Location from 'expo-location';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { FontAwesome5, MaterialIcons } from '@expo/vector-icons';
import PrimaryButton from '../components/PrimaryButton';
import api from '../config/apiAxios';
import { useAuth } from '../contexts/AuthContext';
import { colors } from '../theme';
import { getApiErrorMessage } from '../utils/errors';

function decodePolyline(encoded) {
  const points = [];
  let index = 0;
  let latitude = 0;
  let longitude = 0;
  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    latitude += (result & 1) ? ~(result >> 1) : (result >> 1);
    result = 0;
    shift = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    longitude += (result & 1) ? ~(result >> 1) : (result >> 1);
    points.push({ latitude: latitude / 1e5, longitude: longitude / 1e5 });
  }
  return points;
}

function validCoordinate(latitude, longitude) {
  if (latitude === null || latitude === undefined || latitude === '' ||
      longitude === null || longitude === undefined || longitude === '') return null;
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { latitude: lat, longitude: lng };
}

function distanceInMeters(from, to) {
  const radians = (value) => value * Math.PI / 180;
  const latitudeDelta = radians(to.latitude - from.latitude);
  const longitudeDelta = radians(to.longitude - from.longitude);
  const value = Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(from.latitude)) * Math.cos(radians(to.latitude)) *
    Math.sin(longitudeDelta / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

export default function Delivery({ route }) {
  const { setCourier } = useAuth();
  const [order, setOrder] = useState(route.params.order);
  const [location, setLocation] = useState(null);
  const [routePoints, setRoutePoints] = useState([]);
  const [routeWarning, setRouteWarning] = useState('');
  const [locationError, setLocationError] = useState('');
  const [busy, setBusy] = useState(false);
  const mapRef = useRef(null);
  const lastRouteOrigin = useRef(null);
  const lastRouteTarget = useRef('');

  const pickup = useMemo(
    () => validCoordinate(order.pickupLatitude, order.pickupLongitude),
    [order.pickupLatitude, order.pickupLongitude]
  );
  const destination = useMemo(
    () => validCoordinate(order.deliveryLatitude, order.deliveryLongitude),
    [order.deliveryLatitude, order.deliveryLongitude]
  );
  const target = order.courierStatus === 'in_delivery' ? destination : pickup;
  const mode = { DRIVING: 'driving', BICYCLING: 'bicycling', WALKING: 'walking' }[order.TRANSPORTE] || 'driving';

  useEffect(() => {
    let subscription;
    let active = true;

    async function startLocationUpdates() {
      if (order.courierStatus === 'delivered') return;
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status !== 'granted') {
          setLocationError('Permita o acesso à localização para compartilhar sua posição com o cliente.');
          return;
        }
        subscription = await Location.watchPositionAsync({
          accuracy: Location.Accuracy.Balanced,
          distanceInterval: 15,
          timeInterval: 10000
        }, async (position) => {
          if (!active) return;
          const point = validCoordinate(position.coords.latitude, position.coords.longitude);
          if (!point) return;
          setLocation(point);
          setLocationError('');
          try {
            await api.post(`/api/courier/orders/${order.orderId}/location`, point);
          } catch (error) {
            if (active) setLocationError(getApiErrorMessage(error, 'A posição não pôde ser enviada ao servidor.'));
          }
        });
      } catch (error) {
        if (active) setLocationError(getApiErrorMessage(error, 'Não foi possível iniciar o GPS.'));
      }
    }

    startLocationUpdates();
    return () => {
      active = false;
      subscription?.remove();
    };
  }, [order.orderId, order.courierStatus]);

  useEffect(() => {
    let active = true;
    async function loadRoute() {
      if (!location || !target) {
        setRoutePoints([]);
        return;
      }
      const targetKey = `${target.latitude},${target.longitude}`;
      if (lastRouteTarget.current !== targetKey) {
        lastRouteTarget.current = targetKey;
        lastRouteOrigin.current = null;
      }
      if (lastRouteOrigin.current && distanceInMeters(lastRouteOrigin.current, location) < 150) return;
      lastRouteOrigin.current = location;
      const key = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
      if (!key) {
        setRoutePoints([location, target]);
        setRouteWarning('Chave do Google Maps ausente: exibindo o trajeto aproximado.');
        return;
      }
      try {
        const origin = `${location.latitude},${location.longitude}`;
        const destinationCoordinates = `${target.latitude},${target.longitude}`;
        const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin}&destination=${destinationCoordinates}&mode=${mode}&key=${key}`;
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Google Directions retornou HTTP ${response.status}`);
        const data = await response.json();
        const encoded = data.routes?.[0]?.overview_polyline?.points;
        if (data.status !== 'OK' || !encoded) {
          throw new Error(`Google Directions: ${data.status || 'rota não encontrada'}`);
        }
        if (active) {
          setRoutePoints(decodePolyline(encoded));
          setRouteWarning('');
        }
      } catch (error) {
        if (active) {
          setRoutePoints([location, target]);
          setRouteWarning(`Não foi possível obter a rota viária; exibindo trajeto aproximado. ${error.message}`);
        }
      }
    }
    loadRoute();
    return () => { active = false; };
  }, [location, target, mode]);

  useEffect(() => {
    const points = [location, pickup, destination].filter(Boolean);
    if (points.length > 0) {
      mapRef.current?.fitToCoordinates(points, {
        edgePadding: { top: 60, right: 40, bottom: 60, left: 40 },
        animated: true
      });
    }
  }, [location, pickup, destination]);

  async function updateStatus(action) {
    setBusy(true);
    try {
      const { data } = await api.post(`/api/courier/orders/${order.orderId}/${action}`);
      setOrder(data.order);
      if (action === 'deliver') {
        Alert.alert('Entrega confirmada', `O pedido #${order.orderId} foi marcado como entregue.`);
        try {
          const profile = await api.get('/api/courier/profile');
          setCourier(profile.data.courier);
        } catch (profileError) {
          setLocationError(getApiErrorMessage(profileError, 'Entrega salva, mas o status do perfil não foi atualizado.'));
        }
      }
    } catch (error) {
      Alert.alert('Não foi possível atualizar o pedido', getApiErrorMessage(error, 'Atualize a tela e tente novamente.'));
    } finally {
      setBusy(false);
    }
  }

  function openNavigation() {
    if (!target) {
      Alert.alert('Endereço sem coordenadas', 'O pedido não possui coordenadas válidas para navegação.');
      return;
    }
    const url = `https://www.google.com/maps/dir/?api=1&destination=${target.latitude},${target.longitude}&travelmode=${mode}`;
    Linking.openURL(url).catch((error) => {
      Alert.alert('Não foi possível abrir o mapa', error.message);
    });
  }

  const initial = location || pickup || destination || { latitude: -19.82277, longitude: -43.98033 };
  const isDelivering = order.courierStatus === 'in_delivery';

  return (
    <View style={styles.container}>
      <View style={styles.orderSummary}>
        <Text style={styles.orderTitle}>Pedido #{order.orderId}</Text>
        <Text style={styles.addressLabel}>{isDelivering ? 'Entregar em' : 'Retirar em'}</Text>
        <Text style={styles.address}>{isDelivering ? order.deliveryAddress : order.pickupAddress}</Text>
      </View>
      {locationError ? <Text style={styles.error}>{locationError}</Text> : null}
      {routeWarning ? <Text style={styles.warning}>{routeWarning}</Text> : null}
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={{
          ...initial,
          latitudeDelta: 0.025,
          longitudeDelta: 0.025
        }}
        showsUserLocation
        showsMyLocationButton
      >
        {location && (
          <Marker coordinate={location} title="Sua localização">
            <View style={styles.courierMarker}><FontAwesome5 name="motorcycle" size={17} color="#FFF" /></View>
          </Marker>
        )}
        {pickup && (
          <Marker coordinate={pickup} title={order.deliveryName || 'Retirada'}>
            <View style={styles.pickupMarker}><FontAwesome5 name="store" size={16} color="#FFF" /></View>
          </Marker>
        )}
        {destination && (
          <Marker coordinate={destination} title="Endereço de entrega">
            <View style={styles.destinationMarker}><MaterialIcons name="location-on" size={21} color="#FFF" /></View>
          </Marker>
        )}
        {routePoints.length > 1 && <Polyline coordinates={routePoints} strokeColor={colors.primary} strokeWidth={5} />}
      </MapView>
      <View style={styles.actions}>
        <PrimaryButton title="Abrir navegação" secondary onPress={openNavigation} />
        {order.courierStatus === 'accepted' || order.courierStatus === 'picking_up' ? (
          <PrimaryButton title="Confirmar retirada" loading={busy} onPress={() => updateStatus('pickup')} />
        ) : null}
        {isDelivering ? (
          <PrimaryButton title="Confirmar entrega" loading={busy} onPress={() => updateStatus('deliver')} />
        ) : null}
        {order.courierStatus === 'delivered' ? <Text style={styles.delivered}>Entrega concluída.</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: colors.white, flex: 1 },
  orderSummary: { paddingHorizontal: 16, paddingVertical: 12 },
  orderTitle: { color: colors.ink, fontSize: 17, fontWeight: '700' },
  addressLabel: { color: colors.muted, fontSize: 12, fontWeight: '700', marginTop: 7 },
  address: { color: colors.ink, fontSize: 14, lineHeight: 20, marginTop: 3 },
  map: { flex: 1 },
  actions: { padding: 12 },
  error: { backgroundColor: '#FEF3F2', color: colors.danger, paddingHorizontal: 14, paddingVertical: 8 },
  warning: { backgroundColor: '#FFFAEB', color: '#93370D', fontSize: 12, paddingHorizontal: 14, paddingVertical: 7 },
  courierMarker: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: 20, height: 38, justifyContent: 'center', width: 38 },
  pickupMarker: { alignItems: 'center', backgroundColor: '#16803C', borderRadius: 20, height: 36, justifyContent: 'center', width: 36 },
  destinationMarker: { alignItems: 'center', backgroundColor: '#175CD3', borderRadius: 20, height: 36, justifyContent: 'center', width: 36 },
  delivered: { color: colors.success, fontSize: 16, fontWeight: '700', padding: 12, textAlign: 'center' }
});
