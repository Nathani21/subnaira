import { type RefObject, useMemo, useRef, useState } from 'react';

import { SHARE_CHART_SIZE } from '@/components/share-card';
import { canSharePictures, type PictureView, sharePicture } from '@/data/share-picture';
import { useToday } from '@/hooks/use-today';
import { prepareShareImage, type ShareImage } from '@/lib/share-image';
import type { SavedData } from '@/lib/subscriptions';

/** What a screen needs to offer the bubbles as a picture. */
export interface ShareBubbles {
  /**
   * What to draw, or null when there's nothing to share: the data isn't loaded, nothing costs
   * anything, a dollar subscription still needs an exchange rate, or this is the web app.
   */
  image: ShareImage | null;
  /** Goes on the `ShareCard` that draws `image`. */
  cardRef: RefObject<PictureView | null>;
  /** True while the picture is being made and shared. */
  sharing: boolean;
  /** The last share's problem, or null. */
  error: string | null;
  share: () => Promise<void>;
}

/**
 * Prepares the picture of the bubbles and shares it.
 *
 * @param data - The saved data, or null while it isn't ready.
 */
export function useShareBubbles(data: SavedData | null): ShareBubbles {
  const today = useToday();
  const cardRef = useRef<PictureView>(null);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const image = useMemo((): ShareImage | null => {
    if (data === null || !canSharePictures) {
      return null;
    }
    try {
      return prepareShareImage(data, today, SHARE_CHART_SIZE, SHARE_CHART_SIZE);
    } catch {
      // The chart on the screen shows its own error for bad data.
      return null;
    }
  }, [data, today]);

  const share = async () => {
    if (cardRef.current === null) {
      return;
    }
    setSharing(true);
    setError(null);
    try {
      await sharePicture(cardRef.current);
    } catch (reason) {
      const detail = reason instanceof Error ? reason.message : 'unknown error';
      setError(`Couldn't share the picture (${detail}).`);
    }
    setSharing(false);
  };

  return { image, cardRef, sharing, error, share };
}
