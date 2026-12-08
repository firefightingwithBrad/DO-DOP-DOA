import { Image, StyleSheet } from 'react-native';

const LOGO = require('../../assets/branding/header-logo.png');

/** Small skull-in-helmet mark shown at the right of every screen header. Decorative only. */
export function HeaderLogo() {
  return (
    <Image
      testID="header-logo"
      source={LOGO}
      style={styles.logo}
      resizeMode="contain"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

const styles = StyleSheet.create({
  // Source is 142x192; keep that aspect so nothing is stretched.
  logo: { width: 24, height: 32, marginHorizontal: 12 },
});
