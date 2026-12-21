import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text as RNText, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import Svg, { Path } from 'react-native-svg';
import { AREAS, C, F, N } from './theme';
import { fileUrl, goBack, set, useStore } from './store';

export const ICONS = { back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', phone: 'M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z', chat: 'M4 5h16v11H10l-5 4v-4H4z', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16.5 16.5 21 21', pin: 'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z', shield: 'M12 3l8 3v6c0 5-3.5 7.8-8 9-4.5-1.2-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5', home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', jobs: 'M3 8h18v12H3zM8 8V5h8v3M3 13h18', wallet: 'M3 6h15v3M3 6v13h18V9H3M16 14h2', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4.5 3.5-7 8-7s8 2.5 8 7', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', camera: 'M3 8h4l2-3h6l2 3h4v11H3zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', send: 'M4 12 20 4l-5 16-3-7z', close: 'M6 6l12 12M18 6 6 18', check: 'M5 12.5l4.5 4.5L19 7', swap: 'M4 8h14l-4-4M20 16H6l4 4', id: 'M3 5h18v14H3zM8.5 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.5 16c.5-2 5.5-2 6 0M14.5 9.5h3.5M14.5 13h3.5', flag: 'M5 21V4M5 4h12l-2.5 4L17 12H5', photo: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5M15.5 9.5h.01', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', route: 'M12 3l8 17-8-4-8 4z' } as const;
export type IconName = keyof typeof ICONS;
export const Icon = ({ n, d, s = 22, c = C.ink, w = 2 }: { n?: IconName; d?: string; s?: number; c?: string; w?: number }) => <Svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round"><Path d={d ?? ICONS[n!]} /></Svg>;
export const Star = ({ s = 15, c = C.org }) => <Svg width={s} height={s} viewBox="0 0 24 24" fill={c}><Path d="M12 2.5l2.9 6.2 6.8.8-5 4.7 1.3 6.7-6-3.3-6 3.3 1.3-6.7-5-4.7 6.8-.8z" /></Svg>;
export const Nut = ({ s = 24, c = C.org }) => <Svg width={s} height={s} viewBox="0 0 24 24"><Path fillRule="evenodd" fill={c} d="M7.2 1.8h9.6L22.5 12l-5.7 10.2H7.2L1.5 12zM12 6.8a5.2 5.2 0 1 0 0 10.4 5.2 5.2 0 0 0 0-10.4z" /></Svg>;

/** Browsers draw their own ring around fields; ours change colour or sit in a filled box instead. */
export const quiet: any = Platform.OS === 'web' ? { outlineStyle: 'none' } : null;
type W = keyof typeof F;
export const T = ({ w = 500, s = 16, c = C.ink, lh, style, ...p }: TextProps & { w?: W; s?: number; c?: string; lh?: number }) => <RNText maxFontSizeMultiplier={1.4} {...p} style={[{ fontFamily: F[w], fontSize: s, color: c, lineHeight: Math.round(s * (lh ?? 1.35)), letterSpacing: s >= 24 ? -s * 0.025 : 0 }, style]} />;
export const H1 = ({ s = 30, ...p }: Parameters<typeof T>[0]) => <T accessibilityRole="header" w={800} s={s} lh={1.14} {...p} />;
export const H2 = (p: Parameters<typeof T>[0]) => <T accessibilityRole="header" w={700} s={19} lh={1.25} {...p} />;
export const P = (p: Parameters<typeof T>[0]) => <T w={400} s={16} lh={1.45} c={C.sub} {...p} />;
export const Logo = ({ s = 34, c = C.ink }) => <View accessible accessibilityLabel="Hoofix" style={{ flexDirection: 'row', alignItems: 'center' }}><T w={800} s={s} c={c} lh={1.2} style={{ letterSpacing: -s * 0.04 }}>h</T><View style={{ flexDirection: 'row', marginHorizontal: s * 0.05, marginTop: s * 0.13 }}><Nut s={s * 0.62} /><Nut s={s * 0.62} /></View><T w={800} s={s} c={c} lh={1.2} style={{ letterSpacing: -s * 0.04 }}>fix</T></View>;

export function Btn({ t, on, kind = 'main', busy, off, style, small }: { t: string; on: () => unknown; kind?: 'main' | 'soft' | 'dark' | 'plum'; busy?: boolean; off?: boolean; style?: StyleProp<ViewStyle>; small?: boolean }) {
  const [own, setOwn] = useState(false), wait = busy || own;
  const bg = { main: C.org, soft: C.surf, dark: C.ink, plum: C.plum2 }[kind], fg = kind === 'dark' || kind === 'plum' ? C.white : C.ink;
  const press = async () => { const r = on(); if (r instanceof Promise) { setOwn(true); try { await r; } finally { setOwn(false); } } }; // busy until the work is done, so a double tap can't send twice
  return <Pressable accessibilityRole="button" accessibilityLabel={t} accessibilityState={{ disabled: !!off, busy: wait }} disabled={off || wait} onPress={press} style={({ pressed }) => [{ minHeight: small ? 48 : 54, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, opacity: off ? 0.45 : pressed ? 0.8 : 1 }, style]}>{wait ? <ActivityIndicator color={fg} /> : <T w={700} s={small ? 16 : 17} c={fg} style={{ textAlign: 'center' }}>{t}</T>}</Pressable>;
}
export const IconBtn = ({ n, label, on, size = 46, bg = C.surf, dot }: { n: IconName; label: string; on: () => unknown; size?: number; bg?: string; dot?: boolean }) => <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { on(); }} hitSlop={4} style={({ pressed }) => ({ width: size, height: size, borderRadius: size > 50 ? 16 : 14, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}><Icon n={n} />{dot ? <View style={{ position: 'absolute', top: 9, right: 9, width: 10, height: 10, borderRadius: 5, backgroundColor: C.org }} /> : null}</Pressable>;
export const Link = ({ t, on, c = C.ink }: { t: string; on: () => unknown; c?: string }) => <Pressable accessibilityRole="button" onPress={() => { on(); }} style={{ minHeight: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8 }}><T w={600} c={c} style={{ textDecorationLine: 'underline' }}>{t}</T></Pressable>;

export function Field({ label, big, style, ...p }: TextInputProps & { label?: string; big?: boolean }) {
  const [on, setOn] = useState(false);
  return <View style={{ gap: 8 }}>{label ? big ? <H2>{label}</H2> : <T w={600} s={15}>{label}</T> : null}<TextInput accessibilityLabel={label} placeholderTextColor="#8D8391" maxFontSizeMultiplier={1.4} {...p} onFocus={(e) => { setOn(true); p.onFocus?.(e); }} onBlur={(e) => { setOn(false); p.onBlur?.(e); }} style={[st.input, on && { borderColor: C.ink }, p.multiline && { minHeight: 92, paddingTop: 14, paddingBottom: 14, textAlignVertical: 'top' }, style]} /></View>;
}
export const Chip = ({ t, on, pick }: { t: string; on: boolean; pick: () => void }) => <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={pick} style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center', backgroundColor: on ? C.ink : C.surf }}><T w={600} s={15} c={on ? C.white : C.ink}>{t}</T></Pressable>;
export const Chips = ({ list, value, pick, scroll, center }: { list: [string, string][]; value: string | string[]; pick: (k: string) => void; scroll?: boolean; center?: boolean }) => {
  const kids = list.map(([k, t]) => <Chip key={k} t={t} on={Array.isArray(value) ? value.includes(k) : value === k} pick={() => pick(k)} />);
  return scroll ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>{kids}</ScrollView> : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: center ? 'center' : 'flex-start' }}>{kids}</View>;
};
/** Price control: tap the figure to type, or use the buttons for ₦500 steps. */
export function Stepper({ value, set: put, min = 500, label = 'price' }: { value: number; set: (n: number) => void; min?: number; label?: string }) {
  const [text, setText] = useState<string | null>(null);
  return <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.surf, borderRadius: 20, padding: 12, gap: 8 }}>
    <IconBtn n="minus" label={`Lower the ${label}`} size={54} bg={C.white} on={() => put(Math.max(min, value - 500))} />
    <TextInput accessibilityLabel={`The ${label} in naira`} keyboardType="number-pad" value={text ?? N(value)} onFocus={() => setText(String(value))} onChangeText={(v) => { const d = v.replace(/\D/g, '').slice(0, 7); setText(d); if (Number(d)) put(Number(d)); }} onBlur={() => { if (value < min) put(min); setText(null); }} maxFontSizeMultiplier={1.2} style={{ flex: 1, minWidth: 0, textAlign: 'center', fontFamily: F[800], fontSize: 32, color: C.ink, padding: 0, letterSpacing: -0.8, ...quiet }} />
    <IconBtn n="plus" label={`Raise the ${label}`} size={54} bg={C.white} on={() => put(value + 500)} /></View>;
}
export const Row = ({ l, r, line }: { l: string; r: ReactNode; line?: boolean }) => <View style={[{ flexDirection: 'row', justifyContent: 'space-between', gap: 16 }, line && st.line]}><T w={400} c={C.sub} style={{ flexShrink: 1 }}>{l}</T>{typeof r === 'string' ? <T w={600} style={{ textAlign: 'right', flexShrink: 1 }}>{r}</T> : r}</View>;
export const Rating = ({ v, n, s = 15 }: { v: number | null; n?: number; s?: number }) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Star s={s} c={v ? C.org : '#DDD3DC'} /><T w={700} s={s}>{v ? v.toFixed(1) : 'New'}</T>{n ? <T w={400} s={s} c={C.sub}>({n})</T> : null}</View>;
const TINTS = ['#D9C8F0', '#F7B7C5', '#FFD3BA', '#BFE3E0', '#FFC94D', '#D3E2B8', '#B9C6E4'];
export function Avatar({ name, photo, s = 56 }: { name: string; photo?: string | null; s?: number }) {
  const [bad, setBad] = useState(false), n = [...name].reduce((a, ch) => a + ch.charCodeAt(0), 0);
  return <View style={{ width: s, height: s, borderRadius: s * 0.28, overflow: 'hidden', backgroundColor: TINTS[n % TINTS.length], alignItems: 'center', justifyContent: 'center' }}>{photo && !bad ? <Image source={{ uri: fileUrl(photo) }} style={{ width: s, height: s }} contentFit="cover" transition={120} onError={() => setBad(true)} accessibilityLabel={`Photo of ${name}`} /> : <T w={800} s={s * 0.38} lh={1.2}>{name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('')}</T>}</View>;
}
export const Steps = ({ list, at }: { list: string[]; at: number }) => <View style={{ gap: 14 }}>{list.map((t, i) => <View key={t} accessible accessibilityLabel={`${t}, ${i < at ? 'done' : i === at ? 'now' : 'next'}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: i < at ? C.green : i === at ? C.org : '#D8CFD7' }}>{i < at ? <Icon n="check" s={15} c={C.white} w={3} /> : null}</View><T w={i === at ? 700 : 500} c={i <= at ? C.ink : C.sub}>{t}</T></View>)}</View>;
export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[{ borderWidth: 1.5, borderColor: C.line, borderRadius: 20, padding: 16, gap: 14 }, style]}>{children}</View>;
export const ListBtn = ({ n, t, on, note, danger }: { n: IconName; t: string; on: () => unknown; note?: string; danger?: boolean }) => <Pressable accessibilityRole="button" onPress={() => { on(); }} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, opacity: pressed ? 0.6 : 1 }, st.line]}><Icon n={n} c={danger ? C.red : C.ink} /><T s={17} c={danger ? C.red : C.ink} style={{ flex: 1 }}>{t}</T>{note ? <T s={15} c={C.sub}>{note}</T> : null}<Icon n="next" s={18} c={C.sub} /></Pressable>;

export const Top = ({ t = '', right, back = goBack }: { t?: string; right?: ReactNode; back?: () => void }) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 12 }}><IconBtn n="back" label="Go back" on={back} /><T w={700} s={18} numberOfLines={1} style={{ flex: 1 }}>{t}</T>{right}</View>;
export function Screen({ children, top, foot, bg = C.white, dark, edge = true, refresh, busy, pad = true, gap = 20, fill }: { children: ReactNode; top?: ReactNode; foot?: ReactNode; bg?: string; dark?: boolean; edge?: boolean; refresh?: () => unknown; busy?: boolean; pad?: boolean; gap?: number; fill?: boolean }) {
  const i = useSafeAreaInsets();
  return <View style={{ flex: 1, backgroundColor: bg }}><StatusBar style={dark ? 'light' : 'dark'} />
    <KeyboardAvoidingView style={{ flex: 1, paddingTop: edge ? i.top : 0 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>{top}
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={[{ gap, paddingBottom: 28 }, pad && { paddingHorizontal: 20, paddingTop: top ? 6 : 18 }, fill && { flexGrow: 1 }]} refreshControl={refresh ? <RefreshControl refreshing={!!busy} onRefresh={() => { void refresh(); }} tintColor={C.org} colors={[C.org]} /> : undefined}>{children}</ScrollView>
      {foot ? <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: Math.max(14, i.bottom + 4), flexDirection: 'row', gap: 10, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.white }}>{foot}</View> : null}
    </KeyboardAvoidingView></View>;
}
/** First load, or a load that failed. */
export const Wait = ({ error, retry }: { error?: string; retry?: () => unknown }) => <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40, gap: 16, minHeight: 240 }}>{error ? <><P style={{ textAlign: 'center' }}>{error}</P>{retry ? <Btn t="Try again" kind="soft" on={retry} small /> : null}</> : <ActivityIndicator color={C.org} size="large" />}</View>;
export const Empty = ({ t, sub, children }: { t: string; sub?: string; children?: ReactNode }) => <View style={{ alignItems: 'center', gap: 10, paddingVertical: 48, paddingHorizontal: 12 }}><H2 style={{ textAlign: 'center' }}>{t}</H2>{sub ? <P style={{ textAlign: 'center' }}>{sub}</P> : null}{children}</View>;

export function Sheet({ open, close, title, children }: { open: boolean; close: () => void; title: string; children: ReactNode }) {
  const i = useSafeAreaInsets();
  return <Modal visible={open} transparent animationType="slide" onRequestClose={close}><View style={{ flex: 1, justifyContent: 'flex-end' }}><Pressable accessibilityLabel="Close" onPress={close} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(30,20,32,.5)' }]} /><View style={{ backgroundColor: C.white, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, paddingBottom: i.bottom + 20, maxHeight: '82%', gap: 14 }}><View style={{ flexDirection: 'row', alignItems: 'center' }}><H2 style={{ flex: 1, fontSize: 21 }}>{title}</H2><IconBtn n="close" label="Close" on={close} /></View>{children}</View></View></Modal>;
}
export function AreaSheet({ open, close, pick }: { open: boolean; close: () => void; pick: (a: (typeof AREAS)[number]) => void }) {
  const [q, setQ] = useState(''), list = AREAS.filter((a) => a.name.toLowerCase().includes(q.trim().toLowerCase()));
  useEffect(() => { if (open) setQ(''); }, [open]);
  return <Sheet open={open} close={close} title="Pick your area"><Field accessibilityLabel="Search areas" placeholder="Search, e.g. Yaba" value={q} onChangeText={setQ} /><ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>{list.map((a) => <ListBtn key={a.name} n="pin" t={a.name} on={() => { pick(a); close(); }} />)}{list.length ? null : <P style={{ paddingVertical: 20 }}>We’re not there yet. Pick the closest area for now.</P>}</ScrollView></Sheet>;
}
export const PickBox = ({ label, value, on, hint }: { label: string; value: string; on: () => void; hint: string }) => <View style={{ gap: 8 }}><T w={600} s={15}>{label}</T><Pressable accessibilityRole="button" accessibilityLabel={`${label} ${value || hint}`} onPress={on} style={[st.input, { flexDirection: 'row', alignItems: 'center', gap: 10 }]}><Icon n="pin" s={20} c={C.org} /><T s={17} c={value ? C.ink : '#8D8391'} style={{ flex: 1 }}>{value || hint}</T><Icon n="next" s={18} c={C.sub} /></Pressable></View>;

/** Messages and yes/no questions that can appear over any screen. */
export function Overlays() {
  const toast = useStore((s) => s.toast), a = useStore((s) => s.ask), i = useSafeAreaInsets();
  return <>{toast ? <View pointerEvents="none" accessibilityLiveRegion="polite" role="status" style={{ position: 'absolute', left: 20, right: 20, bottom: i.bottom + 92, backgroundColor: C.ink, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 18 }}><T c={C.white}>{toast}</T></View> : null}
    <Modal visible={!!a} transparent animationType="fade" onRequestClose={() => set({ ask: null })}><View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(30,20,32,.55)' }}>{a ? <View accessibilityViewIsModal style={{ backgroundColor: C.white, borderRadius: 24, padding: 22, gap: 12, width: '100%', maxWidth: 420, alignSelf: 'center' }}><H2 style={{ fontSize: 22 }}>{a.title}</H2>{a.body ? <P>{a.body}</P> : null}<View style={{ gap: 10, marginTop: 6 }}><Btn t={a.yes} kind={a.danger ? 'dark' : 'main'} on={async () => { set({ ask: null }); await a.go(); }} /><Btn t={a.no ?? 'Go back'} kind="soft" on={() => set({ ask: null })} /></View></View> : null}</View></Modal></>;
}
export const st = StyleSheet.create({
  input: { minHeight: 54, borderWidth: 1.5, borderColor: C.line, borderRadius: 14, paddingHorizontal: 16, fontFamily: F[500], fontSize: 17, color: C.ink, backgroundColor: C.white, ...quiet } as TextStyle & ViewStyle,
  line: { borderBottomWidth: 1, borderBottomColor: C.line, paddingVertical: 14 }, between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }, row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
});
