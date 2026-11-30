import { Redirect } from 'expo-router';

/**
 * App entry. For now we always start onboarding.
 * Later: skip if the user already finished setup (e.g. AsyncStorage).
 */
export default function Index() {
  return <Redirect href="/onboarding/welcome" />;
}
