/**
 * Pro access. The UI only talks to this module.
 * RevenueCat later replaces the AsyncStorage read with the `pro` entitlement
 * in lib/useEntitlement.ts and Purchases.configure in app/_layout.tsx.
 */
export const ENTITLEMENT_KEY = 'caughtly.entitlement.v1';

export type Entitlement = {
  isPro: boolean;
};

export type EntitlementRead = {
  value: Entitlement;
  /** True when the stored record was missing and should be written once. */
  migrated: boolean;
};

export function readEntitlement(stored: unknown, legacyIsPro: boolean): EntitlementRead {
  if (isEntitlement(stored)) return { value: stored, migrated: false };
  return { value: { isPro: legacyIsPro }, migrated: true };
}

export function legacyIsProFromPrefs(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  return (raw as { isPro?: unknown }).isPro === true;
}

/** Drop the old flag so prefs storage is no longer the source of truth. */
export function prefsWithoutPro<T extends { isPro?: boolean }>(prefs: T): Omit<T, 'isPro'> {
  const { isPro: _ignored, ...rest } = prefs;
  return rest;
}

function isEntitlement(value: unknown): value is Entitlement {
  return (
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    typeof (value as { isPro?: unknown }).isPro === 'boolean'
  );
}
