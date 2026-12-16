import AsyncStorage from '@react-native-async-storage/async-storage';

export const ONBOARDING_STORAGE_KEY = 'caughtly.onboarding.v1';

export async function readOnboardingCompleted(): Promise<boolean> {
  const raw = await AsyncStorage.getItem(ONBOARDING_STORAGE_KEY);
  if (!raw) return false;
  try {
    const parsed: unknown = JSON.parse(raw);
    return (
      !!parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      (parsed as { completed?: unknown }).completed === true
    );
  } catch {
    return raw === 'true';
  }
}

export async function markOnboardingCompleted(): Promise<void> {
  await AsyncStorage.setItem(
    ONBOARDING_STORAGE_KEY,
    JSON.stringify({ completed: true })
  );
}
