import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import 'react-native-reanimated';

import { FloatingFabs } from '@/components/floating-fabs';
import { Sidebar } from '@/components/sidebar';
import { AuthProvider, useAuth } from '@/contexts/auth-context';
import { CartProvider } from '@/contexts/cart-context';
import { SidebarProvider } from '@/contexts/sidebar-context';
import { useColorScheme } from '@/hooks/use-color-scheme';

function RootNavigator() {
  const { isLoading, user } = useAuth();
  const colorScheme = useColorScheme();
  const segments = useSegments();

  // Don't show FABs in new-order flow or bill creation
  const suppressFabs = segments.some(s => s === 'new-order');

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <View style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="login" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="new-order" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="bill" />
          <Stack.Screen name="return/[id]" />
          <Stack.Screen name="purchase" />
          <Stack.Screen name="eod" />
          <Stack.Screen name="ledger/[type]/[id]" />
          <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
        </Stack>
        {user && <Sidebar />}
        {user && !suppressFabs && <FloatingFabs />}
      </View>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <CartProvider>
        <SidebarProvider>
          <RootNavigator />
        </SidebarProvider>
      </CartProvider>
    </AuthProvider>
  );
}

