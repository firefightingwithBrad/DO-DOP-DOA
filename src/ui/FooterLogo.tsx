import { Image, StyleSheet, View } from 'react-native';

const LOGO = require('../../assets/branding/footer-logo.png');

/**
 * Small "First In Exam Prep" mark shown at the bottom of every screen. It sits at the end of
 * the scrolling content (not pinned), so it never covers content or the tab bar.
 */
export function FooterLogo({ compact = false }: { compact?: boolean }) {
  return (
    <View style={[styles.wrap, compact && styles.compact]} testID="footer-logo">
      <Image
        source={LOGO}
        style={styles.logo}
        resizeMode="contain"
        accessibilityRole="image"
        accessibilityLabel="First In Exam Prep"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingTop: 24 },
  compact: { paddingTop: 0 },
  // Source is 282x120; keep that aspect so nothing is stretched.
  logo: { width: 80, height: 34, opacity: 0.9 },
});
