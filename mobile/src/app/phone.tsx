import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { C } from '@/theme';
import { API, api, attempt } from '@/store';
import { openPage } from '@/device';
import { Btn, Field, H1, P, Screen, T, Top } from '@/ui';
export default function Phone() {
  const [tel, setTel] = useState('');
  const send = () => attempt(async () => { const r = await api<{ phone: string; devCode?: string }>('/auth/code', 'POST', { phone: tel }); router.push({ pathname: '/code', params: { phone: r.phone, demo: r.devCode ?? '' } }); });
  return <Screen top={<Top />} foot={<Btn t="Send code" on={send} off={tel.replace(/\D/g, '').length < 10} style={{ flex: 1 }} />}>
    <H1>What’s your phone number?</H1><P>We’ll text you a code to confirm it’s you.</P>
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}><View style={{ height: 54, paddingHorizontal: 14, borderRadius: 14, backgroundColor: C.surf, justifyContent: 'center' }}><T w={600} s={17}>+234</T></View><View style={{ flex: 1 }}><Field label="Phone number" value={tel} onChangeText={(v) => setTel(v.replace(/[^\d+ ]/g, '').slice(0, 18))} placeholder="0801 555 0142" keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" autoFocus onSubmitEditing={() => { void send(); }} /></View></View>
    <P s={14}>By continuing you agree to our <T s={14} w={600} accessibilityRole="link" style={{ textDecorationLine: 'underline' }} onPress={() => openPage(API + '/terms')}>terms</T> and <T s={14} w={600} accessibilityRole="link" style={{ textDecorationLine: 'underline' }} onPress={() => openPage(API + '/privacy')}>privacy policy</T>.</P></Screen>;
}
