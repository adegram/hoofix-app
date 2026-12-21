import { ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { C, N, away, first, mins, tradeOf } from '@/theme';
import { fileUrl, useLoad } from '@/store';
import { call, openChat } from '@/device';
import { Avatar, Btn, H1, H2, Icon, IconBtn, P, Rating, Row, Screen, Star, T, Top, Wait } from '@/ui';
import type { FixerFull } from '@/types';
export default function Fixer() {
  const { id } = useLocalSearchParams<{ id: string }>(), { data: f, error, refresh } = useLoad<FixerFull>(`/fixers/${id}`);
  if (!f) return <Screen top={<Top />} fill><Wait error={error} retry={refresh} /></Screen>;
  const m = mins(f.km ?? null), stat = (v: React.ReactNode, l: string) => <View style={{ flex: 1, alignItems: 'center' }}>{v}<T w={400} s={14} c={C.sub}>{l}</T></View>;
  return <Screen top={<Top right={<IconBtn n="flag" label="Report or block" on={() => router.push({ pathname: '/report', params: { id: f.id, name: f.name } })} />} />} foot={<><IconBtn n="phone" label={`Call ${first(f.name)}`} size={54} on={() => call(f.id, f.name)} /><IconBtn n="chat" label={`Message ${first(f.name)}`} size={54} on={() => openChat(f.id, 'client')} /><Btn t={`Book ${first(f.name)}`} style={{ flex: 1 }} on={() => router.push({ pathname: '/post', params: { trade: f.trade, fixerId: f.id, fixerName: f.name } })} /></>}>
    <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}><Avatar name={f.name} photo={f.photo} s={92} /><View style={{ flex: 1, gap: 4 }}><H1 s={25}>{f.name}</H1><T w={400} c={C.sub}>{tradeOf(f.trade).name}, {away(f.km ?? null)}</T><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon n="shield" s={18} c={C.green} /><T w={600} s={15} c={C.green}>ID checked</T></View></View></View>
    <View style={{ flexDirection: 'row', backgroundColor: C.surf, borderRadius: 18, paddingVertical: 14 }}>{stat(<View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Star s={17} /><T w={700} s={19}>{f.rating?.toFixed(1) ?? 'New'}</T></View>, f.ratingCount ? `${f.ratingCount} ${f.ratingCount === 1 ? 'rating' : 'ratings'}` : 'no ratings yet')}{stat(<T w={700} s={19}>{f.jobsDone}</T>, f.jobsDone === 1 ? 'job done' : 'jobs done')}{stat(<T w={700} s={19}>{f.online ? (m ? `${m} min` : 'Online') : 'Offline'}</T>, f.online ? (m ? 'to reach you' : 'right now') : 'can book ahead')}</View>
    {f.bio ? <P>{f.bio}</P> : null}
    {f.work.length ? <View style={{ gap: 12 }}><H2>Their work</H2><ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 20 }}>{f.work.map((w, i) => <Image key={w} source={{ uri: fileUrl(w) }} style={{ width: 150, height: 150, borderRadius: 18, backgroundColor: C.surf }} contentFit="cover" accessibilityLabel={`Work photo ${i + 1}`} />)}</ScrollView></View> : null}
    <View style={{ gap: 12 }}><H2>Usual prices</H2>{f.services.map((s) => <Row key={s.name} l={s.name} r={`from ${N(s.price)}`} />)}<Row l="Visit fee" r={N(f.visitFee)} /><P s={14}>The visit fee is only due if they come and you don’t go ahead with the job.</P></View>
    <View style={{ gap: 12 }}><H2>What clients say</H2>{f.reviews.length ? f.reviews.map((r, i) => <View key={i} style={{ backgroundColor: C.surf, borderRadius: 18, padding: 16, gap: 4 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T w={700}>{r.by}</T><Rating v={r.stars} /></View>{r.comment ? <T w={400} lh={1.45}>{r.comment}</T> : null}{r.tags.length ? <T w={400} s={14} c={C.sub}>{r.tags.join(', ')}</T> : null}</View>) : <P>{first(f.name)} is new here. Be the first to book and leave a review.</P>}</View></Screen>;
}
