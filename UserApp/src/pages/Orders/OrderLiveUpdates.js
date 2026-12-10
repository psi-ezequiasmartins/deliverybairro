import React, { useEffect, useRef, useState } from 'react';
import MapView, { Marker, Polyline } from 'react-native-maps';
import {
  ActivityIndicator,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { FontAwesome5, MaterialIcons } from '@expo/vector-icons';
import api, { isDevelopment } from '../../config/apiAxios';
import socket from '../../services/socket';
import { joinRoom, leaveRoom } from '../../services/socketRoomManager';
import { calculateDistance } from '../../utils/geolocation';

const INITIAL_REGION = {
  latitude: -19.82277,
  longitude: -43.98033,
  latitudeDelta: 0.02,
  longitudeDelta: 0.02
};

function coordinates(latitude, longitude) {
  if (latitude === null || latitude === undefined || latitude === '' ||
      longitude === null || longitude === undefined || longitude === '') return null;
  const parsedLatitude = Number(latitude);
  const parsedLongitude = Number(longitude);
  if (!Number.isFinite(parsedLatitude) || !Number.isFinite(parsedLongitude)) return null;
  if (parsedLatitude < -90 || parsedLatitude > 90 ||
      parsedLongitude < -180 || parsedLongitude > 180) return null;
  return { latitude: parsedLatitude, longitude: parsedLongitude };
}

export default function OrderLiveUpdates({ pedido }) {
  const [pickupCoords, setPickupCoords] = useState(null);
  const [deliveryCoords, setDeliveryCoords] = useState(
    coordinates(pedido?.LATITUDE, pedido?.LONGITUDE)
  );
  const [courierCoords, setCourierCoords] = useState(null);
  const [courierStatus, setCourierStatus] = useState(pedido?.COURIER_STATUS || null);
  const [orderStatus, setOrderStatus] = useState(pedido?.STATUS || null);
  const [distance, setDistance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [trackingError, setTrackingError] = useState('');
  const mapRef = useRef(null);
  const mounted = useRef(false);

  const orderId = pedido?.PEDIDO_ID;
  const routeTarget = ['accepted', 'picking_up'].includes(courierStatus)
    ? pickupCoords
    : deliveryCoords;

  async function loadTracking() {
    try {
      const { data } = await api.get(`/api/orders/${orderId}/tracking`);
      if (!mounted.current) return;
      const pickup = coordinates(data.pickupLatitude, data.pickupLongitude);
      const delivery = coordinates(data.deliveryLatitude, data.deliveryLongitude);
      const courier = coordinates(data.latitude, data.longitude);

      setPickupCoords(pickup);
      if (delivery) setDeliveryCoords(delivery);
      setCourierCoords(data.courierId && courier ? courier : null);
      setCourierStatus(data.courierStatus || null);
      setOrderStatus(data.status || null);
      setTrackingError('');

      const target = ['accepted', 'picking_up'].includes(data.courierStatus)
        ? pickup
        : delivery;
      if (courier && target) {
        const distanceKm = calculateDistance(
          courier.latitude,
          courier.longitude,
          target.latitude,
          target.longitude
        );
        setDistance(distanceKm.toFixed(1));
      } else {
        setDistance(null);
      }

      const points = [courier, pickup, delivery].filter(Boolean);
      if (points.length && mapRef.current) {
        mapRef.current.fitToCoordinates(points, {
          edgePadding: { top: 60, right: 60, bottom: 60, left: 60 },
          animated: true
        });
      }
    } catch (error) {
      if (!mounted.current) return;
      setTrackingError('Não foi possível atualizar o rastreamento agora.');
      if (isDevelopment) console.error('Erro ao carregar rastreamento:', error.message);
    } finally {
      if (mounted.current) setLoading(false);
    }
  }

  useEffect(() => {
    mounted.current = true;
    if (!orderId) {
      setLoading(false);
      setTrackingError('Pedido não disponível para rastreamento.');
      return () => {
        mounted.current = false;
      };
    }

    const room = `order_${orderId}`;
    if (!socket.connected) socket.connect();
    joinRoom(room, true);

    const refreshFromOrderEvent = (event) => {
      if (Number(event?.orderId) !== Number(orderId)) return;
      if (event.status) setOrderStatus(event.status);
      if (event.courierStatus) setCourierStatus(event.courierStatus);
      loadTracking();
    };

    loadTracking();
    const interval = setInterval(loadTracking, 10000);
    socket.on('orderStatusUpdated', refreshFromOrderEvent);

    return () => {
      mounted.current = false;
      clearInterval(interval);
      socket.off('orderStatusUpdated', refreshFromOrderEvent);
      leaveRoom(room);
    };
  }, [orderId]);

  const fitMap = () => {
    const points = [courierCoords, pickupCoords, deliveryCoords].filter(Boolean);
    if (points.length > 0) {
      mapRef.current?.fitToCoordinates(points, {
        edgePadding: { top: 60, right: 60, bottom: 60, left: 60 },
        animated: true
      });
    }
  };

  const centerOnCourier = () => {
    if (!courierCoords) return;
    mapRef.current?.animateToRegion({
      ...courierCoords,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01
    }, 500);
  };

  const statusText = {
    accepted: 'Entregador designado',
    picking_up: 'Entregador a caminho da retirada',
    in_delivery: 'Pedido a caminho',
    delivered: 'Pedido entregue',
    PRONTO_PARA_RETIRADA: 'Aguardando retirada',
    SAIU_PARA_ENTREGA: 'Pedido a caminho',
    ENTREGUE: 'Pedido entregue',
    FINALIZADO: 'Pedido finalizado'
  }[courierStatus] || {
    PRONTO_PARA_RETIRADA: 'Aguardando retirada',
    SAIU_PARA_ENTREGA: 'Pedido a caminho',
    ENTREGUE: 'Pedido entregue',
    FINALIZADO: 'Pedido finalizado'
  }[orderStatus] || 'Aguardando atualização do pedido';

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#FF6B35" />
        <Text style={styles.message}>Carregando rastreamento...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.statusHeader}>
        <View style={styles.statusInfo}>
          <MaterialIcons
            name={courierStatus === 'delivered' ? 'check-circle' : 'delivery-dining'}
            size={22}
            color={courierStatus === 'delivered' ? '#22C55E' : '#FF6B35'}
          />
          <Text style={styles.statusText}>{statusText}</Text>
        </View>
        {distance && <Text style={styles.distanceText}>{distance} km em linha reta</Text>}
      </View>

      {trackingError ? <Text style={styles.error}>{trackingError}</Text> : null}
      {!courierCoords && !trackingError && (
        <Text style={styles.message}>Aguardando a localização do entregador.</Text>
      )}

      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={{
          ...(pickupCoords || deliveryCoords || INITIAL_REGION),
          latitudeDelta: 0.02,
          longitudeDelta: 0.02
        }}
        showsUserLocation
        showsMyLocationButton={false}
      >
        {courierCoords && (
          <Marker coordinate={courierCoords} title="Entregador">
            <View style={styles.courierMarker}>
              <FontAwesome5 name="motorcycle" size={18} color="#FFF" />
            </View>
          </Marker>
        )}
        {pickupCoords && (
          <Marker coordinate={pickupCoords} title={pedido?.DELIVERY_NOME || 'Local de retirada'}>
            <View style={styles.pickupMarker}>
              <FontAwesome5 name="store" size={17} color="#FFF" />
            </View>
          </Marker>
        )}
        {deliveryCoords && (
          <Marker coordinate={deliveryCoords} title="Endereço de entrega">
            <View style={styles.deliveryMarker}>
              <FontAwesome5 name="map-marker-alt" size={17} color="#FFF" />
            </View>
          </Marker>
        )}
        {courierCoords && routeTarget && (
          <Polyline
            coordinates={[courierCoords, routeTarget]}
            strokeWidth={4}
            strokeColor="#FF6B35"
            lineDashPattern={[8, 6]}
          />
        )}
      </MapView>

      <View style={styles.mapControls}>
        <TouchableOpacity style={styles.controlButton} onPress={centerOnCourier}>
          <MaterialIcons name="my-location" size={24} color="#FF6B35" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.controlButton} onPress={fitMap}>
          <MaterialIcons name="zoom-out-map" size={24} color="#FF6B35" />
        </TouchableOpacity>
      </View>
      <Text style={styles.caption}>O traçado é aproximado; a localização é atualizada a cada 10 segundos.</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFF' },
  statusHeader: {
    minHeight: 58,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB'
  },
  statusInfo: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  statusText: { color: '#222', fontWeight: '600', fontSize: 15 },
  distanceText: { color: '#555', fontSize: 12 },
  map: { flex: 1 },
  message: { color: '#555', padding: 12, textAlign: 'center' },
  error: { color: '#B91C1C', padding: 12, textAlign: 'center' },
  caption: { color: '#666', fontSize: 11, padding: 8, textAlign: 'center' },
  mapControls: { position: 'absolute', right: 14, bottom: 44, gap: 8 },
  controlButton: {
    backgroundColor: '#FFF',
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3
  },
  courierMarker: {
    backgroundColor: '#FF6B35',
    padding: 9,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#FFF'
  },
  pickupMarker: {
    backgroundColor: '#3B82F6',
    padding: 9,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#FFF'
  },
  deliveryMarker: {
    backgroundColor: '#22C55E',
    padding: 9,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#FFF'
  }
});
