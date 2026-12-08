import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { View } from 'react-native';

import { atLocalTime, toDateKey, toTimeOfDay } from '@/lib/test-date';
import { colors } from '@/ui/theme';

import type { DateTimeFieldProps } from './DateTimeField.types';

/** Native date or time picker (SwiftUI / Jetpack Compose via @expo/ui). */
export function DateTimeField({ mode, value, onChange, minimumDate, accessibilityLabel, testID }: DateTimeFieldProps) {
  const today = toDateKey(new Date());
  const date = mode === 'date' ? atLocalTime(value || today) : atLocalTime(today, value || '19:00');
  return (
    <View accessible accessibilityLabel={accessibilityLabel}>
    <DateTimePicker
      testID={testID}
      mode={mode}
      display="compact"
      value={date}
      minimumDate={mode === 'date' && minimumDate ? atLocalTime(minimumDate) : undefined}
      accentColor={colors.gold}
      onValueChange={(_event, picked) => onChange(mode === 'date' ? toDateKey(picked) : toTimeOfDay(picked))}
    />
    </View>
  );
}
