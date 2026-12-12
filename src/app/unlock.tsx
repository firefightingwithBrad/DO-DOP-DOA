import { Stack, useLocalSearchParams } from 'expo-router';
import { Platform, View } from 'react-native';

import { getUnlockProduct, isProductId, UNLOCK_PRODUCTS, unlockedPrograms, type UnlockProduct } from '@/lib/access';
import { useAccess } from '@/state/AccessProvider';
import { Body, Button, Card, Eyebrow, Heading, Screen, shared, Tag } from '@/ui/components';
import { colors } from '@/ui/theme';

/** Owned outright, or covered by what's already owned (e.g. Everything covers both, both cover Everything). */
function status(product: UnlockProduct, owned: ReadonlySet<string>): 'owned' | 'included' | 'available' {
  if (owned.has(product.id)) return 'owned';
  const programs = unlockedPrograms(owned);
  return product.programs.every((p) => programs.has(p)) ? 'included' : 'available';
}

function ProductCard({ product, highlighted }: { product: UnlockProduct; highlighted: boolean }) {
  const { owned, prices, busy, buy, storeSupported } = useAccess();
  const state = status(product, owned);
  const price = prices[product.id];
  return (
    <Card accent={highlighted ? colors.gold : product.id === 'everything_unlock' ? colors.red : undefined}>
      <View style={[shared.row, { justifyContent: 'space-between' }]}>
        <Heading size="md" style={{ flex: 1 }}>
          {product.name}
        </Heading>
        {state === 'owned' ? <Tag label="Unlocked" tone="success" /> : null}
        {state === 'included' ? <Tag label="Included" tone="success" /> : null}
        {state === 'available' && product.id === 'everything_unlock' ? <Tag label="Best value" tone="red" /> : null}
      </View>
      <Body muted>{product.summary}</Body>
      {state === 'available' && storeSupported ? (
        <Button
          testID={`buy-${product.id}`}
          label={busy === product.id ? 'Opening store…' : price ? `Unlock for ${price}` : 'Unlock'}
          variant={highlighted || product.id === 'everything_unlock' ? 'primary' : 'secondary'}
          disabled={busy !== null}
          onPress={() => buy(product.id)}
        />
      ) : null}
    </Card>
  );
}

export default function UnlockScreen() {
  const params = useLocalSearchParams<{ product?: string }>();
  const { storeSupported, busy, notice, restore } = useAccess();
  const highlight = params.product && isProductId(params.product) ? params.product : undefined;
  const store = Platform.OS === 'ios' ? 'Apple ID' : 'Google Play account';

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Unlock' }} />
      <View style={shared.gapSm}>
        <Eyebrow>One-time purchase · no subscription</Eyebrow>
        <Heading size="xl">{highlight ? `Unlock ${getUnlockProduct(highlight).name}` : 'Unlock every chapter'}</Heading>
        <Body muted>
          Chapter 1 of every book is free to study and practice. Unlock the rest of the chapters, every practice question, and Go Mode.
        </Body>
      </View>

      {!storeSupported ? (
        <Card accent={colors.gold}>
          <Body testID="unlock-web-notice" style={{ fontWeight: '700' }}>Unlocks are sold in the First In Exam Prep app.</Body>
          <Body muted>
            Get the app for iPhone from the App Store or for Android from Google Play, then unlock from there. Your purchase also works on
            your other phones and tablets signed in to the same store account.
          </Body>
        </Card>
      ) : null}

      {notice ? (
        <Card accent={notice.tone === 'error' ? colors.red : notice.tone === 'success' ? colors.success : colors.gold}>
          <Body testID="unlock-notice">{notice.text}</Body>
        </Card>
      ) : null}

      {UNLOCK_PRODUCTS.map((p) => (
        <ProductCard key={p.id} product={p} highlighted={p.id === highlight} />
      ))}

      {storeSupported ? (
        <>
          <Button
            testID="restore-purchases"
            label={busy === 'restore' ? 'Restoring…' : 'Restore purchases'}
            variant="ghost"
            disabled={busy !== null}
            onPress={restore}
          />
          <Body muted style={[shared.small, { color: colors.textFaint }]}>
            Payment is charged to your {store}. Each unlock is a one-time purchase that you keep, with nothing to renew. Bought it on
            another device? Tap Restore purchases.
          </Body>
        </>
      ) : null}
    </Screen>
  );
}
