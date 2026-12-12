/**
 * Paid unlocks: chapter 1 of every book is free on Study and Practice; everything else needs a
 * one-time in-app purchase. expo-iap is mocked in jest.setup.js.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { canOpenReading, FREE_READING_IDS, PRODUCT_IDS, productForReading } from '@/lib/access';
import { curriculum } from '@/lib/curriculum';
import { UNLOCKS_STORAGE_KEY } from '@/state/AccessProvider';

jest.mock('@/content/practice/reviewed.json', () => jest.requireActual('@/content/practice/__fixtures__/practice-fixtures.json'));

const none = new Set<string>();

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('what is free and what each unlock opens', () => {
  it('makes chapter 1 of every book free, and nothing else', () => {
    expect([...FREE_READING_IDS].sort()).toEqual(['ifsta-eff1-8e-ch01', 'ifsta-eff2-8e-ch01', 'ifsta-paad-4e-ch01']);
    const lockedForFree = curriculum.readings.filter((r) => !canOpenReading(r.id, none));
    expect(lockedForFree).toHaveLength(curriculum.readings.length - 3);
  });

  it('opens Firefighter I and II with the Firefighter unlock only', () => {
    const owned = new Set(['firefighter_unlock']);
    expect(canOpenReading('ifsta-eff1-8e-ch16', owned)).toBe(true);
    expect(canOpenReading('ifsta-eff2-8e-ch07', owned)).toBe(true);
    expect(canOpenReading('ifsta-paad-4e-ch02', owned)).toBe(false);
    expect(canOpenReading('co-cdl-2023-sec05', owned)).toBe(false);
  });

  it('opens Driver Operator, Pumper, Aerial and their CDL sections with the Driver Operator unlock', () => {
    const owned = new Set(['driver_operator_unlock']);
    const doReadings = curriculum.tracks.filter((t) => t.program === 'driver-operator').flatMap((t) => t.readingIds);
    expect(doReadings.every((id) => canOpenReading(id, owned))).toBe(true);
    expect(canOpenReading('ifsta-eff1-8e-ch02', owned)).toBe(false);
    expect(productForReading({ id: 'co-cdl-2023-sec11m' })).toBe('driver_operator_unlock');
  });

  it('opens everything with the Everything unlock', () => {
    const owned = new Set(['everything_unlock']);
    expect(curriculum.readings.every((r) => canOpenReading(r.id, owned))).toBe(true);
    expect(PRODUCT_IDS).toEqual(['everything_unlock', 'firefighter_unlock', 'driver_operator_unlock']);
  });
});

describe('free version screens', () => {
  async function openApp(url: string, ready: string | RegExp) {
    await renderRouter('src/app', { initialUrl: url });
    await screen.findByText(ready);
  }

  it('locks every reading but chapter 1 on a track', async () => {
    await openApp('/track/driver-operator', 'Driver Operator');
    expect(screen.getByTestId('toggle-ifsta-paad-4e-ch01')).toBeTruthy();
    expect(screen.getByTestId('locked-ifsta-paad-4e-ch02')).toBeTruthy();
    expect(screen.getByTestId('locked-co-cdl-2023-sec02')).toBeTruthy();
    expect(screen.getByText('4 of 5 readings locked')).toBeTruthy();
    await act(async () => fireEvent.press(screen.getByLabelText(/^Unlock IFSTA Chapter 2/)));
    expect(await screen.findByText('Unlock Driver Operator')).toBeTruthy();
    expect(screen.getByTestId('restore-purchases')).toBeTruthy();
  });

  it('shows a locked reading instead of its details', async () => {
    await openApp('/reading/ifsta-paad-4e-ch02', /Chapter 2/);
    expect(screen.getByTestId('reading-locked')).toBeTruthy();
    expect(screen.queryByTestId('toggle-complete')).toBeNull();
  });

  it('keeps practice to chapter 1 and offers the unlock', async () => {
    await openApp('/practice?trackId=driver-operator-pumper', 'Flashcards & quizzes');
    expect(screen.getByTestId('practice-locked')).toHaveTextContent(/4 practice items/);
    expect(screen.queryByText('Start quiz')).toBeNull();
  });

  it('locks Go Mode until something is unlocked', async () => {
    await openApp('/go', 'Hands-free');
    expect(await screen.findByTestId('go-mode-locked')).toBeTruthy();
    expect(screen.queryByTestId('go-mode-start')).toBeNull();
  });

  it('opens a book once its unlock is on the device', async () => {
    await AsyncStorage.setItem(UNLOCKS_STORAGE_KEY, JSON.stringify(['driver_operator_unlock']));
    await openApp('/track/driver-operator-pumper', 'Driver Operator Pumper');
    expect(screen.getByTestId('toggle-ifsta-paad-4e-ch02')).toBeTruthy();
    expect(screen.queryByTestId('track-unlock')).toBeNull();
  });
});
