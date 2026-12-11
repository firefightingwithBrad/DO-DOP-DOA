import { Tabs } from 'expo-router';

import { Icon } from '@/ui/components';
import { HeaderLogo } from '@/ui/HeaderLogo';
import { HeaderWordmark } from '@/ui/HeaderWordmark';
import { colors, fonts } from '@/ui/theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerRight: () => <HeaderLogo />,
        headerTitleStyle: { fontFamily: fonts.heading, textTransform: 'uppercase', letterSpacing: 0.5 },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.gold,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' },
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Study',
          headerTitle: () => <HeaderWordmark />,
          tabBarIcon: ({ color }) => <Icon name={{ ios: 'book.fill', android: 'menu_book', web: 'menu_book' }} color={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="practice"
        options={{
          title: 'Practice',
          tabBarIcon: ({ color }) => <Icon name={{ ios: 'rectangle.stack.fill', android: 'style', web: 'style' }} color={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="go"
        options={{
          title: 'Go Mode',
          tabBarIcon: ({ color }) => <Icon name={{ ios: 'headphones', android: 'headphones', web: 'headphones' }} color={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="progress"
        options={{
          title: 'Progress',
          tabBarIcon: ({ color }) => <Icon name={{ ios: 'chart.bar.fill', android: 'bar_chart', web: 'bar_chart' }} color={color} size={24} />,
        }}
      />
    </Tabs>
  );
}
