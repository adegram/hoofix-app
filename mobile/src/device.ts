import { useEffect, useRef } from 'react';
import { Linking, Platform } from 'react-native';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as WebBrowser from 'expo-web-browser';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { router } from 'expo-router';
import { api, ask, attempt, get, say, set, setSide } from './store';
import { AREAS, first } from './theme';
import type { Point } from './types';

/** Where the phone is, or null if they'd rather not say. Never blocks the app. */
export async function whereAmI(): Promise<Point | null> {
  try {
    const p = await Location.requestForegroundPermissionsAsync(); if (!p.granted) return null;
    const l = await Promise.race([Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), new Promise<null>((r) => setTimeout(() => r(null), 9000))]) ?? (await Location.getLastKnownPositionAsync());
    return l ? { lat: l.coords.latitude, lng: l.coords.longitude } : null;
  } catch { return null; }
}
export const nearestArea = (p: Point) => [...AREAS].sort((a, b) => Math.hypot(a.lat - p.lat, a.lng - p.lng) - Math.hypot(b.lat - p.lat, b.lng - p.lng))[0];

/** While a Fixer is on the way and the app is open, let the client follow them. */
export function useShareTrip(on: boolean) {
  const last = useRef(0);
  useEffect(() => {
    if (!on || Platform.OS === 'web') return; let sub: Location.LocationSubscription | null = null, off = false;
    void (async () => { try { const p = await Location.requestForegroundPermissionsAsync(); if (!p.granted || off) return; const s = await Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, distanceInterval: 40, timeInterval: 10_000 }, (l) => { if (Date.now() - last.current < 8000) return; last.current = Date.now(); void api('/me/location', 'PUT', { lat: l.coords.latitude, lng: l.coords.longitude }).catch(() => {}); }); if (off) s.remove(); else sub = s; } catch { /* no location on this phone */ } })();
    return () => { off = true; sub?.remove(); };
  }, [on]);
}

/** Pick or take a photo, shrink it, drop its hidden location data, and upload it. */
export async function addPhoto(kind: 'id' | 'face' | 'work' | 'job', from: 'camera' | 'library'): Promise<string | null> {
  if (from === 'camera') { const p = await ImagePicker.requestCameraPermissionsAsync(); if (!p.granted) { say('Turn on the camera for Hoofix in your phone’s settings.'); return null; } }
  const o: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9, allowsEditing: kind === 'face', aspect: [1, 1] };
  const r = from === 'camera' ? await ImagePicker.launchCameraAsync({ ...o, cameraType: kind === 'face' ? ImagePicker.CameraType.front : ImagePicker.CameraType.back }) : await ImagePicker.launchImageLibraryAsync(o);
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0], max = kind === 'face' ? 640 : 1400, m = ImageManipulator.manipulate(a.uri);
  if (Math.max(a.width, a.height) > max) m.resize(a.width >= a.height ? { width: max } : { height: max });
  const out = await (await m.renderAsync()).saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  const form = new FormData();
  if (Platform.OS === 'web') form.append('file', await (await fetch(out.uri)).blob(), 'photo.jpg'); else form.append('file', { uri: out.uri, name: 'photo.jpg', type: 'image/jpeg' } as any);
  return (await api<{ id: string }>('/files?kind=' + kind, 'POST', form)).id;
}

export const call = (userId: string, name: string) => attempt(async () => {
  const { phone } = await api<{ phone: string }>(`/users/${userId}/phone`);
  ask({ title: `Call ${first(name)}?`, body: phone + '\nThis is a normal phone call, so they’ll see your number.', yes: 'Call', go: async () => { await Linking.openURL('tel:' + phone).catch(() => say('This device can’t make calls.')); } });
});
export const openChat = (userId: string, as: 'client' | 'fixer') => attempt(async () => { const { id } = await api<{ id: string }>('/threads', 'POST', { userId, as }); router.push(`/chat/${id}`); });
export const directions = (p: Point) => { void Linking.openURL(Platform.OS === 'ios' ? `http://maps.apple.com/?daddr=${p.lat},${p.lng}` : `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`); };
export const openPage = async (url: string) => { if (Platform.OS === 'web') { if (!window.open(url, '_blank')) window.location.href = url; } else await WebBrowser.openBrowserAsync(url); };

// ---------- notifications (phones only; loaded late because browsers don't have them)
export function openFrom(d: any) {
  if (!d?.screen || !get().me) return;
  if (d.screen === 'job') { setSide('client'); router.push(`/job/${d.id}`); } else if (d.screen === 'request' || d.screen === 'fixjob') { setSide('fixer'); router.push(`/task/${d.id}`); } else if (d.screen === 'chat') router.push(`/chat/${d.id}`); else if (d.screen === 'fixer') { setSide('fixer'); router.replace('/work'); } else if (d.screen === 'earnings') { setSide('fixer'); router.replace('/earnings'); }
}
export async function startNotifications() {
  if (Platform.OS === 'web') return () => {};
  const Nt = await import('expo-notifications');
  Nt.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });
  if (Platform.OS === 'android') await Nt.setNotificationChannelAsync('jobs', { name: 'Jobs and messages', importance: Nt.AndroidImportance.HIGH });
  const last = Nt.getLastNotificationResponse(); if (last) { openFrom(last.notification.request.content.data); Nt.clearLastNotificationResponse(); }
  const s = Nt.addNotificationResponseReceivedListener((r) => openFrom(r.notification.request.content.data));
  if ((await Nt.getPermissionsAsync()).granted) void askForNotifications();
  return () => s.remove();
}
/** Asked after posting a job or going online, when the reason is clear. */
export async function askForNotifications() {
  if (Platform.OS === 'web' || !Device.isDevice || get().pushToken || !get().token) return;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId; if (!projectId) return;
  try { const Nt = await import('expo-notifications'); const p = await Nt.requestPermissionsAsync(); if (!p.granted) return; const { data } = await Nt.getExpoPushTokenAsync({ projectId }); await api('/me/push', 'POST', { token: data }); set({ pushToken: data }); } catch { /* the app still works without them */ }
}
