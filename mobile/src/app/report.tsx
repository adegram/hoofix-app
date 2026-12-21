import { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { C, first } from '@/theme';
import { api, ask, attempt, goBack, goHome, say } from '@/store';
import { Btn, Field, H1, Link, P, Screen, Top } from '@/ui';
export default function Report() {
  const { id, name, job } = useLocalSearchParams<{ id: string; name: string; job?: string }>(), [why, setWhy] = useState(''), n = first(name ?? '');
  return <Screen top={<Top t="Report a problem" />} foot={<Btn t="Send report" off={why.trim().length < 5} style={{ flex: 1 }} on={() => attempt(async () => { await api('/reports', 'POST', { userId: id, jobId: job, reason: why }); say('Thanks. Our team will look into it.'); goBack(); })} />}><H1>What happened with {n}?</H1><P>Our team reads every report. {n} won’t know it was you. If you’re in danger, call 112 first.</P><Field label="Tell us what happened" value={why} onChangeText={setWhy} multiline maxLength={1000} style={{ minHeight: 140 }} /><Link t={`Block ${n}`} c={C.red} on={() => ask({ title: `Block ${n}?`, body: 'You won’t see each other or be able to call, message or book. You can undo this from your account.', yes: 'Block', danger: true, go: () => attempt(async () => { await api('/blocks', 'POST', { userId: id }); say(`${n} is blocked.`); goHome(); }).then(() => {}) })} /></Screen>;
}
