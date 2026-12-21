import { View } from 'react-native';
import { C } from '@/theme';
import { API, ApiError, api, ask, say, signOut, useLoad, attempt } from '@/store';
import { openPage } from '@/device';
import { Btn, H1, H2, ListBtn, P, Screen, T, Top, st } from '@/ui';
export default function Privacy() {
  const { data, reload } = useLoad<{ id: string; name: string }[]>('/blocks');
  const remove = async (forfeit = false) => { try { await api('/me', 'DELETE', { forfeit }); await signOut(false); say('Your account is deleted.'); } catch (e) { if (e instanceof ApiError && e.code === 'balance') ask({ title: 'Leave your balance behind?', body: 'You still have money in Hoofix. If you delete now, you give it up.', yes: 'Delete anyway', no: 'Keep my account', danger: true, go: () => remove(true) }); else say((e as Error).message); } };
  return <Screen top={<Top t="Privacy and your data" />}><View><ListBtn n="shield" t="Privacy policy" on={() => openPage(API + '/privacy')} /><ListBtn n="id" t="Terms" on={() => openPage(API + '/terms')} /></View><View style={{ gap: 6 }}><H2>People you blocked</H2>{data?.length ? data.map((b) => <View key={b.id} style={[st.between, st.line]}><T style={{ flex: 1 }}>{b.name}</T><Btn t="Unblock" kind="soft" small on={() => attempt(async () => { await api('/blocks/' + b.id, 'DELETE'); await reload(); })} /></View>) : <P>No one.</P>}</View><View style={{ gap: 10 }}><H2>Delete your account</H2><P>This removes your name, number, photos, ID and messages. It can’t be undone. We keep payment records without your details, because the law asks us to.</P><ListBtn n="trash" t="Delete my account" danger on={() => ask({ title: 'Delete your account?', body: 'Everything about you goes for good.', yes: 'Delete for good', no: 'Keep my account', danger: true, go: () => remove() })} /></View></Screen>;
}
