import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { Colors } from '@/constants/theme';
import { RemindersProvider } from '@/hooks/use-reminders';
import { SavedDataProvider } from '@/hooks/use-saved-data';
import { SettingsProvider } from '@/hooks/use-settings';

/**
 * Root layout: the shared saved data, settings and notification planning; keyboard handling, theme,
 * status bar, and a Stack holding the tabs and modal screens.
 * The native splash screen (green ₦, set in app.json) hides by itself once the app is ready.
 */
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
    <SavedDataProvider>
      <SettingsProvider>
        {/* Inside both: plans notifications from the shared data and settings, whichever screen is open. */}
        <RemindersProvider>
          <KeyboardProvider>
            <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
              <StatusBar style="auto" />
              <Stack>
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="subscription" options={{ presentation: 'modal', title: 'Add subscription' }} />
              </Stack>
            </ThemeProvider>
          </KeyboardProvider>
        </RemindersProvider>
      </SettingsProvider>
    </SavedDataProvider>
  );
}