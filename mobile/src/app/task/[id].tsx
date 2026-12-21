import { useState } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, N, away, first, whenText } from '@/theme';
import { api, ask, attempt, fileUrl, goBack, goHome, say, useLoad } from '@/store';
import { directions, useShareTrip } from '@/device';
import { JobMap } from '@/JobMap';
import { Btn, Field, H1, H2, IconBtn, Link, Nut, P, Row, Screen, Stepper, Steps, T, Top, Wait } from '@/ui';
import { Person } from '@/shared';
import type { Job } from '@/types';

/** One screen for a Fixer's side of a job, from the request to getting paid. */
export default function FixerJob() {
  const { id } = useLocalSearchParams<{ id: string }>(), { data: j, setData, error, busy, refresh, reload } = useLoad<Job>(`/jobs/${id}`, ['job']);
  useShareTrip(j?.status === 'on_way');
  if (!j) return <Screen top={<Top back={goHome} />} fill><Wait error={error} retry={refresh} /></Screen>;
  const act = (path: string, body?: unknown) => attempt(async () => { try { const r = await api(`/jobs/${id}/${path}`, 'POST', body ?? {}); if (r.job) setData(r.job); } catch (e) { void reload(); throw e; } });
  const mine = 'fee' in j, v: V = { j, act, refresh, busy };
  if (!mine) return j.status !== 'open' || j.myOffer?.status === 'declined' ? <Gone j={j} /> : j.myOffer?.status === 'pending' ? <Sent {...v} /> : <Request {...v} />;
  if (j.status === 'paid') return <Paid j={j} />;
  return j.status === 'cancelled' ? <Gone j={j} /> : <OnJob {...v} />;
}
type V = { j: Job; act: (p: string, b?: unknown) => Promise<boolean>; refresh: () => Promise<void>; busy: boolean };

function Request({ j, act, refresh, busy }: V) {
  const [bid, setBid] = useState(j.price), d = bid - j.price;
  return <Screen top={<Top t={j.direct ? 'Booking request' : 'Job request'} />} refresh={refresh} busy={busy} foot={<><Btn t="Pass" kind="soft" style={{ flex: 1 }} on={async () => { if (await act('pass')) goBack(); }} /><Btn t={`${d === 0 ? 'Accept for' : 'Offer'} ${N(bid)}`} style={{ flex: 2.2 }} on={() => act('offer', { price: bid })} /></>}>
    <H1 s={27}>{j.description}</H1>{j.photo ? <Image source={{ uri: fileUrl(j.photo) }} style={{ height: 190, borderRadius: 20 }} contentFit="cover" accessibilityLabel="Photo of the job" /> : null}
    <View style={{ gap: 12 }}><Row l="Client" r={j.client.name} /><Row l="Area" r={j.area} /><Row l="Distance" r={away(j.km)} /><Row l="When" r={whenText(j)} /><Row l="Client’s price" r={N(j.price)} /></View>
    <View style={{ gap: 10 }}><H2>Your price</H2><Stepper value={bid} set={setBid} /><P s={15}>{d === 0 ? 'This matches the client’s price.' : d > 0 ? `${N(d)} more than the client offered.` : `${N(-d)} less than the client offered.`}</P></View>
    <P s={14}>You’ll get the full address and the client’s number once the job is agreed.</P><Link t="Report this job" c={C.sub} on={() => router.push({ pathname: '/report', params: { id: j.client.id, name: j.client.name, job: j.id } })} /></Screen>;
}
const Sent = ({ j, act }: V) => <View style={{ flex: 1, backgroundColor: C.plum, alignItems: 'center', justifyContent: 'center', gap: 18, padding: 30 }}><Nut s={84} /><H1 c={C.white}>Offer sent</H1><P s={18} c={C.pale} style={{ textAlign: 'center' }}>{first(j.client.name)} is looking at your price of {N(j.myOffer!.price)}. We’ll tell you when they answer.</P><Btn t="Back to jobs" on={goHome} style={{ alignSelf: 'stretch', marginTop: 8 }} /><Link t="Take back my offer" c={C.pale} on={() => ask({ title: 'Take back your offer?', body: 'You won’t see this job again.', yes: 'Take it back', go: async () => { if (await act('pass')) goHome(); } })} /></View>;
const Gone = ({ j }: { j: Job }) => <Screen top={<Top back={goHome} />} foot={<Btn t="Back to jobs" on={goHome} style={{ flex: 1 }} />}><H1>{j.status === 'cancelled' ? 'This job was cancelled' : j.status === 'expired' ? 'This job ran out of time' : 'The client chose someone else'}</H1><P>{j.description}</P>{j.cancelReason && !j.cancelledByMe ? <P>Reason: {j.cancelReason}</P> : null}</Screen>;

function OnJob({ j, act, refresh, busy }: V) {
  const i = useSafeAreaInsets(), [code, setCode] = useState(''), n = first(j.client.name), to = { lat: j.lat!, lng: j.lng! };
  const [head, sub] = { booked: ['You’re booked', `${whenText(j)}. Tap below when you set off so ${n} can follow you.`], on_way: [`Head to ${n}`, j.description], arrived: ['Start the job', j.description], working: ['You’re on the job', j.description], finished: ['Waiting for payment', j.payMethod === 'cash' ? `${n} is paying in cash. Confirm once you have ${N(j.price)} in your hand.` : `${n} is choosing how to pay.`] }[j.status as 'booked'] ?? ['', ''];
  const foot = { booked: <Btn t="I’m on my way" style={{ flex: 1 }} on={() => act('leave')} />, on_way: <Btn t="I’ve arrived" style={{ flex: 1 }} on={() => act('arrived')} />, arrived: <Btn t="Start job" off={code.length < 4} style={{ flex: 1 }} on={async () => { if (!(await act('start', { code }))) setCode(''); }} />, working: <Btn t="Finish job" style={{ flex: 1 }} on={() => ask({ title: 'Is the work finished?', body: `${n} will be asked to pay ${N(j.price)}.`, yes: 'Yes, it’s done', no: 'Not yet', go: async () => { await act('finish'); } })} />, finished: j.payMethod === 'cash' ? <Btn t={`I have the ${N(j.price)}`} style={{ flex: 1 }} on={() => act('confirm-cash')} /> : <P style={{ flex: 1, textAlign: 'center', paddingVertical: 8 }}>This updates by itself once {n} pays.</P> }[j.status as 'booked'];
  return <Screen edge={false} pad={false} gap={0} refresh={refresh} busy={busy} foot={foot}><View><JobMap h={210 + i.top} to={to} from={j.status === 'on_way' ? j.fixerAt : null} label={`Map to ${n}, ${j.address}`} /><View style={{ position: 'absolute', left: 20, top: i.top + 12 }}><IconBtn n="back" label="Back to jobs" bg={C.white} on={goHome} /></View></View>
    <View style={{ padding: 20, gap: 20 }}><View style={{ gap: 6 }}><H1 s={26}>{head}</H1><P>{sub}</P></View><Person id={j.client.id} name={j.client.name} sub={j.visitOnly ? `Visit only, ${N(j.price)}` : `${N(j.price)}, you keep ${N(j.price - (j.fee ?? 0))}`} as="fixer" />
      {j.status === 'booked' || j.status === 'on_way' ? <View style={{ backgroundColor: C.surf, borderRadius: 18, padding: 16, gap: 12 }}><View><T w={700}>{j.address}</T><T w={400} s={15} c={C.sub}>{j.area}</T></View><Btn t="Get directions" kind="dark" small on={() => directions(to)} /></View> : null}
      {j.status === 'arrived' ? <View style={{ backgroundColor: C.peach, borderRadius: 18, padding: 16 }}><Field label="Ask the client for their start code" value={code} onChangeText={(x) => setCode(x.replace(/\D/g, '').slice(0, 4))} placeholder="0000" keyboardType="number-pad" maxLength={4} style={{ fontSize: 24, letterSpacing: 6 }} /></View> : null}
      <Steps list={['On the way', 'At the door', 'Working', 'Paid']} at={{ booked: -1, on_way: 0, arrived: 1, working: 2, finished: 3 }[j.status as 'booked'] ?? 0} />
      <View>{['booked', 'on_way', 'arrived'].includes(j.status) ? <Link t="I can’t do this job" c={C.sub} on={() => ask({ title: 'Cancel this job?', body: `${n} is counting on you. Only cancel if you really can’t make it.`, yes: 'Cancel job', no: 'Keep it', danger: true, go: async () => { if (await act('cancel')) { say('Job cancelled'); goHome(); } } })} /> : null}<Link t="Report a problem" c={C.sub} on={() => router.push({ pathname: '/report', params: { id: j.client.id, name: j.client.name, job: j.id } })} /></View></View></Screen>;
}
function Paid({ j }: { j: Job }) {
  const i = useSafeAreaInsets(), cash = j.payMethod === 'cash', keep = j.price - (j.fee ?? 0);
  return <View style={{ flex: 1, backgroundColor: C.org, padding: 24, paddingTop: i.top + 56, paddingBottom: i.bottom + 24, justifyContent: 'space-between' }}><View style={{ gap: 14 }}><T w={600} s={20}>You earned</T><T w={800} s={62} lh={1.1} adjustsFontSizeToFit numberOfLines={1}>{N(keep)}</T><P s={18} c={C.ink}>{cash ? `${first(j.client.name)} paid you ${N(j.price)} in cash.${j.fee ? ` Hoofix’s ${N(j.fee)} fee comes off your balance.` : ''}` : `${first(j.client.name)} paid ${N(j.price)}.${j.fee ? ` After Hoofix’s ${N(j.fee)} fee, the` : ' The'} rest is in your balance.`}</P>{j.stars ? <P s={18} c={C.ink}>They gave you {j.stars} {j.stars === 1 ? 'star' : 'stars'}.</P> : null}</View><Btn t="Back to jobs" kind="dark" on={goHome} /></View>;
}
