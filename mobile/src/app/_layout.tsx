import { useEffect } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Onest_400Regular } from '@expo-google-fonts/onest/400Regular';
import { Onest_500Medium } from '@expo-google-fonts/onest/500Medium';
import { Onest_600SemiBold } from '@expo-google-fonts/onest/600SemiBold';
import { Onest_700Bold } from '@expo-google-fonts/onest/700Bold';
import { Onest_800ExtraBold } from '@expo-google-fonts/onest/800ExtraBold';
import { boot, refreshMe, useLive, useStore } from '@/store';
import { startNotifications } from '@/device';
import { Overlays } from '@/ui';

void SplashScreen.preventAutoHideAsync();
export default function Root() {
  const [fonts, fontError] = useFonts({ Onest_400Regular, Onest_500Medium, Onest_600SemiBold, Onest_700Bold, Onest_800ExtraBold });
  const ready = useStore((s) => s.ready), id = useStore((s) => s.me?.id), up = ready && (fonts || !!fontError);
  useEffect(() => { void boot(); }, []);
  useEffect(() => { if (up) void SplashScreen.hideAsync(); }, [up]);
  useEffect(() => { if (!up || !id) return; let stop = () => {}, off = false; void startNotifications().then((f) => { if (off) f(); else stop = f; }).catch(() => {}); return () => { off = true; stop(); }; }, [up, id]);
  const fresh = () => { void refreshMe().catch(() => {}); };
  useLive('profile', fresh); useLive('message', fresh); useLive('online', fresh);
  if (!up) return null;
  return <SafeAreaProvider><View style={{ flex: 1 }}><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#FFFFFF' } }}><Stack.Screen name="(client)" options={{ animation: 'fade' }} /><Stack.Screen name="(fixer)" options={{ animation: 'fade' }} /></Stack><Overlays /></View></SafeAreaProvider>;
}
