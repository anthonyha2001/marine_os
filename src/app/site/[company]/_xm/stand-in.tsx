import type { Photo } from "./photos";

/**
 * A stand-in photograph (D-089): WebP at the sizes the layout needs, and on a phone held upright a 3:4 crop of
 * its middle, which is all that shows there anyway. The <img> keeps its class, so the page's scenes and styles
 * reach it as before.
 */
export function StandIn({ photo, className, sizes, alt, priority = false, lazy = !priority, fullScreen = false }: { photo: Photo; className?: string; sizes: string; alt?: string; priority?: boolean; lazy?: boolean; fullScreen?: boolean }) {
  // only a photo filling a tall screen may use the 3:4 crop: in a card it would cut the picture differently
  return (
    <picture>
      {fullScreen && photo.portrait && <source media="(orientation: portrait)" srcSet={photo.portrait} sizes="90vh" type="image/webp" />}
      <img src={photo.src} srcSet={photo.srcSet} sizes={sizes} alt={alt ?? photo.alt} className={className} loading={lazy ? "lazy" : "eager"} decoding="async" fetchPriority={priority ? "high" : undefined} />
    </picture>
  );
}
