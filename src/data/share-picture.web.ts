/**
 * Browsers can't share pictures made in the app, so the web version has no Share button. This file
 * also keeps the capture library, which needs an extra package on web, out of the web app.
 */
export const canSharePictures = false;

export async function sharePicture(): Promise<void> {
  throw new Error('sharing pictures only works on a phone');
}
