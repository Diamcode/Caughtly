import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';

import { usePrefs } from '@/context/PrefsProvider';
import { readOnboardingCompleted } from '@/lib/onboarding';

export default function Index() {
  const { hydrated } = usePrefs();
  const [completed, setCompleted] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    void readOnboardingCompleted()
      .then((value) => {
        if (!cancelled) setCompleted(value);
      })
      .catch(() => {
        if (!cancelled) setCompleted(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!hydrated || completed == null) return null;
  if (completed) return <Redirect href="/(tabs)/today" />;
  return <Redirect href="/onboarding/welcome" />;
}
