import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { Colors } from '@/constants/theme';

SplashScreen.preventAutoHideAsync();

/** Root layout: keyboard handling, theme, splash overlay, and a Stack holding the tabs and modal screens. */
export default function RootLayout() {
  const colorScheme = useColorScheme();
  const background = Colors[colorScheme === 'dark' ? 'dark' : 'light'].background;

  // The root view sits behind every screen (e.g. under the status bar). Match it to the theme,
  // otherwise its default white shows through as a strip at the top.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(background).catch((error: unknown) => {
      console.warn(`Couldn't set the background colour (${error instanceof Error ? error.message : error}).`);
    });
  }, [background]);

  return (
    <KeyboardProvider>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <StatusBar style="auto" />
        <AnimatedSplashOverlay />
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="subscription" options={{ presentation: 'modal', title: 'Add subscription' }} />
        </Stack>
      </ThemeProvider>
    </KeyboardProvider>
  );
}