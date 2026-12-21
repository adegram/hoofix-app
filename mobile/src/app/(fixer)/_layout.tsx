import { Redirect } from 'expo-router';
import { useStore } from '@/store';
import { TabBar } from '@/tabs';
export default function FixerTabs() { const me = useStore((s) => s.me); if (!me) return <Redirect href="/" />; if (!me.fixer || me.fixer.status === 'draft') return <Redirect href="/setup" />; return <TabBar list={[['work', 'Jobs', 'jobs'], ['earnings', 'Earnings', 'wallet'], ['inbox', 'Messages', 'chat'], ['profile', 'Account', 'user']]} />; }
