import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, N, away, first, tradeOf, whenText } from '@/theme';
import { api, attempt, set, useLoad, useMe } from '@/store';
import { askForNotifications, whereAmI } from '@/device';
import { Avatar, Btn, Empty, H1, H2, Icon, P, Screen, T, Wait } from '@/ui';
import { LIVE, LiveCard } from '@/shared';
import type { Earnings, Job, Me } from '@/types';
export default function Work() {
  const me = useMe(), f = me.fixer, i = useSafeAreaInsets(), ok = f?.status === 'approved', [busy, setBusy] = useState(false), req = useLoad<Job[]>(ok ? '/fixer/requests' : null, ['requests', 'job']), mine = useLoad<Job[]>(ok ? '/fixer/jobs' : null, ['job']), earn = useLoad<Earnings>(ok ? '/fixer/earnings' : null, ['job']);
  if (!f) return null;
  if (!ok) return <Checking me={me} />;
  const toggle = async () => { if (busy) return; setBusy(true); await attempt(async () => { const at = f.online ? null : await whereAmI(); set({ me: await api<Me>('/fixer/online', 'POST', { online: !f.online, ...(at ?? {}) }) }); await req.reload(); if (!f.online) void askForNotifications(); }); setBusy(false); };
  const today = earn.data?.days.at(-1), live = mine.data?.filter((j) => LIVE.includes(j.status)) ?? [], list = req.data ?? [];
  const line = (j: Job) => ({ booked: `Booked for ${whenText(j).toLowerCase()}`, on_way: `Head to ${first(j.client.name)}`, arrived: 'Enter the start code', working: 'You’re on the job', finished: j.payMethod === 'cash' ? 'Confirm your cash' : 'Waiting for payment' })[j.status as 'booked'] ?? '';
  return <Screen edge={false} pad={false} gap={0} dark refresh={() => Promise.all([req.refresh(), mine.reload(), earn.reload()])} busy={req.busy}>
    <View style={{ backgroundColor: C.plum, padding: 20, paddingTop: i.top + 18, gap: 18 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Avatar name={me.name} photo={f.photo} s={46} /><T w={700} s={18} c={C.white} numberOfLines={1} style={{ flex: 1 }}>{me.name}</T><Pressable accessibilityRole="switch" accessibilityLabel="Take jobs" accessibilityState={{ checked: f.online, busy }} onPress={toggle} style={{ height: 46, borderRadius: 23, paddingLeft: 18, paddingRight: 8, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: f.online ? C.org : C.plum2, opacity: busy ? 0.6 : 1 }}><T w={700} c={f.online ? C.ink : C.white}>{f.online ? 'Online' : 'Offline'}</T><View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: f.online ? C.ink : C.lilac }} /></Pressable></View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}><View><T w={400} s={15} c={C.pale}>Earned today</T><T w={800} s={40} lh={1.15} c={C.white}>{N(today?.amount ?? 0)}</T></View><View style={{ alignItems: 'flex-end' }}><T w={700} s={22} c={C.white}>{today?.jobs ?? 0}</T><T w={400} s={15} c={C.pale}>{today?.jobs === 1 ? 'job today' : 'jobs today'}</T></View></View></View>
    <View style={{ padding: 20, paddingTop: 18, gap: 12 }}>{live.map((j) => <LiveCard key={j.id} title={line(j)} sub={j.description} on={() => router.push(`/task/${j.id}`)} />)}
      {!f.online && !list.length ? <Empty t="You’re offline" sub="Go online and jobs near you will show up here."><Btn t="Go online" on={toggle} busy={busy} style={{ alignSelf: 'stretch', marginTop: 8 }} /></Empty> : <><H2>{tradeOf(f.trade).name} jobs near you</H2>{!req.data ? <Wait error={req.error} retry={req.refresh} /> : list.length ? list.map((j) => <Pressable key={j.id} accessibilityRole="button" onPress={() => router.push(`/task/${j.id}`)} style={({ pressed }) => ({ borderWidth: 1.5, borderColor: j.direct ? C.org : C.line, borderRadius: 20, padding: 16, gap: 8, opacity: pressed ? 0.6 : 1 })}><View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}><T w={700} s={24} lh={1.2}>{N(j.price)}</T><T w={600} s={15} c={C.sub}>{j.myOffer?.status === 'pending' ? `You offered ${N(j.myOffer.price)}` : whenText(j)}</T></View><T s={17} numberOfLines={3}>{j.description}</T><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon n="pin" s={17} c={C.sub} /><T w={400} s={15} c={C.sub}>{j.direct ? 'Asked for you. ' : ''}{j.client.name}, {away(j.km)}</T></View></Pressable>) : <P style={{ paddingVertical: 14 }}>Nothing right now. Keep Hoofix online and we’ll tell you when a job comes in.</P>}</>}</View></Screen>;
}
function Checking({ me }: { me: Me }) {
  const f = me.fixer!, no = f.status === 'rejected';
  return <Screen bg={C.plum} dark fill gap={18}><View style={{ paddingTop: 44, gap: 20, alignItems: 'flex-start', flex: 1 }}><Avatar name={me.name} photo={f.photo} s={120} /><H1 s={36} c={C.white}>{no ? 'One thing to fix' : 'We’re checking your profile'}</H1><P s={18} c={C.pale}>{no ? f.rejectReason : 'We look at every ID by hand. We’ll tell you as soon as you’re live, and jobs near you will show here.'}</P></View><Btn t={no ? 'Update my profile' : 'Look at my profile'} on={() => router.push({ pathname: '/setup', params: { edit: 'docs' } })} /></Screen>;
}
