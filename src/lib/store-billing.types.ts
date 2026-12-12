/** Store billing as the app uses it. Native builds use App Store / Google Play billing; the web build has none. */
export interface StoreProduct {
  id: string;
  /** Localized price from the store, e.g. "$19.99". */
  price: string;
}

export interface PurchaseEvents {
  /** A purchase went through (or was restored) and has been acknowledged with the store. */
  onPurchased: (productId: string) => void;
  /** Google Play: paid with a slow method (e.g. cash at a store); it unlocks once payment clears. */
  onPending: (productId: string) => void;
  onError: (message: string, cancelled: boolean) => void;
}

export interface StoreBilling {
  /** False on the web and in Expo Go, where store billing doesn't exist. */
  readonly supported: boolean;
  connect(): Promise<boolean>;
  getProducts(ids: string[]): Promise<StoreProduct[]>;
  /** Product ids the store says this account owns. Throws when the store can't be reached. */
  getOwned(ids: string[]): Promise<string[]>;
  /** Starts the store's purchase sheet. The result arrives through the listener. */
  buy(productId: string): Promise<void>;
  /** Asks the store to sync, then returns the owned product ids. */
  restore(ids: string[]): Promise<string[]>;
  listen(events: PurchaseEvents): () => void;
}
