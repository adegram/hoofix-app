import { useDeferredValue, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { C, F, TRADES, first } from '@/theme';
import { useLoad, useMe } from '@/store';
import { quiet, H1, H2, Icon, Logo, P, Screen, T, Wait } from '@/ui';
import { FixerRow, LIVE, LiveCard, clientLine } from '@/shared';
import { ROOMS } from '@/rooms';
import type { FixerCard, Job } from '@/types';
export default function Home() {
  const me = useMe(), [q, setQ] = useState(''), term = useDeferredValue(q.trim()), jobs = useLoad<Job[]>('/jobs', ['job']), fx = useLoad<FixerCard[]>(`/fixers?q=${encodeURIComponent(term)}`);
  const live = jobs.data?.filter((j) => LIVE.includes(j.status)) ?? [], list = fx.data && (term ? fx.data : fx.data.slice(0, 8));
  return <Screen refresh={() => Promise.all([jobs.refresh(), fx.refresh()])} busy={fx.busy}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Pressable accessibilityRole="button" accessibilityLabel={`Your area, ${me.area}. Change`} onPress={() => router.push('/name')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}><Icon n="pin" s={20} c={C.org} w={2.2} /><T w={600}>{me.area}</T></Pressable><Logo s={24} /></View>
    <H1>What needs fixing, {first(me.name)}?</H1>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, height: 56, borderRadius: 16, backgroundColor: C.surf, paddingHorizontal: 16 }}><Icon n="search" c={C.sub} /><TextInput accessibilityLabel="Search for a skill or a name" value={q} onChangeText={setQ} placeholder="Search a skill or a name" placeholderTextColor={C.sub} returnKeyType="search" autoCorrect={false} style={{ flex: 1, minWidth: 0, fontFamily: F[500], fontSize: 17, color: C.ink, height: 54, ...quiet }} />{q ? <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={12} onPress={() => setQ('')}><Icon n="close" s={20} c={C.sub} /></Pressable> : null}</View>
    {q ? null : <>{live.slice(0, 2).map((j) => <LiveCard key={j.id} title={clientLine(j)} sub={j.description} on={() => router.push(`/job/${j.id}`)} />)}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, marginHorizontal: -4 }}>{TRADES.map((t) => <Pressable key={t.key} accessibilityRole="button" accessibilityLabel={t.plural} onPress={() => router.push(`/list/${t.key}`)} style={({ pressed }) => ({ width: '25%', paddingHorizontal: 4, alignItems: 'center', gap: 7, opacity: pressed ? 0.6 : 1 })}><View style={{ width: '100%', height: 66, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: t.tint }}><Icon d={t.icon} s={28} w={1.9} /></View><T w={600} s={13}>{t.short}</T></Pressable>)}</View>
      <Pressable accessibilityRole="button" onPress={() => router.push('/post')} style={({ pressed }) => ({ flexDirection: 'row', borderRadius: 22, overflow: 'hidden', backgroundColor: C.plum, minHeight: 128, opacity: pressed ? 0.85 : 1 })}><View style={{ flex: 1, padding: 18, paddingRight: 8, justifyContent: 'center', gap: 6 }}><T w={700} s={21} lh={1.15} c={C.white}>Post a job, name your price</T><T w={400} s={15} c={C.pale}>Fixers accept it or send you their own.</T></View><Image source={ROOMS.electric} style={{ width: 128 }} contentFit="cover" contentPosition="bottom" /></Pressable></>}
    <View><H2>{term ? 'Results' : 'Fixers near you'}</H2>{!list ? <Wait error={fx.error} retry={fx.refresh} /> : list.length ? list.map((f) => <FixerRow key={f.id} f={f} />) : <P style={{ paddingVertical: 16 }}>{term ? 'No Fixer matches that yet. Try another skill, or post a job and let them come to you.' : 'No Fixers in your area yet. Post a job and we’ll tell them as they join.'}</P>}</View></Screen>;
}
