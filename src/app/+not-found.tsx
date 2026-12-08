import { router } from 'expo-router';

import { Button, EmptyState, Screen } from '@/ui/components';

export default function NotFound() {
  return (
    <Screen>
      <EmptyState title="Page not found" message="That screen does not exist.">
        <Button label="Go home" onPress={() => router.replace('/')} />
      </EmptyState>
    </Screen>
  );
}
