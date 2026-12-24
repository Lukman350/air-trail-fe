import { useState } from 'react';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/shared/ui/carousel';
import { Skeleton } from '@/shared/ui/skeleton';
import { t } from '@/shared/lib/i18n';
import { cn } from '@/shared/lib/cn';
import type { JetPhotoImage } from '../model/aftn';

/** A photo with a skeleton until it has loaded. */
function Photo({ src, alt }: { src: string; alt: string }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <>
      {!loaded && <Skeleton className="absolute inset-0 rounded-none" />}
      <img
        src={src}
        loading="lazy"
        alt={alt}
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
        className={cn('w-full h-[200px] object-cover transition-opacity', !loaded && 'opacity-0')}
      />
    </>
  );
}

interface PhotoCarouselProps {
  registration?: string;
  photos: JetPhotoImage[];
  loading: boolean;
}

/** Photos of the aircraft from JetPhotos, with credits. */
export default function PhotoCarousel({ registration, photos, loading }: PhotoCarouselProps) {
  return (
    <Carousel className="w-full relative">
      <CarouselContent className="m-0">
        {loading ? (
          <Skeleton className="h-[200px] w-full rounded-none" />
        ) : photos.length > 0 ? (
          photos.map((image) => (
            <CarouselItem key={image.Image} className="relative h-[200px] m-0 p-0">
              <div className="relative">
                <Photo src={image.Image} alt={t('Photo of {registration}', { registration: registration ?? '' })} />
                <div className="flex justify-between items-center w-full absolute bottom-2 px-2 bg-gradient-to-r from-slate-900 to-slate-100/0">
                  <p className="text-white font-light text-xs truncate w-full">&copy; {image.Photographer}</p>
                  <p className="text-white font-light text-xs truncate w-full">{image.Location}</p>
                </div>
              </div>
            </CarouselItem>
          ))
        ) : (
          <CarouselItem className="h-[200px] flex items-center justify-center m-0 p-0">
            <img src="/assets/images/default-photo.jpg" alt="" />
            <p className="absolute bottom-4 text-sm text-muted-foreground">{t('No photos of this aircraft')}</p>
          </CarouselItem>
        )}
      </CarouselContent>
      {photos.length > 0 && (
        <>
          <CarouselPrevious className="absolute left-2 top-1/2 bottom-1/2" />
          <CarouselNext className="absolute right-2 top-1/2 bottom-1/2" />
        </>
      )}
    </Carousel>
  );
}
