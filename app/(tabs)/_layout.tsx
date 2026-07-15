import { Redirect, Tabs } from 'expo-router';
import React from 'react';

import { useAuth } from '@/contexts/auth-context';

export default function TabLayout() {
  const { user } = useAuth();

  if (!user) {
    return <Redirect href="/login" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { display: 'none' },
      }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="pos" />
      <Tabs.Screen name="inventory" />
      <Tabs.Screen name="ledger" />
      <Tabs.Screen name="reports" />
      <Tabs.Screen name="settings" />
      <Tabs.Screen name="explore" options={{ href: null }} />
    </Tabs>
  );
}

