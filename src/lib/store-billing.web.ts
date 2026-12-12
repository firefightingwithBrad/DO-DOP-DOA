import type { StoreBilling } from '@/lib/store-billing.types';

/** The web build can't take payments; unlocks are bought in the iPhone and Android apps. */
export const storeBilling: StoreBilling = {
  supported: false,
  connect: async () => false,
  getProducts: async () => [],
  getOwned: async () => [],
  buy: async () => {
    throw new Error('Purchases are available in the iPhone and Android apps.');
  },
  restore: async () => [],
  listen: () => () => undefined,
};
