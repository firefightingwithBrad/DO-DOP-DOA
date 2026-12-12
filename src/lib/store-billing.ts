/**
 * App Store and Google Play billing through expo-iap (StoreKit 2 on iOS, Play Billing on Android).
 * There is no server: the stores keep the record of what each account owns, and the app asks them
 * on launch and when "Restore purchases" is tapped. All three products are non-consumable.
 */
import type { Purchase } from 'expo-iap';

import type { StoreBilling } from '@/lib/store-billing.types';

type ExpoIap = typeof import('expo-iap');

let iap: ExpoIap | null | undefined;
/** Loaded lazily so Expo Go (which has no billing module) still runs the rest of the app. */
function load(): ExpoIap | null {
  if (iap === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      iap = require('expo-iap') as ExpoIap;
    } catch {
      iap = null;
    }
  }
  return iap;
}

let connected: Promise<boolean> | null = null;

const isOwned = (p: Purchase) => p.purchaseState === 'purchased';

/** Google refunds purchases that aren't acknowledged within 3 days; iOS replays unfinished ones. */
async function finish(purchase: Purchase) {
  try {
    await load()?.finishTransaction({ purchase, isConsumable: false });
  } catch {
    // Already acknowledged, or the store is briefly unreachable: it will be retried on next launch.
  }
}

export const storeBilling: StoreBilling = {
  supported: true,

  connect() {
    if (!connected) {
      const mod = load();
      connected = mod
        ? mod.initConnection().then(
            (ok) => {
              // Try again next time if the store wasn't ready (e.g. no Play Store sign-in yet).
              if (ok === false) connected = null;
              return ok !== false;
            },
            () => {
              connected = null;
              return false;
            },
          )
        : Promise.resolve(false);
    }
    return connected;
  },

  async getProducts(ids) {
    const mod = load();
    if (!mod || !(await this.connect())) return [];
    const products = (await mod.fetchProducts({ skus: ids, type: 'in-app' })) ?? [];
    return products.map((p) => ({ id: p.id, price: p.displayPrice }));
  },

  async getOwned(ids) {
    const mod = load();
    if (!mod || !(await this.connect())) throw new Error('Store unavailable');
    const purchases = await mod.getAvailablePurchases();
    const owned = purchases.filter((p) => ids.includes(p.productId) && isOwned(p));
    await Promise.all(owned.filter((p) => !('isAcknowledgedAndroid' in p) || !p.isAcknowledgedAndroid).map(finish));
    return [...new Set(owned.map((p) => p.productId))];
  },

  async buy(productId) {
    const mod = load();
    if (!mod || !(await this.connect())) throw new Error('The store is not available right now. Check your connection and try again.');
    await mod.requestPurchase({
      request: { apple: { sku: productId }, google: { skus: [productId] } },
      type: 'in-app',
    });
  },

  async restore(ids) {
    const mod = load();
    if (!mod || !(await this.connect())) throw new Error('The store is not available right now. Check your connection and try again.');
    await mod.restorePurchases();
    return this.getOwned(ids);
  },

  listen({ onPurchased, onPending, onError }) {
    const mod = load();
    if (!mod) return () => undefined;
    const updated = mod.purchaseUpdatedListener(async (purchase) => {
      if (purchase.purchaseState === 'pending') {
        onPending(purchase.productId);
        return;
      }
      if (!isOwned(purchase)) return;
      await finish(purchase);
      onPurchased(purchase.productId);
    });
    const failed = mod.purchaseErrorListener((error) => {
      const cancelled = error.code === mod.ErrorCode.UserCancelled;
      if (error.code === mod.ErrorCode.AlreadyOwned) {
        onError('You already own this. Tap Restore purchases to unlock it on this device.', false);
        return;
      }
      onError(cancelled ? '' : error.message || 'The purchase did not go through.', cancelled);
    });
    return () => {
      updated.remove();
      failed.remove();
    };
  },
};
