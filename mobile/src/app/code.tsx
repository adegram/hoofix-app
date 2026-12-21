import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { api, attempt, get, home, say, signIn } from '@/store';
import { Btn, Field, H1, Link, P, Screen, Top } from '@/ui';
import type { Me } from '@/types';
export default function Code() {
  const { phone, demo } = useLocalSearchParams<{ phone: string; demo?: string }>(), [code, setCode] = useState(''), [hint, setHint] = useState(demo ?? ''), [left, setLeft] = useState(45);
  useEffect(() => { const t = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000); return () => clearInterval(t); }, []);
  const check = (c = code) => attempt(async () => {
    const r = await api<{ token: string; me: Me }>('/auth/verify', 'POST', { phone, code: c }); await signIn(r.token, r.me);
    if (router.canDismiss()) router.dismissAll();
    router.replace(!r.me.name ? '/name' : get().joinAs === 'fixer' && !r.me.fixer ? '/setup' : home());
  });
  const again = () => attempt(async () => { const r = await api<{ devCode?: string }>('/auth/code', 'POST', { phone }); setHint(r.devCode ?? ''); setLeft(45); say('We sent a new code.'); });
  return <Screen top={<Top />} foot={<Btn t="Confirm" on={() => check()} off={code.length < 6} style={{ flex: 1 }} />}>
    <H1>Enter your code</H1><P>We sent 6 digits to {phone}.</P>
    <Field label="Code" value={code} onChangeText={(v) => { const d = v.replace(/\D/g, '').slice(0, 6); setCode(d); if (d.length === 6 && code.length < 6) void check(d); }} placeholder="000000" keyboardType="number-pad" autoComplete="sms-otp" textContentType="oneTimeCode" autoFocus maxLength={6} style={{ fontSize: 24, letterSpacing: 6 }} />
    {hint ? <P>Demo: no text is sent. Your code is {hint}.</P> : null}
    {left ? <P s={15}>You can ask for a new code in {left} seconds.</P> : <Link t="Send a new code" on={again} />}</Screen>;
}
