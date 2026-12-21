import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from './theme';
import { useStore } from './store';
import { Icon, type IconName } from './ui';
export function TabBar({ list }: { list: [string, string, IconName][] }) {
  const i = useSafeAreaInsets(), unread = useStore((s) => s.me?.unread ?? 0);
  return <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: C.ink, tabBarInactiveTintColor: C.sub, tabBarLabelStyle: { fontFamily: F[600], fontSize: 12 }, tabBarStyle: { height: 64 + Math.max(i.bottom, 8), paddingTop: 8, paddingBottom: Math.max(i.bottom, 8), borderTopColor: C.line, backgroundColor: C.white }, tabBarBadgeStyle: { backgroundColor: C.org, color: C.ink, fontFamily: F[700], fontSize: 12 } }}>
    {list.map(([name, title, icon]) => <Tabs.Screen key={name} name={name} options={{ title, tabBarIcon: ({ color, focused }) => <Icon n={icon} c={color as string} s={24} w={focused ? 2.5 : 1.9} />, tabBarBadge: icon === 'chat' && unread ? unread : undefined }} />)}</Tabs>;
}
