import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { AREAS, C, N, TRADES, WHEN, first, tradeOf } from '@/theme';
import { api, attempt, fileUrl, say, useMe } from '@/store';
import { addPhoto, askForNotifications, nearestArea, whereAmI } from '@/device';
import { AreaSheet, Btn, Chips, Field, H2, Icon, Link, P, PickBox, Screen, Sheet, Stepper, T, Top } from '@/ui';
import type { Job, Point } from '@/types';
export default function Post() {
  const me = useMe(), p = useLocalSearchParams<{ trade?: string; fixerId?: string; fixerName?: string }>(), direct = !!p.fixerId;
  const [trade, setTrade] = useState(p.trade ?? 'electric'), t = tradeOf(trade), [price, setPrice] = useState(t.base), [desc, setDesc] = useState(''), [photo, setPhoto] = useState<string | null>(null), [when, setWhen] = useState('now'), [area, setArea] = useState(me.area), [address, setAddress] = useState('');
  const [at, setAt] = useState<Point | null>(null), [sheet, setSheet] = useState(false), [pics, setPics] = useState(false), [up, setUp] = useState(false);
  const near = async () => { const l = await whereAmI(); if (!l) { say('We couldn’t get your location. Pick your area instead.'); return; } setAt(l); setArea(nearestArea(l).name); say('Got it. Add your street and house number too.'); };
  const pic = async (from: 'camera' | 'library') => { setPics(false); setUp(true); await attempt(async () => { const id = await addPhoto('job', from); if (id) setPhoto(id); }); setUp(false); };
  const send = () => attempt(async () => {
    const known = AREAS.find((a) => a.name === area), spot = at ?? (area === me.area && me.lat != null ? { lat: me.lat, lng: me.lng! } : known);
    const j = await api<Job>('/jobs', 'POST', { trade, description: desc, price, when, area, address, lat: spot?.lat, lng: spot?.lng, photoId: photo ?? undefined, fixerId: p.fixerId });
    router.replace(`/job/${j.id}`); void askForNotifications();
  });
  const missing = desc.trim().length < 5 ? 'Say what the job is' : address.trim().length < 4 ? 'Add the address' : '';
  return <Screen gap={24} top={<Top t={direct ? `Book ${p.fixerName}` : 'Post a job'} />} foot={<Btn t={missing || (direct ? `Send to ${first(p.fixerName ?? '')}` : 'Get offers')} off={!!missing || up} on={send} style={{ flex: 1 }} />}>
    {direct ? null : <View style={{ gap: 10 }}><H2>Who do you need?</H2><Chips scroll list={TRADES.map((x) => [x.key, x.name])} value={trade} pick={(k) => { setTrade(k); setPrice(tradeOf(k).base); }} /></View>}
    <Field big label="What’s the job?" multiline value={desc} onChangeText={setDesc} placeholder={t.hint} maxLength={600} />
    {photo ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Image source={{ uri: fileUrl(photo) }} style={{ width: 84, height: 84, borderRadius: 16 }} contentFit="cover" accessibilityLabel="Your photo of the job" /><Btn t="Remove photo" kind="soft" small on={() => setPhoto(null)} /></View> : <Pressable accessibilityRole="button" disabled={up} onPress={() => setPics(true)} style={({ pressed }) => ({ minHeight: 54, borderRadius: 16, backgroundColor: C.surf, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', opacity: up || pressed ? 0.6 : 1 })}><Icon n="camera" /><T w={600}>{up ? 'Adding your photo' : 'Add a photo'}</T></Pressable>}
    <View style={{ gap: 14 }}><H2>Where?</H2><PickBox label="Area" value={area} hint="Pick an area" on={() => setSheet(true)} /><Field label="Street and house number" value={address} onChangeText={setAddress} placeholder="12 Herbert Macaulay Way" maxLength={200} autoComplete="street-address" /><P s={14}>Only the Fixer you choose sees this.</P><Link t="Use where I am now" on={near} /></View>
    <View style={{ gap: 10 }}><H2>When?</H2><Chips list={Object.entries(WHEN)} value={when} pick={setWhen} /></View>
    <View style={{ gap: 10 }}><H2>Your price</H2><Stepper value={price} set={setPrice} /><P s={15}>{t.plural} usually charge from {N(Math.min(...t.services.map((s) => s.price)))}.</P></View>
    <AreaSheet open={sheet} close={() => setSheet(false)} pick={(a) => { setArea(a.name); setAt(null); }} />
    <Sheet open={pics} close={() => setPics(false)} title="Add a photo"><Btn t="Take a photo" on={() => pic('camera')} /><Btn t="Choose from my photos" kind="soft" on={() => pic('library')} /></Sheet></Screen>;
}
