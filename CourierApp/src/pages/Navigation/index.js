import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import MapViewDirections from 'react-native-maps-directions';
import Constants from 'expo-constants';
import * as Location from 'expo-location';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { OrderContext } from '../../contexts/OrderContext';
import Logger from '../../utils/logger';

const INITIAL_REGION = {
  latitude: -19.82277,
  longitude: -43.98033,
  latitudeDelta: 0.04,
  longitudeDelta: 0.04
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

export default function Navigation({ route, navigation }) {
  const { orderId } = route.params;
  const { updateDeliveryLocation, fetchOrderDetails } = useContext(OrderContext);
  const [order, setOrder] = useState(route.params?.order || null);
  const [location, setLocation] = useState(null);
  const [routeInfo, setRouteInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [locationError, setLocationError] = useState('');
  const locationSubscription = useRef(null);
  const mapRef = useRef(null);
  const mapsApiKey = Constants.expoConfig?.extra?.googleMapsApiKey;

  useEffect(() => {
    let active = true;

    async function startLocationUpdates() {
      try {
        const orderDetails = await fetchOrderDetails(orderId);
        if (active && orderDetails) setOrder(orderDetails);

        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status !== 'granted') {
          setLocationError('Permita o acesso à localização para compartilhar o trajeto.');
          return;
        }

        const currentPosition = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High
        });
        if (!active) return;

        const currentLocation = {
          latitude: currentPosition.coords.latitude,
          longitude: currentPosition.coords.longitude
        };
        setLocation(currentLocation);
        const saved = await updateDeliveryLocation(orderId, currentLocation);
        if (!saved) setLocationError('Sua localização não está sendo compartilhada com o cliente.');

        const subscription = await Location.watchPositionAsync({
          accuracy: Location.Accuracy.High,
          timeInterval: 10000,
          distanceInterval: 50
        }, async (position) => {
          const nextLocation = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          };
          setLocation(nextLocation);
          const locationSaved = await updateDeliveryLocation(orderId, nextLocation);
          setLocationError(locationSaved
            ? ''
            : 'Sua localização não está sendo compartilhada com o cliente.');
        });

        if (active) locationSubscription.current = subscription;
        else subscription.remove();
      } catch (error) {
        Logger.error('Navigation', 'Erro ao iniciar localização', { message: error.message, orderId });
        setLocationError('Não foi possível obter ou compartilhar sua localização.');
        Alert.alert('Localização indisponível', 'Verifique a permissão de localização e tente novamente.');
      } finally {
        if (active) setLoading(false);
      }
    }

    startLocationUpdates();
    return () => {
      active = false;
      locationSubscription.current?.remove();
      locationSubscription.current = null;
    };
  }, [orderId, fetchOrderDetails, updateDeliveryLocation]);

  const pickup = useMemo(() => coordinates(
    order?.PICKUP_LATITUDE,
    order?.PICKUP_LONGITUDE
  ), [order?.PICKUP_LATITUDE, order?.PICKUP_LONGITUDE]);

  const delivery = useMemo(() => coordinates(
    order?.DELIVERY_LATITUDE || order?.LATITUDE,
    order?.DELIVERY_LONGITUDE || order?.LONGITUDE
  ), [
    order?.DELIVERY_LATITUDE,
    order?.DELIVERY_LONGITUDE,
    order?.LATITUDE,
    order?.LONGITUDE
  ]);

  const orderStatus = order?.COURIER_STATUS || order?.STATUS;
  const isPickupStage = ['accepted', 'picking_up'].includes(orderStatus);
  const destination = isPickupStage ? pickup : delivery;
  const destinationAddress = isPickupStage
    ? order?.PICKUP_ADDRESS
    : order?.DELIVERY_ADDRESS;
  const mapRegion = location || destination || pickup || delivery || INITIAL_REGION;

  function showRouteDetails(result) {
    setRouteInfo({
      distance: `${result.distance.toFixed(1)} km`,
      duration: `${Math.ceil(result.duration)} min`
    });
    mapRef.current?.fitToCoordinates(
      [location, pickup, delivery].filter(Boolean),
      { edgePadding: { top: 80, right: 60, bottom: 160, left: 60 }, animated: true }
    );
  }

  async function openNavigationApp(app) {
    if (!destination) {
      Alert.alert('Destino indisponível', 'O pedido ainda não possui coordenadas para navegação.');
      return;
    }

    const coordinatesText = `${destination.latitude},${destination.longitude}`;
    const url = app === 'waze'
      ? `https://waze.com/ul?ll=${coordinatesText}&navigate=yes`
      : Platform.OS === 'ios'
        ? `comgooglemaps://?daddr=${coordinatesText}&directionsmode=driving`
        : `google.navigation:q=${coordinatesText}`;

    try {
      await Linking.openURL(url);
    } catch (error) {
      if (app === 'google') {
        try {
          await Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${coordinatesText}`);
          return;
        } catch (fallbackError) {
          Logger.error('Navigation', 'Erro ao abrir Google Maps', {
            message: fallbackError.message,
            orderId
          });
        }
      }
      Logger.error('Navigation', 'Erro ao abrir aplicativo de mapas', { app, message: error.message });
      Alert.alert('Erro', 'Não foi possível abrir o aplicativo de mapas.');
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <View style={styles.headerCopy}>
          <Text style={styles.headerTitle}>
            {isPickupStage ? 'Rota para retirada' : 'Rota para entrega'}
          </Text>
          <Text style={styles.headerSubtitle}>Pedido #{orderId}</Text>
        </View>
      </View>

      <View style={styles.destinationCard}>
        <FontAwesome5 name="map-marker-alt" size={18} color="#FF6B35" />
        <Text style={styles.destinationText}>
          {destinationAddress || 'Endereço de destino não informado'}
        </Text>
        {routeInfo && (
          <Text style={styles.routeInfo}>{routeInfo.distance} · {routeInfo.duration}</Text>
        )}
      </View>

      <View style={styles.mapContainer}>
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={{
            ...mapRegion,
            latitudeDelta: 0.04,
            longitudeDelta: 0.04
          }}
          showsUserLocation
          followsUserLocation={false}
        >
          {location && <Marker coordinate={location} title="Sua localização" />}
          {pickup && (
            <Marker coordinate={pickup} title={order?.RESTAURANT_NAME || 'Retirada'}>
              <View style={styles.pickupMarker}>
                <FontAwesome5 name="store" size={16} color="#FFF" />
              </View>
            </Marker>
          )}
          {delivery && (
            <Marker coordinate={delivery} title="Entrega">
              <View style={styles.deliveryMarker}>
                <FontAwesome5 name="home" size={16} color="#FFF" />
              </View>
            </Marker>
          )}
          {location && destination && mapsApiKey && (
            <MapViewDirections
              origin={location}
              destination={destination}
              apikey={mapsApiKey}
              mode={order?.VEHICLE_TYPE || 'DRIVING'}
              strokeWidth={5}
              strokeColor="#FF6B35"
              onReady={showRouteDetails}
              onError={(message) => {
                Logger.error('Navigation', 'Erro ao calcular rota', { message, orderId });
                setRouteInfo(null);
              }}
            />
          )}
        </MapView>
        {loading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#FF6B35" />
          </View>
        )}
      </View>

      {locationError ? <Text style={styles.errorText}>{locationError}</Text> : null}
      {!mapsApiKey && (
        <Text style={styles.errorText}>
          Configure GOOGLE_MAPS_API_KEY para exibir a rota calculada no mapa.
        </Text>
      )}

      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.mapButton, styles.googleButton]}
          onPress={() => openNavigationApp('google')}
        >
          <FontAwesome5 name="map-marked-alt" size={18} color="#FFF" />
          <Text style={styles.buttonText}>Navegar com Google Maps</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.mapButton, styles.wazeButton]}
          onPress={() => openNavigationApp('waze')}
        >
          <FontAwesome5 name="location-arrow" size={18} color="#FFF" />
          <Text style={styles.buttonText}>Navegar com Waze</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#1A1A1A'
  },
  backButton: { padding: 8, marginRight: 10 },
  headerCopy: { flex: 1 },
  headerTitle: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  headerSubtitle: { color: '#AAA', fontSize: 13, marginTop: 2 },
  destinationCard: {
    backgroundColor: '#1A1A1A',
    margin: 12,
    padding: 14,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  destinationText: { color: '#EEE', flex: 1, fontSize: 14 },
  routeInfo: { color: '#FF6B35', fontWeight: '600', fontSize: 12 },
  mapContainer: { flex: 1, overflow: 'hidden' },
  map: { flex: 1 },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.2)'
  },
  pickupMarker: { backgroundColor: '#3B82F6', padding: 9, borderRadius: 22 },
  deliveryMarker: { backgroundColor: '#22C55E', padding: 9, borderRadius: 22 },
  errorText: { color: '#FCA5A5', paddingHorizontal: 12, paddingVertical: 6, textAlign: 'center' },
  actions: { padding: 12, gap: 8, backgroundColor: '#1A1A1A' },
  mapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: 10,
    gap: 10
  },
  googleButton: { backgroundColor: '#4285F4' },
  wazeButton: { backgroundColor: '#00A8CC' },
  buttonText: { color: '#FFF', fontWeight: '700', fontSize: 14 }
});
