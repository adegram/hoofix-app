import { View } from 'react-native';
import { router } from 'expo-router';
import { C } from '@/theme';
import { API, ask, setSide, signOut, useMe } from '@/store';
import { openPage } from '@/device';
import { Avatar, H1, ListBtn, Screen, T, st } from '@/ui';
import { Switch } from '@/shared';
export default function Account() {
  const me = useMe(), isFixer = me.fixer && me.fixer.status !== 'draft';
  return <Screen><View style={[st.row, { paddingTop: 10 }]}><Avatar name={me.name} s={76} /><View style={{ flex: 1 }}><H1 s={25}>{me.name}</H1><T w={400} c={C.sub}>Client, {me.area}</T></View></View>
    <Switch title={isFixer ? 'Switch to Fixer' : 'Become a Fixer'} sub="Good with your hands? Get paid for it." on={() => { if (isFixer) { setSide('fixer'); router.replace('/work'); } else router.push('/setup'); }} />
    <View><ListBtn n="user" t="Your details" on={() => router.push('/name')} /><ListBtn n="shield" t="Safety and support" on={() => openPage(API + '/support')} /><ListBtn n="id" t="Privacy and your data" on={() => router.push('/privacy')} /><ListBtn n="close" t="Log out" on={() => ask({ title: 'Log out of Hoofix?', yes: 'Log out', go: () => signOut() })} /></View><T w={400} s={14} c={C.sub}>{me.phone}</T></Screen>;
}
