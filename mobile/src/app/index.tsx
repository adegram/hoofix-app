import { Redirect } from 'expo-router';
import { boot, home, useStore } from '@/store';
import { Screen, Wait } from '@/ui';
export default function Start() {
  const token = useStore((s) => s.token), me = useStore((s) => s.me);
  if (!token) return <Redirect href="/welcome" />;
  if (!me) return <Screen fill><Wait error="We can’t reach Hoofix. Check your internet and try again." retry={boot} /></Screen>;
  return <Redirect href={me.name ? home() : '/name'} />;
}
