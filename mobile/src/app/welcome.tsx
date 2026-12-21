import { View } from 'react-native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { Redirect, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '@/theme';
import { Btn, H1, Logo, P } from '@/ui';
import { set, useStore } from '@/store';
import { ROOMS } from '@/rooms';
export default function Welcome() {
  const i = useSafeAreaInsets(), inside = useStore((s) => !!s.token && !!s.me);
  if (inside) return <Redirect href="/" />;
  return <View style={{ flex: 1, backgroundColor: C.plum }}><StatusBar style="light" />
    <View style={{ flex: 1, minHeight: 0 }}>{[['electric', 'hair'], ['painter', 'carpenter']].map((r) => <View key={r[0]} style={{ flex: 1, flexDirection: 'row' }}>{r.map((k) => <Image key={k} source={ROOMS[k]} contentFit="cover" contentPosition="bottom" style={{ flex: 1 }} accessible={false} />)}</View>)}</View>
    <View style={{ padding: 24, paddingTop: 28, paddingBottom: i.bottom + 24, gap: 14 }}><Logo c={C.white} /><H1 s={34} c={C.white}>Who can fix it? Someone near you.</H1><P c={C.pale}>Skilled people for your home, your hair and everything in between.</P>
      <View style={{ gap: 10, paddingTop: 6 }}><Btn t="Create an account" on={() => router.push('/role')} /><Btn t="I already have an account" kind="plum" on={() => { set({ joinAs: 'client' }); router.push({ pathname: '/phone', params: { back: '1' } }); }} /></View></View></View>;
}
