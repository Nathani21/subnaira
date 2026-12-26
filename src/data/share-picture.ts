import { shareAsync } from 'expo-sharing';
import type { ComponentRef } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** A view on screen: what a `<View>`'s ref holds. (`View` itself is the component, not what's drawn.) */
export type PictureView = ComponentRef<typeof View>;

/** Whether this device can share pictures. The web version of this file says no. */
export const canSharePictures = true;

/**
 * Turns a view into a PNG and opens the phone's share menu with it. The file is made on the phone,
 * in the app's temporary folder; it goes nowhere until the user picks where to send it.
 *
 * @param view - The view to turn into a picture. Needs `collapsable={false}`, or Android may skip it.
 * @throws Error if the picture can't be made or the share menu can't be opened.
 */
export async function sharePicture(view: PictureView): Promise<void> {
  const file = await captureRef(view, { format: 'png', result: 'tmpfile' });
  // Android gives a file:// address, iPhones a plain path.
  const url = file.startsWith('file://') ? file : `file://${file}`;
  await shareAsync(url, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share your bubbles' });
}
