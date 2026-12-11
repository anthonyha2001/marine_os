-- Website upgrade phase 5 (D-093): an optional "before" photo for a gallery item. Additive.
ALTER TABLE "WebsiteGalleryItem" ADD COLUMN "beforeImageId" TEXT;
