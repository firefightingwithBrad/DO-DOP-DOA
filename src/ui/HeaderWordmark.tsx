import { Image, StyleSheet } from 'react-native';

const WORDMARK = require('../../assets/branding/header-wordmark.png');

/** "First In Exam Prep" wordmark used as the Study page header title. */
export function HeaderWordmark() {
  return (
    <Image
      testID="header-wordmark"
      source={WORDMARK}
      style={styles.wordmark}
      resizeMode="contain"
      accessibilityRole="header"
      accessibilityLabel="First In Exam Prep"
    />
  );
}

const styles = StyleSheet.create({
  // Source is 564x72; keep that aspect so nothing is stretched.
  wordmark: { width: 172, height: 22 },
});
