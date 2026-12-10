import { useEffect, useState } from 'react';
import { fetchJetPhotos } from '../api';
import type { JetPhotoImage } from '../model/aftn';

/** Photos of a registration. An answer for an earlier registration is ignored. */
export default function usePlanePhotos(registration?: string): { photos: JetPhotoImage[]; loading: boolean } {
  const [photos, setPhotos] = useState<JetPhotoImage[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setPhotos([]);
    setLoading(!!registration);

    if (registration) {
      fetchJetPhotos(registration)
        .then((images) => {
          if (active) setPhotos(images);
        })
        .catch((err) => console.warn('Failed to fetch photos', err))
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    return () => {
      active = false;
    };
  }, [registration]);

  return { photos, loading };
}
