import Constants from 'expo-constants';
import { Platform } from 'react-native';

function pickDevUrl(extra) {
  const base = extra.SMS_API_URL;
  const androidEmu = extra.SMS_API_URL_ANDROID_EMULATOR || 'http://10.0.2.2:4000/sms';
  const iosSim = extra.SMS_API_URL_IOS_SIMULATOR || 'http://localhost:4000/sms';
  const lan = extra.SMS_API_URL_LAN || base;

  if (Platform.OS === 'android') {
    // On Android emulator, localhost refers to the emulator. Use 10.0.2.2 to reach host.
    return androidEmu || lan || base;
  }
  if (Platform.OS === 'ios') {
    // iOS simulator can use localhost; physical device should use LAN.
    const isDevice = Constants?.platform?.ios?.buildNumber ? true : Constants?.isDevice;
    return isDevice ? lan || base : iosSim || base;
  }
  // Web or others
  return lan || base;
}

export async function sendSms(to, message) {
  try {
    const extra = Constants?.expoConfig?.extra || Constants?.manifest?.extra || {};
    const devUrl = pickDevUrl(extra);
    const prodUrl = extra.SMS_API_URL_PROD || devUrl;
    const shouldUseProd = extra.USE_SMS_PROD === true || !__DEV__;
    const url = shouldUseProd ? prodUrl : devUrl;
    if (!url) {
      console.warn('SMS_API_URL not configured in app.json extra');
      return { ok: false, error: 'not-configured' };
    }
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, message }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      console.warn('SMS send failed', { status: res.status, data, url });
      return { ok: false, error: data?.error || 'failed' };
    }
    return { ok: true, sid: data.sid };
  } catch (e) {
    console.warn('SMS send error', e);
    return { ok: false, error: 'exception' };
  }
}
