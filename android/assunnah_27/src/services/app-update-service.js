import { AppState, Linking, Platform } from 'react-native';
import Constants from 'expo-constants';
import { API_ENDPOINTS } from '../constants/api';

let PlayUpdates;
try {
  // The native module exists only in a Development/Preview/Production build,
  // never in Expo Go. Keeping this optional preserves Expo Go compatibility.
  PlayUpdates = require('react-native-in-app-updates');
} catch {
  PlayUpdates = null;
}

const UPDATE_CHECK_TIMEOUT_MS = 8000;
export const getCurrentVersionCode = () => {
  const configuredCode = Constants.expoConfig?.android?.versionCode;
  return Number.isFinite(Number(configuredCode)) ? Number(configuredCode) : 0;
};

const fetchWithTimeout = async (url) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPDATE_CHECK_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`Version endpoint returned ${response.status}`);
    return response.json();
  } finally {
    clearTimeout(timer);
  }
};

export async function fetchVersionPolicy() {
  const versionCode = getCurrentVersionCode();
  const url = `${API_ENDPOINTS.APP_VERSION}?version_code=${encodeURIComponent(versionCode)}`;
  return fetchWithTimeout(url);
}

export async function startPlayStoreUpdate({ immediate = false } = {}) {
  if (Platform.OS !== 'android' || !PlayUpdates?.checkForUpdate) {
    return { available: false, handled: false, nativeModule: false };
  }

  try {
    const flow = immediate ? PlayUpdates.UpdateFlow.IMMEDIATE : PlayUpdates.UpdateFlow.FLEXIBLE;
    await PlayUpdates.checkForUpdate(flow);
    return { available: true, handled: true, nativeModule: true };
  } catch (error) {
    console.warn('[AppUpdate] Play Store update failed:', error);
  }
  return { available: false, handled: false, nativeModule: true };
}

export async function openStore(storeUrl) {
  if (!storeUrl) return false;
  try {
    await Linking.openURL(storeUrl);
    return true;
  } catch (error) {
    console.warn('[AppUpdate] Could not open store URL:', error);
    return false;
  }
}

export async function runUpdatePriorityChain({ onOptionalUpdate } = {}) {
  if (Platform.OS !== 'android') return { status: 'unsupported' };

  let policy;
  try {
    policy = await fetchVersionPolicy();
  } catch (error) {
    // An unreachable version endpoint must never lock users out.
    return { status: 'version-check-unavailable', error };
  }

  if (policy.update_required) {
    const playResult = await startPlayStoreUpdate({ immediate: true });
    return { status: 'required', policy, playResult };
  }

  if (policy.update_available) {
    const playResult = await startPlayStoreUpdate({ immediate: false });
    if (!playResult.handled) onOptionalUpdate?.(policy);
    return { status: 'native-update-available', policy, playResult };
  }

  return { status: 'up-to-date', policy };
}

export function subscribeToForegroundUpdates(callback) {
  return AppState.addEventListener('change', (state) => {
    if (state === 'active') callback();
  });
}
