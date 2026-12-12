/**
 * Buying and restoring unlocks through App Store / Google Play billing (expo-iap is mocked in jest.setup.js).
 */
import { act, renderHook, waitFor } from '@testing-library/react-native';
import * as iap from 'expo-iap';
import type { ReactNode } from 'react';

import { AccessProvider, UNLOCKS_STORAGE_KEY, useAccess } from '@/state/AccessProvider';
import { createMemoryStorage, type KeyValueStorage } from '@/state/storage';

const mocked = iap as jest.Mocked<typeof iap>;

async function mount(storage: KeyValueStorage = createMemoryStorage()) {
  const wrapper = ({ children }: { children: ReactNode }) => <AccessProvider storage={storage}>{children}</AccessProvider>;
  const hook = await renderHook(() => useAccess(), { wrapper });
  await waitFor(() => expect(mocked.getAvailablePurchases).toHaveBeenCalled());
  return hook;
}
const owned = (r: { current: ReturnType<typeof useAccess> }) => [...r.current.owned].sort();

beforeEach(() => {
  jest.clearAllMocks();
  mocked.initConnection.mockResolvedValue(true as never);
  mocked.fetchProducts.mockResolvedValue([{ id: 'firefighter_unlock', displayPrice: '$19.99' }] as never);
  mocked.getAvailablePurchases.mockResolvedValue([] as never);
});

it('shows store prices, then unlocks, acknowledges and saves a completed purchase', async () => {
  const storage = createMemoryStorage();
  const { result } = await mount(storage);
  await waitFor(() => expect(result.current.prices.firefighter_unlock).toBe('$19.99'));

  await act(async () => result.current.buy('firefighter_unlock'));
  expect(mocked.requestPurchase).toHaveBeenCalledWith({
    request: { apple: { sku: 'firefighter_unlock' }, google: { skus: ['firefighter_unlock'] } },
    type: 'in-app',
  });

  const onUpdate = mocked.purchaseUpdatedListener.mock.calls[0][0];
  const purchase = { productId: 'firefighter_unlock', purchaseState: 'purchased' } as never;
  await act(async () => onUpdate(purchase));
  expect(mocked.finishTransaction).toHaveBeenCalledWith({ purchase, isConsumable: false });
  expect(owned(result)).toEqual(['firefighter_unlock']);
  expect(result.current.canOpen('ifsta-eff2-8e-ch03')).toBe(true);
  expect(result.current.canOpen('ifsta-paad-4e-ch03')).toBe(false);
  expect(JSON.parse(storage.data[UNLOCKS_STORAGE_KEY])).toEqual(['firefighter_unlock']);
});

it('waits on a pending purchase instead of unlocking it', async () => {
  const { result } = await mount();
  const onUpdate = mocked.purchaseUpdatedListener.mock.calls[0][0];
  await act(async () => onUpdate({ productId: 'firefighter_unlock', purchaseState: 'pending' } as never));
  expect(owned(result)).toEqual([]);
  expect(result.current.notice?.text).toMatch(/pending/);
  expect(mocked.finishTransaction).not.toHaveBeenCalled();
});

it('says nothing when the buyer cancels the store sheet', async () => {
  const { result } = await mount();
  const onError = mocked.purchaseErrorListener.mock.calls[0][0];
  await act(async () => onError({ code: 'user-cancelled', message: 'cancelled' } as never));
  expect(result.current.notice).toBeNull();
  expect(result.current.busy).toBeNull();
});

it('restores purchases from the store account', async () => {
  const { result } = await mount();
  mocked.getAvailablePurchases.mockResolvedValue([
    { productId: 'everything_unlock', purchaseState: 'purchased', isAcknowledgedAndroid: true },
  ] as never);
  await act(async () => result.current.restore());
  expect(mocked.restorePurchases).toHaveBeenCalled();
  expect(owned(result)).toEqual(['everything_unlock']);
  expect(result.current.notice?.text).toBe('Your purchases have been restored.');
});

it('acknowledges an unacknowledged Google Play purchase found on launch', async () => {
  const purchase = { productId: 'driver_operator_unlock', purchaseState: 'purchased', isAcknowledgedAndroid: false };
  mocked.getAvailablePurchases.mockResolvedValue([purchase] as never);
  const { result } = await mount();
  await waitFor(() => expect(owned(result)).toEqual(['driver_operator_unlock']));
  expect(mocked.finishTransaction).toHaveBeenCalledWith({ purchase, isConsumable: false });
});

it('keeps cached unlocks offline, and drops refunded ones once the store answers', async () => {
  const cached = { [UNLOCKS_STORAGE_KEY]: JSON.stringify(['driver_operator_unlock']) };
  mocked.getAvailablePurchases.mockRejectedValueOnce(new Error('offline'));
  const offline = await mount(createMemoryStorage(cached));
  await waitFor(() => expect(offline.result.current.hydrated).toBe(true));
  expect(owned(offline.result)).toEqual(['driver_operator_unlock']);
  await offline.unmount();

  const online = await mount(createMemoryStorage(cached));
  await waitFor(() => expect(owned(online.result)).toEqual([]));
});
