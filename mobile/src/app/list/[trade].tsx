import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { C, tradeOf } from '@/theme';
import { useLoad } from '@/store';
import { Btn, Chips, H2, P, Screen, Top, Wait } from '@/ui';
import { FixerRow } from '@/shared';
import type { FixerCard } from '@/types';
export default function List() {
  const { trade } = useLocalSearchParams<{ trade: string }>(), t = tradeOf(trade), [sort, setSort] = useState('near'), { data, error, busy, refresh } = useLoad<FixerCard[]>(`/fixers?trade=${t.key}&sort=${sort}`);
  return <Screen top={<Top t={`${t.plural} near you`} />} refresh={refresh} busy={busy}><Chips scroll list={[['near', 'Nearest'], ['top', 'Top rated'], ['low', 'Lowest visit fee']]} value={sort} pick={setSort} />
    {!data ? <Wait error={error} retry={refresh} /> : data.length ? <View>{data.map((f) => <FixerRow key={f.id} f={f} />)}</View> : <P>No {t.plural} near you yet. Post the job and we’ll tell them as they join.</P>}
    <View style={{ backgroundColor: C.peach, borderRadius: 20, padding: 18, gap: 12 }}><H2>Not sure who to pick?</H2><P c="#5A4650">Describe the job once and let Fixers send you prices.</P><Btn t="Post a job" on={() => router.push({ pathname: '/post', params: { trade: t.key } })} /></View></Screen>;
}
