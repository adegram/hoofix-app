import { useEffect, useRef } from 'react';
import { Platform, View } from 'react-native';
import Constants from 'expo-constants';
import MapView, { Marker } from 'react-native-maps';
import { DrawnMap, type MapProps } from './DrawnMap';
import { C } from './theme';
import { Icon, Nut } from './ui';

// Google's map crashes on Android without a key, so fall back to the drawn one.
const real = Platform.OS === 'ios' || !!Constants.expoConfig?.extra?.androidMaps;
export function JobMap(p: MapProps) {
  const ref = useRef<MapView>(null), a = { latitude: p.to.lat, longitude: p.to.lng }, b = p.from ? { latitude: p.from.lat, longitude: p.from.lng } : null;
  useEffect(() => { if (real && b) ref.current?.fitToCoordinates([a, b], { edgePadding: { top: 70, bottom: 50, left: 60, right: 60 }, animated: true }); }, [a.latitude, a.longitude, b?.latitude, b?.longitude]);
  if (!real) return <DrawnMap {...p} />;
  return <View accessible accessibilityLabel={p.label} style={{ height: p.h, overflow: 'hidden' }}><MapView ref={ref} style={{ flex: 1 }} initialRegion={{ ...a, latitudeDelta: 0.03, longitudeDelta: 0.03 }} pitchEnabled={false} rotateEnabled={false} toolbarEnabled={false}>
    <Marker coordinate={a}><View style={{ backgroundColor: C.plum, borderRadius: 20, padding: 8 }}><Icon n="home" c={C.white} s={20} /></View></Marker>{b ? <Marker coordinate={b}><View style={{ backgroundColor: C.org, borderRadius: 22, padding: 8, borderWidth: 3, borderColor: C.white }}><Nut s={20} c={C.ink} /></View></Marker> : null}</MapView></View>;
}
