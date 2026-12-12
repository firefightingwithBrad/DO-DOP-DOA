import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import type { PracticeItem } from '@/content/schema';
import {
  accessibleItems,
  canOpenReading,
  devUnlockAll,
  hasAnyUnlock,
  isProductId,
  PRODUCT_IDS,
  type ProductId,
} from '@/lib/access';
import { storeBilling } from '@/lib/store-billing';
import type { StoreBilling } from '@/lib/store-billing.types';
import { deviceStorage, type KeyValueStorage } from '@/state/storage';

/** Owned unlocks are cached on the device so they keep working offline. The stores are the source of truth. */
export const UNLOCKS_STORAGE_KEY = 'first-in.unlocks.v1';

export type StoreNotice = { tone: 'info' | 'success' | 'error'; text: string } | null;

interface AccessContextValue {
  hydrated: boolean;
  /** False on the web build and in Expo Go: purchases happen in the store apps only. */
  storeSupported: boolean;
  owned: ReadonlySet<string>;
  prices: Partial<Record<ProductId, string>>;
  /** Product being bought, or "restore" while restoring. */
  busy: ProductId | 'restore' | null;
  notice: StoreNotice;
  canOpen: (readingId: string) => boolean;
  hasAnyUnlock: boolean;
  filterItems: (items: readonly PracticeItem[]) => PracticeItem[];
  buy: (id: ProductId) => Promise<void>;
  restore: () => Promise<void>;
  clearNotice: () => void;
}

const AccessContext = createContext<AccessContextValue | null>(null);

function parseOwned(json: string | null): string[] {
  try {
    const v = JSON.parse(json ?? '[]');
    return Array.isArray(v) ? v.filter((id): id is string => typeof id === 'string' && isProductId(id)) : [];
  } catch {
    return [];
  }
}

export function AccessProvider({
  children,
  storage = deviceStorage,
  billing = storeBilling,
}: {
  children: ReactNode;
  storage?: KeyValueStorage;
  billing?: StoreBilling;
}) {
  const [owned, setOwned] = useState<ReadonlySet<string>>(new Set());
  const [hydrated, setHydrated] = useState(false);
  const [prices, setPrices] = useState<Partial<Record<ProductId, string>>>({});
  const [busy, setBusy] = useState<ProductId | 'restore' | null>(null);
  const [notice, setNotice] = useState<StoreNotice>(null);
  const storageRef = useRef(storage);

  const save = useCallback((next: ReadonlySet<string>) => {
    storageRef.current.setItem(UNLOCKS_STORAGE_KEY, JSON.stringify([...next])).catch(() => undefined);
  }, []);

  const grant = useCallback(
    (ids: string[]) => {
      setOwned((prev) => {
        const next = new Set(prev);
        ids.filter(isProductId).forEach((id) => next.add(id));
        if (next.size !== prev.size) save(next);
        return next;
      });
    },
    [save],
  );

  // Cached unlocks first, so the app opens unlocked even with no signal.
  useEffect(() => {
    let cancelled = false;
    storageRef.current
      .getItem(UNLOCKS_STORAGE_KEY)
      .then((json) => {
        if (!cancelled) setOwned(new Set(parseOwned(json)));
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Then ask the store: prices, plus what this account owns (picks up refunds and other devices).
  useEffect(() => {
    if (!hydrated || !billing.supported) return;
    let cancelled = false;
    const stop = billing.listen({
      onPurchased: (id) => {
        grant([id]);
        setBusy(null);
        setNotice({ tone: 'success', text: 'Unlocked. Thank you for your purchase!' });
      },
      onPending: () => {
        setBusy(null);
        setNotice({ tone: 'info', text: 'Your purchase is pending. It will unlock as soon as the payment goes through.' });
      },
      onError: (message, cancelledByUser) => {
        setBusy(null);
        if (!cancelledByUser) setNotice({ tone: 'error', text: message });
      },
    });
    billing
      .getProducts(PRODUCT_IDS)
      .then((list) => {
        if (cancelled) return;
        const next: Partial<Record<ProductId, string>> = {};
        list.forEach((p) => {
          if (isProductId(p.id)) next[p.id] = p.price;
        });
        setPrices(next);
      })
      .catch(() => undefined);
    billing
      .getOwned(PRODUCT_IDS)
      .then((ids) => {
        if (cancelled) return;
        const next = new Set(ids.filter(isProductId));
        setOwned(next);
        save(next);
      })
      // Offline or store unavailable: keep the cached unlocks.
      .catch(() => undefined);
    return () => {
      cancelled = true;
      stop();
    };
  }, [hydrated, billing, grant, save]);

  const buy = useCallback(
    async (id: ProductId) => {
      setNotice(null);
      setBusy(id);
      try {
        await billing.buy(id);
      } catch (e) {
        setBusy(null);
        setNotice({ tone: 'error', text: e instanceof Error ? e.message : 'The purchase did not go through.' });
      }
    },
    [billing],
  );

  const restore = useCallback(async () => {
    setNotice(null);
    setBusy('restore');
    try {
      const ids = await billing.restore(PRODUCT_IDS);
      grant(ids);
      setNotice(
        ids.length
          ? { tone: 'success', text: 'Your purchases have been restored.' }
          : { tone: 'info', text: 'No purchases were found for this Apple ID or Google account.' },
      );
    } catch (e) {
      setNotice({ tone: 'error', text: e instanceof Error ? e.message : 'Could not restore purchases.' });
    } finally {
      setBusy(null);
    }
  }, [billing, grant]);

  const value = useMemo<AccessContextValue>(() => {
    const effective: ReadonlySet<string> = devUnlockAll() ? new Set(PRODUCT_IDS) : owned;
    return {
      hydrated,
      storeSupported: billing.supported,
      owned: effective,
      prices,
      busy,
      notice,
      canOpen: (readingId) => canOpenReading(readingId, effective),
      hasAnyUnlock: hasAnyUnlock(effective),
      filterItems: (items) => accessibleItems(items, effective),
      buy,
      restore,
      clearNotice: () => setNotice(null),
    };
  }, [hydrated, billing.supported, owned, prices, busy, notice, buy, restore]);

  return <AccessContext.Provider value={value}>{children}</AccessContext.Provider>;
}

export function useAccess(): AccessContextValue {
  const ctx = useContext(AccessContext);
  if (!ctx) throw new Error('useAccess must be used inside <AccessProvider>');
  return ctx;
}
