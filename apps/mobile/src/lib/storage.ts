import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'nabd.session.token';
const LOCALE_KEY = 'nabd.locale';

/**
 * Native builds use the device keychain/keystore. The web build of the same
 * Expo app falls back to localStorage because expo-secure-store has no web
 * implementation; the production mobile target remains the native app.
 */
export async function readToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return globalThis.localStorage?.getItem(TOKEN_KEY) ?? null;
    } catch {
      return null;
    }
  }
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function writeToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      globalThis.localStorage?.setItem(TOKEN_KEY, token);
    } catch {
      // A blocked storage API should not crash the login screen.
    }
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function clearToken(): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      globalThis.localStorage?.removeItem(TOKEN_KEY);
    } catch {
      // Ignore.
    }
    return;
  }
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // Ignore missing entries.
  }
}

export async function readLocalePreference(): Promise<'ar' | 'en' | null> {
  try {
    const value = Platform.OS === 'web'
      ? globalThis.localStorage?.getItem(LOCALE_KEY) ?? null
      : await SecureStore.getItemAsync(LOCALE_KEY);
    return value === 'en' || value === 'ar' ? value : null;
  } catch {
    return null;
  }
}

export async function writeLocalePreference(locale: 'ar' | 'en'): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      globalThis.localStorage?.setItem(LOCALE_KEY, locale);
    } else {
      await SecureStore.setItemAsync(LOCALE_KEY, locale);
    }
  } catch {
    // A preference write failure should not block the app.
  }
}
