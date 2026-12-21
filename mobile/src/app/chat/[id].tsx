import { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, clock, dateText } from '@/theme';
import { api, attempt, refreshMe, useLive, useLoad } from '@/store';
import { call } from '@/device';
import { IconBtn, P, T, Top, Wait, quiet } from '@/ui';
import type { Msg } from '@/types';
export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>(), i = useSafeAreaInsets(), { data, setData, error, refresh, reload } = useLoad<{ role: string; other: { id: string; name: string }; messages: Msg[] }>(`/threads/${id}`), [text, setText] = useState(''), busy = useRef(false);
  useLive('message', (d) => { if (d.thread === id) void reload(); });
  const n = data?.messages.length; useEffect(() => { if (n) void refreshMe().catch(() => {}); }, [n]);
  const send = async () => { const t = text.trim(); if (!t || busy.current) return; busy.current = true; setText(''); const ok = await attempt(async () => { const m = await api<Msg>(`/threads/${id}/messages`, 'POST', { text: t }); setData((o) => o && { ...o, messages: [...o.messages, m] }); }); if (!ok) setText(t); busy.current = false; };
  const list = data ? [...data.messages].reverse() : [];
  return <View style={{ flex: 1, backgroundColor: C.white }}><StatusBar style="dark" /><KeyboardAvoidingView style={{ flex: 1, paddingTop: i.top }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><Top t={data?.other.name} right={data ? <View style={{ flexDirection: 'row', gap: 8 }}><IconBtn n="flag" label="Report or block" on={() => router.push({ pathname: '/report', params: { id: data.other.id, name: data.other.name } })} /><IconBtn n="phone" label="Call" on={() => call(data.other.id, data.other.name)} /></View> : null} />
    {!data ? <Wait error={error} retry={refresh} /> : !list.length ? <View style={{ flex: 1, justifyContent: 'center', padding: 40 }}><P style={{ textAlign: 'center' }}>Say hello, and ask anything before you book.</P></View> : <FlatList inverted data={list} keyExtractor={(m) => m.id} contentContainerStyle={{ padding: 20, gap: 8 }} keyboardShouldPersistTaps="handled" renderItem={({ item: m, index }) => { const prev = list[index + 1], day = !prev || dateText(prev.at) !== dateText(m.at); return <View style={{ gap: 8 }}>{day ? <T s={13} c={C.sub} style={{ textAlign: 'center', marginVertical: 6 }}>{dateText(m.at)}</T> : null}<View style={{ maxWidth: '80%', alignSelf: m.me ? 'flex-end' : 'flex-start', backgroundColor: m.me ? C.peach : C.surf, borderRadius: 18, paddingVertical: 10, paddingHorizontal: 15 }}><T w={400} lh={1.4} selectable>{m.text}</T><T w={400} s={12} c={C.sub} style={{ alignSelf: 'flex-end' }}>{clock(m.at)}</T></View></View>; }} />}
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end', padding: 12, paddingHorizontal: 20, paddingBottom: Math.max(14, i.bottom), borderTopWidth: 1, borderTopColor: C.line }}><TextInput accessibilityLabel="Message" value={text} onChangeText={setText} placeholder="Write a message" placeholderTextColor={C.sub} multiline {...(Platform.OS === 'web' ? { numberOfLines: 1 } : {})} maxLength={2000} onKeyPress={(e: any) => { if (Platform.OS === 'web' && e.nativeEvent.key === 'Enter' && !e.nativeEvent.shiftKey) { e.preventDefault(); void send(); } }} style={{ flex: 1, minWidth: 0, minHeight: 54, maxHeight: 130, borderRadius: 16, backgroundColor: C.surf, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 14, fontFamily: F[500], fontSize: 17, color: C.ink, ...quiet }} /><IconBtn n="send" label="Send" size={54} bg={C.org} on={send} /></View></KeyboardAvoidingView></View>;
}
