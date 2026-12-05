/**
 * src/pages/Groups/index.js
 */

import { StyleSheet, View, Image, Text, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';

import Header from '../../components/Header';

import btn_ofertas from './images/ofertas.jpg';
import btn_sanduiches from './images/sanduiches.jpg';
import btn_hotdogs from './images/hotdogs.jpg';
import btn_bebidas from './images/bebidas.jpg';
import btn_pratosporcoes from './images/pratosporcoes.jpg';
import btn_sushi from './images/sushi.jpg';
import btn_frutasverduras from './images/frutasverduras.jpg';
import btn_medicamentos from './images/medicamentos.jpg';
import btn_gasdecozinha from './images/gasdecozinha.jpg';
import btn_floricultura from './images/floricultura.jpg';
import btn_aguamineral from './images/aguamineral.jpg';
import btn_mercado from './images/mercado.jpg';

export default function Home() {
  const navigation = useNavigation();

  function LinkTo(page, p) {
    return (
      navigation.navigate(page, p)
    )
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View style={styles.container}>
        <Header />
        <ScrollView
          style={styles.gridScroll}
          contentContainerStyle={styles.gridContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.linha}>
            <View style={{ flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
              <TouchableOpacity onPress={() => LinkTo('Deliveries', { id: 101, categoria: "OFERTAS" })}>
                <Image style={[styles.item, { opacity: 1.0 }]} source={btn_ofertas} />
              </TouchableOpacity>
              <Text style={styles.subtitle}>Ofertas</Text>
            </View>
            <View style={{ flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
              <TouchableOpacity onPress={() => LinkTo('Deliveries', { id: 102, categoria: "SANDUICHES" })}>
                <Image style={[styles.item, { opacity: 1.0 }]} source={btn_sanduiches} />
              </TouchableOpacity>
              <Text style={styles.subtitle}>Sanduiches</Text>
            </View>
            <View style={{ flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
              <TouchableOpacity onPress={() => LinkTo('Deliveries', { id: 103, categoria: "HOTDOGS" })}>
                <Image style={[styles.item, { opacity: 1.0 }]} source={btn_hotdogs} />
              </TouchableOpacity>
              <Text style={styles.subtitle}>Hotdogs</Text>
            </View>
          </View>

          <View style={styles.linha}>
            <View style={{ flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
              <TouchableOpacity onPress={() => LinkTo('Deliveries', { id: 104, categoria: "BEBIDAS" })}>
                <Image style={[styles.item, { opacity: 1.0 }]} source={btn_bebidas} />
              </TouchableOpacity>
              <Text style={styles.subtitle}>Bebidas</Text>
            </View>
            <View style={{ flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
              <TouchableOpacity onPress={() => LinkTo('Deliveries', { id: 105, categoria: "PRATOS & PORÇÕES" })}>
                <Image style={[styles.item, { opacity: 1.0 }]} source={btn_pratosporcoes} />
              </TouchableOpacity>
              <Text style={styles.subtitle}>Pratos & Porções</Text>
            </View>
            <View style={{ flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
              <TouchableOpacity onPress={() => LinkTo('Deliveries', { id: 106, categoria: "SUSHI" })}>
                <Image style={[styles.item, { opacity: 1.0 }]} source={btn_sushi} />
              </TouchableOpacity>
              <Text style={styles.subtitle}>Sushi</Text>
            </View>
          </View>

          <View style={styles.linha}>
            <View style={{ flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
              <TouchableOpacity onPress={() => LinkTo('Deliveries', { id: 107, categoria: "FRUTAS & VERDURAS" })}>
                <Image style={[styles.item, { opacity: 1.0 }]} source={btn_frutasverduras} />
              </TouchableOpacity>
              <Text style={styles.subtitle}>Frutas & Verduras</Text>
            </View>
            <View style={{ flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
              <TouchableOpacity onPress={() => LinkTo('Deliveries', { id: 108, categoria: "MEDICAMENTOS" })}>
                <Image style={[styles.item, { opacity: 0.3 }]} source={btn_medicamentos} />
              </TouchableOpacity>
              <Text style={styles.disabled}>Medicamentos</Text>
            </View>
            <View style={{ flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
              <TouchableOpacity onPress={() => LinkTo('Deliveries', { id: 109, categoria: "GÁS DE COZINHA" })}>
                <Image style={[styles.item, { opacity: 1.0 }]} source={btn_gasdecozinha} />
              </TouchableOpacity>
              <Text style={styles.subtitle}>Gás de Cozinha</Text>
            </View>
          </View>

          <View style={styles.linha}>
            <View style={{ flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
              <TouchableOpacity onPress={() => LinkTo('Deliveries', { id: 110, categoria: "FLORICULTURA" })}>
                <Image style={[styles.item, { opacity: 0.3 }]} source={btn_floricultura} />
              </TouchableOpacity>
              <Text style={styles.disabled}>Floricultura</Text>
            </View>
            <View style={{ flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
              <TouchableOpacity onPress={() => LinkTo('Deliveries', { id: 111, categoria: "ÁGUA MINERAL" })}>
                <Image style={[styles.item, { opacity: 1.0 }]} source={btn_aguamineral} />
              </TouchableOpacity>
              <Text style={styles.subtitle}>Água Mineral</Text>
            </View>
            <View style={{ flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
              <TouchableOpacity onPress={() => LinkTo('Deliveries', { id: 112, categoria: "MERCADO" })}>
                <Image style={[styles.item, { opacity: 0.3 }]} source={btn_mercado} />
              </TouchableOpacity>
              <Text style={styles.disabled}>Mercado</Text>
            </View>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'white',
    justifyContent: 'flex-start',
  },
  gridScroll: {
    flex: 1,
  },
  gridContent: {
    flexGrow: 1,
    justifyContent: 'space-evenly',
    paddingTop: 4,
    paddingBottom: 90,
  },
  grupos: {
    flex: 1,
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 10,
  },
  linha: {
    flexDirection: 'row',
    alignSelf: 'center',
  },
  item: {
    width: 90,
    height: 90,
    margin: 3,
    borderRadius: 7,
    resizeMode: 'contain',
  },
  title: {
    color: '#000',
    fontSize: 18,
  },
  subtitle: {
    color: '#000',
    fontSize: 14,
    fontFamily: 'Tahoma',
  },
  disabled: {
    color: '#999',
    fontSize: 14,
    fontFamily: 'Tahoma',
  }
});  
