import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, N, away, first, mins, tradeOf, whenText } from '@/theme';
import { api, ask, attempt, fileUrl, goHome, say, useLive, useLoad, useStore } from '@/store';
import { openPage } from '@/device';
import { JobMap } from '@/JobMap';
import { Avatar, Btn, Card, Chips, Empty, Field, H1, H2, IconBtn, Link, P, Rating, Row, Screen, Star, Steps, T, Top, Wait } from '@/ui';
import { Person } from '@/shared';
import type { Job, PayMethod, Point } from '@/types';

/** One screen for a client's job, from waiting for offers to leaving a rating. */
export default function ClientJob() {
  const { id } = useLocalSearchParams<{ id: string }>(), { data: j, setData, error, busy, refresh, reload } = useLoad<Job>(`/jobs/${id}`, ['job']), [spot, setSpot] = useState<Point | null>(null);
  useLive('fixer_at', (d) => { if (d.id === id) setSpot({ lat: d.lat, lng: d.lng }); });
  if (!j) return <Screen top={<Top back={goHome} />} fill><Wait error={error} retry={refresh} /></Screen>;
  const act = (path: string, body?: unknown, done?: string) => attempt(async () => { try { const r = await api(`/jobs/${id}/${path}`, 'POST', body ?? {}); if (r.job) setData(r.job); if (done) say(done); } catch (e) { void reload(); throw e; } });
  const cancel = () => ask({ title: 'Cancel this job?', body: j.fixer ? `We’ll let ${first(j.fixer.name)} know.` : 'Fixers will stop seeing it.', yes: 'Cancel job', no: 'Keep it', danger: true, go: async () => { await act('cancel', {}, 'Job cancelled'); } });
  const v: V = { j, act, cancel, refresh, busy, reload, at: spot ?? j.fixerAt ?? null };
  switch (j.status) {
    case 'open': return <Offers {...v} />;
    case 'booked': case 'on_way': case 'arrived': case 'working': return <Track {...v} />;
    case 'finished': return <Pay {...v} />;
    case 'paid': return j.review ? <Done {...v} /> : <Rate {...v} />;
    default: return <Done {...v} />;
  }
}
type V = { j: Job; act: (p: string, b?: unknown, done?: string) => Promise<boolean>; cancel: () => void; refresh: () => Promise<void>; reload: () => Promise<void>; busy: boolean; at: Point | null };

function Offers({ j, act, cancel, refresh, busy, reload }: V) {
  const list = j.offers ?? [], d = j.direct, name = d ? first(d.name) : '';
  const answer = (id: string, yes: boolean) => attempt(async () => { try { await api(`/offers/${id}/${yes ? 'accept' : 'decline'}`, 'POST', {}); } finally { await reload(); } });
  const head = list.length ? `${list.length} ${list.length === 1 ? 'Fixer wants' : 'Fixers want'} this job` : d ? (d.declined ? `${name} can’t take this job` : `Waiting for ${name}`) : 'Asking Fixers near you';
  return <Screen top={<><Top t={`${tradeOf(j.trade).name} job`} back={goHome} right={<Link t="Cancel" c={C.sub} on={cancel} />} /><View style={{ backgroundColor: C.plum, padding: 20, paddingVertical: 18, gap: 5 }}><T w={700} s={23} lh={1.2} c={C.white} accessibilityLiveRegion="polite">{head}</T><T w={400} c={C.pale}>{j.description}</T><T w={600} c={C.pale}>You offered {N(j.price)}, {whenText(j).toLowerCase()}</T></View></>} refresh={refresh} busy={busy} gap={12}><View style={{ height: 2 }} />
    {list.map((o) => { const diff = o.price - j.price, m = mins(o.km); return <Card key={o.id}><Pressable accessibilityRole="button" accessibilityLabel={`See ${o.fixer.name}’s profile`} onPress={() => router.push(`/fixer/${o.fixer.id}`)} style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}><Avatar name={o.fixer.name} photo={o.fixer.photo} s={58} /><View style={{ flex: 1, gap: 3 }}><T w={700} s={17}>{o.fixer.name}</T><View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}><Rating v={o.fixer.rating} />{m ? <T w={400} s={15} c={C.sub}>{m} min away</T> : null}</View></View><View style={{ alignItems: 'flex-end' }}><T w={700} s={22} lh={1.2}>{N(o.price)}</T><T w={600} s={14} c={diff > 0 ? C.sub : C.green}>{diff === 0 ? 'your price' : diff > 0 ? `${N(diff)} more` : `${N(-diff)} less`}</T></View></Pressable><View style={{ flexDirection: 'row', gap: 10 }}><Btn t="Decline" kind="soft" small style={{ flex: 1 }} on={() => answer(o.id, false)} /><Btn t="Accept" small style={{ flex: 1.6 }} on={() => answer(o.id, true)} /></View></Card>; })}
    {list.length ? null : d?.declined ? <Empty t="Ask other Fixers?" sub={`We can send this job to every ${tradeOf(j.trade).name.toLowerCase()} near you.`}><Btn t="Ask everyone nearby" on={() => act('open', {}, 'Sent to Fixers near you')} /></Empty> : <Empty t={d ? `${name} has your job` : 'Your job is with Fixers nearby'} sub={d ? `They can accept ${N(j.price)} or send back their own price.` : 'Offers show up here. You can leave this screen and we’ll keep looking.'} />}</Screen>;
}

function Track({ j, act, cancel, refresh, busy, at }: V) {
  const i = useSafeAreaInsets(), f = j.fixer!, n = first(f.name), km = at && j.lat != null ? Math.hypot((at.lat - j.lat) * 111, (at.lng - j.lng!) * 110) : null, m = mins(km);
  const [head, sub] = { booked: [`${n} is booked`, `For ${whenText(j).toLowerCase()}. We’ll tell you when they set off.`], on_way: [`${n} is on the way`, m ? `About ${m} minutes away` : 'They’ll be with you soon'], arrived: [`${n} is at your door`, 'Check the face and name match before you open.'], working: [`${n} is working`, 'You can call or message any time.'] }[j.status as 'booked'] ?? ['', ''];
  const visit = () => ask({ title: 'Not going ahead?', body: `You’ll pay ${n}’s visit fee of ${N(Math.min(f.visitFee, j.price))} for coming, and nothing else.`, yes: `Pay ${N(Math.min(f.visitFee, j.price))} and end`, go: async () => { await act('visit-only'); } });
  return <Screen edge={false} pad={false} gap={0} refresh={refresh} busy={busy}><StatusBar style="dark" />
    <View><JobMap h={280 + i.top} to={{ lat: j.lat!, lng: j.lng! }} from={j.status === 'on_way' ? at : null} label={`Map. ${head}. ${sub}`} /><View style={{ position: 'absolute', left: 20, top: i.top + 12 }}><IconBtn n="home" label="Back to home" bg={C.white} on={goHome} /></View></View>
    <View style={{ padding: 20, gap: 20 }}><View style={{ gap: 4 }} accessibilityLiveRegion="polite"><H1 s={26}>{head}</H1><P>{sub}</P></View>
      <Person id={f.id} name={f.name} photo={f.photo} sub={`${tradeOf(f.trade).name}, ${N(j.price)}`} as="client" />
      {j.code ? <View accessible style={{ backgroundColor: C.peach, borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 }}><T w={400} s={15} lh={1.4} style={{ flex: 1 }}>Give {n} this code at your door. The job only starts once they enter it.</T><T w={800} s={30} style={{ letterSpacing: 2 }}>{j.code}</T></View> : null}
      <Steps list={['On the way', 'At your door', 'Working', 'Finished and paid']} at={{ booked: -1, on_way: 0, arrived: 1, working: 2 }[j.status as 'booked'] ?? 0} />
      <View>{j.status === 'arrived' ? <Link t="I’m not going ahead with this job" c={C.sub} on={visit} /> : null}{j.status !== 'working' ? <Link t="Cancel job" c={C.sub} on={cancel} /> : null}<Link t="Report a problem" c={C.sub} on={() => router.push({ pathname: '/report', params: { id: f.id, name: f.name, job: j.id } })} /></View></View></Screen>;
}

function Pay({ j, act, refresh, busy, reload }: V) {
  const methods = useStore((s) => s.config?.payMethods) ?? ['cash'], f = j.fixer!, n = first(f.name), [how, setHow] = useState<PayMethod>(j.payMethod ?? methods[0]), cashSent = j.payMethod === 'cash', opened = useRef(false);
  const names = { transfer: 'Bank transfer', card: 'Card', cash: 'Cash' };
  const pay = () => attempt(async () => { const { url } = await api<{ url?: string }>(`/jobs/${j.id}/pay`, 'POST', { method: how }); if (url) { opened.current = true; await openPage(url); await api(`/jobs/${j.id}/check-payment`, 'POST', {}).catch(() => {}); } await reload(); });
  // The bank's message can take a few seconds to arrive after the payment page closes.
  useEffect(() => { const t = setInterval(() => { if (opened.current || cashSent) void reload(); }, 5000); return () => clearInterval(t); }, [reload, cashSent]);
  return <Screen top={<Top t={j.visitOnly ? 'Visit finished' : 'Job finished'} back={goHome} />} refresh={refresh} busy={busy} foot={cashSent && how === 'cash' ? <P style={{ flex: 1, textAlign: 'center', paddingVertical: 8 }}>Hand {n} {N(j.price)}. This closes once they confirm.</P> : <Btn t={how === 'cash' ? `I’m paying ${N(j.price)} in cash` : `Pay ${N(j.price)}`} on={pay} style={{ flex: 1 }} />}>
    <H1>Pay {n}</H1><View style={{ backgroundColor: C.surf, borderRadius: 20, padding: 18, gap: 12 }}><Row l={j.visitOnly ? 'Visit fee' : 'Agreed price'} r={N(j.price)} /><View style={{ borderTopWidth: 1, borderTopColor: C.line, paddingTop: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><T w={700} s={17}>Total</T><T w={800} s={32} lh={1.2}>{N(j.price)}</T></View></View>
    <View style={{ gap: 10 }} accessibilityRole="radiogroup"><H2>How do you want to pay?</H2>{methods.map((m) => <Pressable key={m} accessibilityRole="radio" accessibilityState={{ checked: how === m }} accessibilityLabel={names[m]} onPress={() => setHow(m)} style={{ minHeight: 62, borderRadius: 16, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: how === m ? C.peach : C.surf }}><View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.white, borderWidth: how === m ? 7 : 2, borderColor: how === m ? C.ink : '#8D8391' }} /><T w={600} s={17}>{names[m]}</T></Pressable>)}</View>
    <Link t="Report a problem" c={C.sub} on={() => router.push({ pathname: '/report', params: { id: f.id, name: f.name, job: j.id } })} /></Screen>;
}

function Rate({ j, act }: V) {
  const f = j.fixer!, [stars, setStars] = useState(0), [tags, setTags] = useState<string[]>([]), [comment, setComment] = useState('');
  return <Screen top={<Top back={goHome} right={<Link t="Not now" c={C.sub} on={goHome} />} />} foot={<Btn t={stars ? 'Send rating' : 'Tap a star to rate'} off={!stars} style={{ flex: 1 }} on={async () => { if (await act('rate', { stars, tags, comment }, 'Thanks. Your rating helps other clients.')) goHome(); }} />}>
    <View style={{ alignItems: 'center', gap: 18, paddingTop: 10 }}><Avatar name={f.name} photo={f.photo} s={110} /><H1 style={{ textAlign: 'center' }}>How was {first(f.name)}?</H1><View style={{ flexDirection: 'row' }}>{[1, 2, 3, 4, 5].map((n) => <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${n} ${n === 1 ? 'star' : 'stars'}`} accessibilityState={{ selected: n === stars }} onPress={() => setStars(n)} style={{ padding: 5 }}><Star s={46} c={n <= stars ? C.org : '#DDD3DC'} /></Pressable>)}</View><P>What stood out?</P></View>
    <View style={{ alignItems: 'center' }}><Chips center list={['On time', 'Neat work', 'Fair price', 'Friendly'].map((t) => [t, t])} value={tags} pick={(t) => setTags(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t])} /></View><Field label="Anything to add? (optional)" value={comment} onChangeText={setComment} multiline maxLength={500} /></Screen>;
}

function Done({ j }: V) {
  const f = j.fixer, title = { paid: 'All done', cancelled: 'This job was cancelled', expired: 'This job ran out of time' }[j.status as 'paid'];
  return <Screen top={<Top t={`${tradeOf(j.trade).name} job`} back={goHome} />} foot={<Btn t={f && j.status === 'paid' ? `Book ${first(f.name)} again` : 'Post it again'} style={{ flex: 1 }} on={() => router.push({ pathname: '/post', params: f && j.status === 'paid' ? { trade: j.trade, fixerId: f.id, fixerName: f.name } : { trade: j.trade } })} />}><H1>{title}</H1>{j.status === 'expired' ? <P>No one took it before the time was up. A higher price or a later day can help.</P> : null}{j.photo ? <Image source={{ uri: fileUrl(j.photo) }} style={{ height: 170, borderRadius: 20 }} contentFit="cover" accessibilityLabel="Photo of the job" /> : null}<P>{j.description}</P>
    {f ? <Person id={f.id} name={f.name} photo={f.photo} sub={tradeOf(f.trade).name} as="client" canCall={j.status === 'paid'} /> : null}<View style={{ gap: 12 }}><Row l={j.visitOnly ? 'Visit fee' : 'Price'} r={N(j.price)} />{j.status === 'paid' ? <Row l="Paid with" r={{ transfer: 'Bank transfer', card: 'Card', cash: 'Cash' }[j.payMethod ?? 'cash']} /> : null}{j.review ? <Row l="Your rating" r={<Rating v={j.review.stars} />} /> : null}</View>{f ? <Link t="Report a problem" c={C.sub} on={() => router.push({ pathname: '/report', params: { id: f.id, name: f.name, job: j.id } })} /> : null}</Screen>;
}
