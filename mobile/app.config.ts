import type { ExpoConfig } from 'expo/config';

// Settle this before your first store build. It can never change afterwards.
const BUNDLE_ID = 'com.hoofix.app';
// Paste these from expo.dev once you have made the project there (docs/DEPLOYMENT.md, step 5). They are not secret.
const EAS_PROJECT = '';
const EXPO_ACCOUNT = '';
const mapsKey = process.env.GOOGLE_MAPS_ANDROID_KEY || '';
const projectId = process.env.EAS_PROJECT_ID || EAS_PROJECT;
// Android notifications need this file from Firebase. It stays out of git; the cloud build gets it as a file variable.
const googleServices = process.env.GOOGLE_SERVICES_JSON || undefined;
const plum = '#3A1236';
if (process.env.EAS_BUILD_PROFILE === 'production' && !process.env.EXPO_PUBLIC_API_URL?.startsWith('https://')) throw new Error('Set EXPO_PUBLIC_API_URL to your https server address before a store build.');

const config: ExpoConfig = {
  name: 'Hoofix',
  slug: 'hoofix',
  owner: process.env.EXPO_OWNER || EXPO_ACCOUNT || undefined,
  scheme: 'hoofix',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  backgroundColor: '#FFFFFF',
  ios: {
    bundleIdentifier: BUNDLE_ID,
    supportsTablet: false,
    infoPlist: { ITSAppUsesNonExemptEncryption: false, LSApplicationQueriesSchemes: ['tel', 'maps'] },
  },
  android: {
    package: BUNDLE_ID,
    googleServicesFile: googleServices,
    adaptiveIcon: { foregroundImage: './assets/adaptive-icon.png', monochromeImage: './assets/monochrome-icon.png', backgroundColor: plum },
    blockedPermissions: ['android.permission.RECORD_AUDIO', 'android.permission.READ_MEDIA_VIDEO', 'android.permission.SYSTEM_ALERT_WINDOW'],
  },
  web: { bundler: 'metro', output: 'single', favicon: './assets/favicon.png' },
  plugins: [
    'expo-router', 'expo-font', 'expo-secure-store', 'expo-web-browser', 'expo-image', 'expo-status-bar',
    ['expo-splash-screen', { image: './assets/splash.png', imageWidth: 190, backgroundColor: plum }],
    ['expo-location', { locationWhenInUsePermission: 'Hoofix uses your location to show Fixers and jobs near you, and to show clients when their Fixer will arrive.', isAndroidBackgroundLocationEnabled: false }],
    ['expo-image-picker', { photosPermission: 'Choose photos of the job, your work or your ID.', cameraPermission: 'Take photos of the job, your work or your ID.', microphonePermission: false }],
    ['expo-notifications', { icon: './assets/notification.png', color: '#FF6B2C', defaultChannel: 'jobs' }],
    ['react-native-maps', { androidGoogleMapsApiKey: mapsKey || undefined }],
  ],
  experiments: { baseUrl: process.env.EXPO_WEB_BASE || '' },
  extra: { androidMaps: !!mapsKey, eas: projectId ? { projectId } : undefined },
};
export default config;
