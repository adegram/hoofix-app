import { View } from 'react-native';
import { router } from 'expo-router';
import { C, tradeOf } from '@/theme';
import { API, ask, setSide, signOut, useMe } from '@/store';
import { openPage } from '@/device';
import { Avatar, H1, ListBtn, Rating, Screen, T, st } from '@/ui';
import { Switch } from '@/shared';
export default function Profile() {
  const me = useMe(), f = me.fixer; if (!f) return null; const edit = (e: string) => router.push({ pathname: '/setup', params: { edit: e } });
  return <Screen><View style={[st.row, { paddingTop: 10 }]}><Avatar name={me.name} photo={f.photo} s={76} /><View style={{ flex: 1, gap: 2 }}><H1 s={25}>{me.name}</H1><T w={400} c={C.sub}>{tradeOf(f.trade).name}, {me.area}</T><Rating v={f.rating} /></View></View>
    <Switch title="Switch to Client" sub="Need something fixed yourself?" on={() => { setSide('client'); router.replace('/home'); }} />
    <View><ListBtn n="photo" t="Photos of your work" note={String(f.work.length)} on={() => edit('work')} /><ListBtn n="wallet" t="Prices and visit fee" on={() => edit('prices')} /><ListBtn n="id" t="ID and photo" on={() => edit('docs')} /><ListBtn n="user" t="Your details" on={() => router.push('/name')} /><ListBtn n="shield" t="Safety and support" on={() => openPage(API + '/support')} /><ListBtn n="id" t="Privacy and your data" on={() => router.push('/privacy')} /><ListBtn n="close" t="Log out" on={() => ask({ title: 'Log out of Hoofix?', body: 'You’ll go offline and stop getting jobs.', yes: 'Log out', go: () => signOut() })} /></View><T w={400} s={14} c={C.sub}>{me.phone}</T></Screen>;
}
