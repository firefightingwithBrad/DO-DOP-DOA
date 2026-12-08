export interface DateTimeFieldProps {
  mode: 'date' | 'time';
  /** YYYY-MM-DD for dates, HH:MM for times; empty when unset. */
  value: string;
  onChange: (value: string) => void;
  /** Earliest selectable day, YYYY-MM-DD. */
  minimumDate?: string;
  accessibilityLabel: string;
  testID?: string;
}
