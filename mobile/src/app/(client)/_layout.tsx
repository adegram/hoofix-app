import { Redirect } from 'expo-router';
import { useStore } from '@/store';
import { TabBar } from '@/tabs';
export default function ClientTabs() { const me = useStore((s) => s.me); if (!me) return <Redirect href="/" />; return <TabBar list={[['home', 'Home', 'home'], ['jobs', 'Jobs', 'jobs'], ['chats', 'Messages', 'chat'], ['account', 'Account', 'user']]} />; }
