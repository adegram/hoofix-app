import { useState } from 'react';
import { router } from 'expo-router';
import { api, attempt, get, set, setSide, useStore } from '@/store';
import { nearestArea, whereAmI } from '@/device';
import { AreaSheet, Btn, Field, H1, Link, P, PickBox, Screen, Top } from '@/ui';
import { say } from '@/store';
import type { Me, Point } from '@/types';
export default function Name() {
  const me = useStore((s) => s.me), joinAs = useStore((s) => s.joinAs), [name, setName] = useState(me?.name ?? ''), [area, setArea] = useState(me?.area ?? ''), [at, setAt] = useState<Point | null>(null), [open, setOpen] = useState(false), edit = !!me?.name, fixer = joinAs === 'fixer' && !edit;
  const save = () => attempt(async () => { const m = await api<Me>('/me', 'PATCH', { name, area, ...(at ?? {}) }); set({ me: m }); if (edit) { router.back(); return; } if (fixer) router.replace('/setup'); else { setSide('client'); router.replace('/home'); } });
  const near = async () => { const p = await whereAmI(); if (!p) { say('We couldn’t get your location. Pick your area instead.'); return; } setAt(p); setArea(nearestArea(p).name); };
  return <Screen top={edit ? <Top t="Your details" /> : undefined} foot={<Btn t={edit ? 'Save' : fixer ? 'Continue' : 'Find a fixer'} on={save} off={name.trim().length < 2 || !area} style={{ flex: 1 }} />}>
    <H1>{edit ? 'Your details' : 'Nice to meet you'}</H1><P>{edit && get().me?.fixer?.status === 'approved' ? 'If you change your name, we’ll need to check your Fixer profile again.' : fixer ? 'Use the name on your ID. Clients see it before they book you.' : 'Fixers see your first name when you send a job.'}</P>
    <Field label={fixer ? 'Full name' : 'Your name'} value={name} onChangeText={setName} placeholder={fixer ? 'Tunde Bakare' : 'Ada Eze'} autoComplete="name" textContentType="name" autoCapitalize="words" maxLength={60} />
    <PickBox label={fixer ? 'Where do you work?' : 'Where do you need help?'} value={area} hint="Pick your area" on={() => setOpen(true)} /><Link t="Use where I am now" on={near} />
    <AreaSheet open={open} close={() => setOpen(false)} pick={(a) => { setArea(a.name); setAt(null); }} /></Screen>;
}
