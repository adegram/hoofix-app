import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { C } from '@/theme';
import { set } from '@/store';
import { H1, Icon, P, Screen, T, Top } from '@/ui';
import { ROOMS } from '@/rooms';
const Side = ({ room, title, sub, dark, on }: { room: string; title: string; sub: string; dark?: boolean; on: () => void }) => <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${sub}`} onPress={on} style={({ pressed }) => ({ borderRadius: 24, overflow: 'hidden', backgroundColor: dark ? C.plum : C.peach, opacity: pressed ? 0.85 : 1 })}><Image source={ROOMS[room]} style={{ height: 205 }} contentFit="cover" contentPosition={{ top: '62%', left: '50%' }} /><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 18, paddingTop: 16 }}><View style={{ flex: 1, gap: 3 }}><T w={700} s={21}>{''}<T w={700} s={21} c={dark ? C.white : C.ink}>{title}</T></T><T w={400} s={15} c={dark ? C.pale : C.sub}>{sub}</T></View><Icon n="next" c={dark ? C.white : C.ink} /></View></Pressable>;
export default function Role() {
  const go = (joinAs: 'client' | 'fixer') => { set({ joinAs }); router.push('/phone'); };
  return <Screen top={<Top />}><H1>How will you use Hoofix?</H1><P>You can switch between the two at any time.</P><Side room="plumber" title="I need a fixer" sub="Join as a Client and book skilled people" on={() => go('client')} /><Side room="carpenter" title="I am a Fixer" sub="Join as a Fixer and get paid" dark on={() => go('fixer')} /></Screen>;
}
