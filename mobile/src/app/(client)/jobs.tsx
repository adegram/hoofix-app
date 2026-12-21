import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { C, N, dateText, tradeOf } from '@/theme';
import { useLoad } from '@/store';
import { Avatar, Btn, Empty, H1, H2, Icon, Screen, T, Wait, st } from '@/ui';
import { LIVE, LiveCard, clientLine } from '@/shared';
import type { Job } from '@/types';
export default function Jobs() {
  const { data, error, busy, refresh } = useLoad<Job[]>('/jobs', ['job']), live = data?.filter((j) => LIVE.includes(j.status)) ?? [], past = data?.filter((j) => !LIVE.includes(j.status)) ?? [];
  return <Screen refresh={refresh} busy={busy}><H1>Your jobs</H1>{!data ? <Wait error={error} retry={refresh} /> : !data.length ? <Empty t="Nothing booked yet" sub="Post a job and see who’s free near you."><Btn t="Post a job" on={() => router.push('/post')} /></Empty> : <>{live.map((j) => <LiveCard key={j.id} title={clientLine(j)} sub={j.description} on={() => router.push(`/job/${j.id}`)} />)}{past.length ? <View><H2>Past jobs</H2>{past.map((j) => <Pressable key={j.id} accessibilityRole="button" onPress={() => router.push(`/job/${j.id}`)} style={({ pressed }) => [st.row, st.line, { opacity: pressed ? 0.6 : 1 }]}>{j.fixer ? <Avatar name={j.fixer.name} photo={j.fixer.photo} s={52} /> : <View style={{ width: 52, height: 52, borderRadius: 15, backgroundColor: tradeOf(j.trade).tint, alignItems: 'center', justifyContent: 'center' }}><Icon d={tradeOf(j.trade).icon} /></View>}<View style={{ flex: 1 }}><T w={700} s={17} numberOfLines={1}>{j.description}</T><T w={400} s={15} c={C.sub}>{j.status === 'paid' ? `${j.fixer?.name}, ${dateText(j.paidAt!)}` : clientLine(j)}</T></View>{j.status === 'paid' ? <T w={700}>{N(j.price)}</T> : null}</Pressable>)}</View> : null}</>}</Screen>;
}
