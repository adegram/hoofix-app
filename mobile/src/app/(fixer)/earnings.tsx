import { View } from 'react-native';
import { router } from 'expo-router';
import { C, DAY, N, dateText } from '@/theme';
import { useLoad } from '@/store';
import { Btn, Empty, H1, H2, P, Screen, T, Wait, st } from '@/ui';
import type { Earnings } from '@/types';
export default function EarningsTab() {
  const { data: e, error, busy, refresh } = useLoad<Earnings>('/fixer/earnings', ['job']);
  if (!e) return <Screen fill><H1>Earnings</H1><Wait error={error} retry={refresh} /></Screen>;
  const max = Math.max(1, ...e.days.map((d) => d.amount)), short = (n: number) => (n ? (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(n)) : '');
  return <Screen refresh={refresh} busy={busy}><H1>Earnings</H1><View style={{ backgroundColor: C.plum, borderRadius: 24, padding: 20, gap: 16 }}><View><T w={400} s={15} c={C.pale}>{e.balance < 0 ? 'You owe Hoofix' : 'Your balance'}</T><T w={800} s={40} lh={1.15} c={C.white}>{N(Math.abs(e.balance))}</T>{e.balance < 0 ? <T w={400} s={15} c={C.pale}>Fees from cash jobs. They come off your next card or transfer job.</T> : null}</View><Btn t="Withdraw to bank" off={e.balance < 1000} on={() => router.push({ pathname: '/withdraw', params: { balance: String(e.balance) } })} /></View>
    <View style={st.between}><H2>Last 7 days</H2><T w={700} s={17}>{N(e.days.reduce((a, d) => a + d.amount, 0))}</T></View><View style={{ flexDirection: 'row', gap: 8, height: 150, alignItems: 'flex-end' }}>{e.days.map((d, i) => <View key={d.day} accessible accessibilityLabel={`${dateText(d.day)}, ${N(d.amount)}`} style={{ flex: 1, alignItems: 'center', gap: 6 }}><T s={12} c={C.sub}>{short(d.amount)}</T><View style={{ width: '100%', borderRadius: 8, height: Math.max(4, (d.amount / max) * 96), backgroundColor: i === 6 ? C.org : C.lilac }} /><T s={13} c={C.sub}>{DAY[new Date(d.day + 'T12:00:00Z').getUTCDay()]}</T></View>)}</View>
    {e.withdrawals.length ? <View><H2>Withdrawals</H2>{e.withdrawals.slice(0, 5).map((w) => <View key={w.id} style={[st.between, st.line]}><View style={{ flex: 1 }}><T>{w.bank}, ending {w.last4}</T><T w={400} s={14} c={C.sub}>{{ pending: 'On its way', paid: 'Sent', rejected: 'Returned to your balance' }[w.status]}, {dateText(w.at)}</T></View><T w={700}>{N(w.amount)}</T></View>)}</View> : null}
    <View><H2>Finished jobs</H2>{e.history.length ? e.history.map((j) => <View key={j.id} style={[st.between, st.line]}><View style={{ flex: 1 }}><T numberOfLines={1}>{j.description}</T><T w={400} s={14} c={C.sub}>{dateText(j.at)}, {j.method === 'cash' ? 'cash' : 'paid online'}{j.fee ? `, ${N(j.fee)} fee` : ''}</T></View><T w={700}>{N(j.price)}</T></View>) : <Empty t="No jobs yet" sub="Finish your first job and it’ll show here." />}</View>{e.feePercent ? <P s={14}>Hoofix keeps {e.feePercent}% of each finished job.</P> : null}</Screen>;
}
