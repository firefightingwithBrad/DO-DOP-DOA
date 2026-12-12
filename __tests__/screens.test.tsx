/**
 * Screen-level tests that drive the real routes in src/app.
 * Practice content is swapped for the test fixtures (which include draft, in-review and
 * retired items) to prove the screens only ever show reviewed items.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';

jest.mock('@/content/practice/reviewed.json', () => jest.requireActual('@/content/practice/__fixtures__/practice-fixtures.json'));
jest.mock('@/content/practice/memory-aids.json', () => ({
  'fixture-q-ch02': '[TEST FIXTURE] Aid for question 1',
  'fixture-card-sec05': '[TEST FIXTURE] Aid for card B',
}));

const APP_DIR = 'src/app';

beforeEach(async () => {
  await AsyncStorage.clear();
  // These tests cover the full app; locked (free-tier) behavior is tested in unlocks.test.tsx.
  await AsyncStorage.setItem('first-in.unlocks.v1', JSON.stringify(['everything_unlock']));
});

async function openApp(initialUrl: string, readyText: string | RegExp) {
  const result = await renderRouter(APP_DIR, { initialUrl });
  await screen.findByText(readyText);
  return result;
}

test('home shows each track under its program with its own totals', async () => {
  await openApp('/', 'Your reading');
  expect(screen.getByTestId('program-driver-operator')).toBeTruthy();
  expect(screen.getByTestId('program-firefighter')).toBeTruthy();
  expect(screen.getByLabelText('Firefighter I, 0 of 16 readings complete')).toBeTruthy();
  expect(screen.getByLabelText('Firefighter II, 0 of 7 readings complete')).toBeTruthy();
  expect(screen.getByLabelText('Driver Operator, 0 of 5 readings complete')).toBeTruthy();
  expect(screen.getByLabelText('Driver Operator Pumper, 0 of 16 readings complete')).toBeTruthy();
  expect(screen.getByLabelText('Driver Operator Aerial, 0 of 8 readings complete')).toBeTruthy();
  expect(screen.queryByText(/tender/i)).toBeNull();
});

test('marking a shared reading on one track updates the others, and unmarking reverts them', async () => {
  await openApp('/track/driver-operator', '0 of 5 readings complete');
  expect(screen.getByText('IFSTA reading list')).toBeTruthy();
  expect(screen.getByText('Pumping and Aerial Apparatus Driver/Operator Handbook · 4th Edition')).toBeTruthy();
  expect(screen.getByText('Commercial Driver’s License Manual · 2023 Printing')).toBeTruthy();

  await act(async () => fireEvent.press(screen.getByTestId('toggle-co-cdl-2023-sec02')));
  expect(screen.getByText('1 of 5 readings complete')).toBeTruthy();

  const { router: r } = jest.requireActual('expo-router');
  await act(async () => r.replace('/track/driver-operator-aerial'));
  expect(await screen.findByText('1 of 8 readings complete')).toBeTruthy();

  await act(async () => fireEvent.press(screen.getByTestId('toggle-co-cdl-2023-sec02')));
  expect(screen.getByText('0 of 8 readings complete')).toBeTruthy();
  await act(async () => r.replace('/track/driver-operator-pumper'));
  expect(await screen.findByText('0 of 16 readings complete')).toBeTruthy();
});

test('reading detail saves a private note and Continue Studying resumes it', async () => {
  const { router: r } = jest.requireActual('expo-router');
  await openApp('/reading/co-cdl-2023-sec05?trackId=driver-operator-aerial', 'Section 5: Air Brakes');
  expect(screen.getByText('Driver Operator Pumper')).toBeTruthy();
  expect(screen.getByText('Driver Operator Aerial')).toBeTruthy();
  expect(screen.getByText(/No authorized link is attached/)).toBeTruthy();

  await act(async () => fireEvent.changeText(screen.getByTestId('note-input'), 'Check governor'));
  await act(async () => fireEvent.press(screen.getByText('Save note')));
  expect(screen.queryByText('Unsaved changes')).toBeNull();

  await act(async () => r.replace('/'));
  const resume = await screen.findByLabelText('Continue studying: CDL Manual Section 5: Air Brakes');
  await act(async () => fireEvent.press(resume));
  expect(await screen.findByDisplayValue('Check governor')).toBeTruthy();
});

test('practice hides unreviewed fixtures, filters by track, and scores a quiz', async () => {
  await openApp('/practice', 'Flashcards & quizzes');
  // 5 reviewed fixtures: 2 cards, 3 questions. Draft/in-review/retired are hidden.
  expect(screen.getByTestId('practice-counts')).toHaveTextContent('2 flashcards · 3 quiz questions');

  await act(async () => fireEvent.press(screen.getByText('Pumper')));
  expect(screen.getByTestId('practice-counts')).toHaveTextContent('2 flashcards · 2 quiz questions');

  await act(async () => fireEvent.press(screen.getByText('Start quiz')));
  await screen.findByText('[TEST FIXTURE] Question 1');
  await act(async () => fireEvent.press(screen.getByTestId('choice-a')));
  expect(screen.getByTestId('answer-feedback')).toHaveTextContent('Not quite');
  expect(screen.getByTestId('memory-aid')).toHaveTextContent(/Aid for question 1/);
  await act(async () => fireEvent.press(screen.getByTestId('bookmark-toggle')));
  await act(async () => fireEvent.press(screen.getByText('Next question')));

  await screen.findByText('[TEST FIXTURE] Question 3');
  await act(async () => fireEvent.press(screen.getByTestId('choice-a')));
  expect(screen.getByTestId('answer-feedback')).toHaveTextContent('Correct');
  expect(screen.queryByTestId('memory-aid')).toBeNull();
  await act(async () => fireEvent.press(screen.getByText('See results')));

  expect(await screen.findByTestId('score')).toHaveTextContent('1 of 2 correct');
  expect(screen.getByText('Missed questions (1)')).toBeTruthy();
  expect(screen.getByText('[TEST FIXTURE] Question 1')).toBeTruthy();
  expect(screen.getByText('[TEST FIXTURE] Aid for question 1')).toBeTruthy();
});

test('flashcards flip, and the Driver Operator empty state shows when a reading has no reviewed items', async () => {
  await openApp('/practice?trackId=driver-operator-aerial', 'Flashcards & quizzes');
  await act(async () => fireEvent.press(screen.getByText('Start flashcards')));
  const card = await screen.findByTestId('flashcard');
  expect(card).toHaveTextContent(/Card B front/);
  expect(screen.queryByTestId('memory-aid')).toBeNull();
  await act(async () => fireEvent.press(card));
  expect(screen.getByTestId('flashcard')).toHaveTextContent(/Card B back/);
  expect(screen.getByTestId('memory-aid')).toHaveTextContent(/Aid for card B/);

  const { router: r } = jest.requireActual('expo-router');
  await act(async () => r.replace('/practice?trackId=driver-operator&readingId=ifsta-paad-4e-ch01'));
  expect(await screen.findByText('No reviewed practice yet')).toBeTruthy();
});

test('Go Mode plays random reviewed questions from the chosen test path', async () => {
  const Speech = jest.requireMock('expo-speech') as { speak: jest.Mock };
  Speech.speak.mockClear();
  await openApp('/go', 'Pick a test path to start.');
  await act(async () => fireEvent.press(screen.getByText('Pumper')));
  // Fixtures: 2 reviewed questions and 2 reviewed flashcards on the Pumper track (drafts excluded).
  expect(screen.getByTestId('go-mode-counts')).toHaveTextContent('2 questions · 2 flashcards in random order');

  // Device voices: the Premium voice is picked by default, novelty voices are hidden.
  expect(await screen.findByLabelText('Ava, Premium · US')).toHaveProp('accessibilityState', { checked: true });
  expect(screen.queryByText('Bubbles')).toBeNull();
  await act(async () => fireEvent.press(screen.getByTestId('voice-com.apple.voice.compact.en-US.Samantha')));
  expect(Speech.speak).toHaveBeenLastCalledWith(expect.stringContaining('Go Mode voice'), expect.objectContaining({ voice: 'com.apple.voice.compact.en-US.Samantha' }));
  Speech.speak.mockClear();

  await act(async () => fireEvent.press(screen.getByTestId('go-mode-start')));
  await screen.findByTestId('go-phase');
  await waitFor(() => expect(Speech.speak).toHaveBeenCalled());
  expect(Speech.speak).toHaveBeenCalledWith(
    'Go Mode. Driver Operator Pumper. Here is your first question.',
    expect.objectContaining({ voice: 'com.apple.voice.compact.en-US.Samantha' }),
  );

  // Finish the intro: the first question is read aloud and shown in large type.
  await act(async () => Speech.speak.mock.calls[0][1].onDone());
  expect(screen.getByTestId('go-phase')).toHaveTextContent('Listen');
  expect(screen.getByTestId('go-count')).toHaveTextContent('Question 1');

  await act(async () => fireEvent.press(screen.getByTestId('go-play-pause')));
  expect(screen.getByTestId('go-phase')).toHaveTextContent('Paused');
  await act(async () => fireEvent.press(screen.getByTestId('go-reveal')));
  expect(screen.getByTestId('go-phase')).toHaveTextContent('Answer');
  expect(screen.getByTestId('go-answer')).toBeTruthy();
});

test('Go Mode explains how to get natural voices when only basic ones are installed', async () => {
  const Speech = jest.requireMock('expo-speech') as { getAvailableVoicesAsync: jest.Mock };
  Speech.getAvailableVoicesAsync.mockResolvedValueOnce([
    { identifier: 'com.apple.voice.compact.en-US.Samantha', name: 'Samantha', quality: 'Default', language: 'en-US' },
  ]);
  await openApp('/go', 'Pick a test path to start.');
  expect(await screen.findByText('Make Go Mode sound more human')).toBeTruthy();
  expect(screen.getByText(/Spoken Content > Voices > English/)).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByText('Hide tip')));
  expect(screen.getByTestId('voice-tip-open')).toBeTruthy();
});

test.each(['/', '/practice', '/go', '/track/driver-operator', '/test-date'])(
  'the First In Exam Prep logo sits at the bottom of %s',
  async (url) => {
    await renderRouter(APP_DIR, { initialUrl: url });
    const footer = await screen.findByTestId('footer-logo');
    expect(within(footer).getByLabelText('First In Exam Prep')).toBeTruthy();
  },
);

test('a missed quiz question shows up in weak spots and can be reviewed', async () => {
  await openApp('/practice?trackId=driver-operator', 'Flashcards & quizzes');
  expect(screen.getByText(/Questions you miss in quizzes will show up here/)).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByText('Start quiz')));
  await screen.findByTestId('question-position');
  await act(async () => fireEvent.press(screen.getByTestId('choice-a'))); // wrong (answer is b)
  await act(async () => fireEvent.press(screen.getByText('See results')));
  await screen.findByTestId('score');

  await act(async () => fireEvent.press(screen.getByText('Back to practice')));
  expect(await screen.findByTestId('weak-spot-count')).toHaveTextContent("1 question you\u2019ve missed most");
  await act(async () => fireEvent.press(screen.getByText('Review weak spots')));
  // Back to practice clears the track filter, so this is the all-tracks weak-spot list.
  expect(await screen.findByText('Weak spots')).toBeTruthy();
  expect(screen.getByTestId('question-position')).toHaveTextContent('Question 1 of 1');
});

test('the Study page header shows the First In Exam Prep wordmark image, not plain text', async () => {
  await openApp('/', 'Your reading');
  expect(screen.getByTestId('header-wordmark')).toBeTruthy();
  expect(screen.queryByText('First In Exam Prep')).toBeNull();
});
