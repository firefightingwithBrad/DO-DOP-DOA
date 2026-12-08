import { createElement } from 'react';

import { colors, radius } from '@/ui/theme';

import type { DateTimeFieldProps } from './DateTimeField.types';

/** Browser date/time input; iPhone Safari shows its own wheel or calendar picker for these. */
export function DateTimeField({ mode, value, onChange, minimumDate, accessibilityLabel, testID }: DateTimeFieldProps) {
  return createElement('input', {
    type: mode,
    value,
    min: mode === 'date' ? minimumDate : undefined,
    'aria-label': accessibilityLabel,
    'data-testid': testID,
    onChange: (e: { target: { value: string } }) => {
      if (e.target.value) onChange(e.target.value);
    },
    style: {
      colorScheme: 'dark',
      backgroundColor: colors.surfaceRaised,
      color: colors.text,
      border: `1px solid ${colors.border}`,
      borderRadius: radius.sm,
      padding: '10px 12px',
      fontSize: 17,
      fontFamily: 'inherit',
      minHeight: 44,
      minWidth: 150,
      boxSizing: 'border-box',
    },
  });
}
