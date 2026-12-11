import { Image, Platform, StyleSheet } from 'react-native';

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

// Match the other tabs' header titles. The navigation header uses 17pt on iOS, 20 on Android and
// 18 on web; Oswald capitals are ~0.81 of that. The wordmark's capitals are 60/72 of the image
// height, so an image as tall as the font size gives the same capital height.
const TITLE_SIZE = Platform.select({ ios: 17, android: 20, default: 18 });
const HEIGHT = Math.round(TITLE_SIZE * 0.81 * (72 / 60));

const styles = StyleSheet.create({
  // Source is 564x72; keep that aspect so nothing is stretched.
  // The 'p' descender would push the capitals above the other titles' line, so nudge it down.
  wordmark: { width: Math.round((HEIGHT * 564) / 72), height: HEIGHT, transform: [{ translateY: HEIGHT / 12 }] },
});
