import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PulseProvider } from '../context/PulseContext';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <PulseProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="login" />
          <Stack.Screen name="home" />
          <Stack.Screen name="call" options={{ gestureEnabled: false }} />
        </Stack>
      </PulseProvider>
    </SafeAreaProvider>
  );
}
