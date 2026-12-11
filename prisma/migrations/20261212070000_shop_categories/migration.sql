-- Website upgrade phase 8 (D-096): an optional shop category for a product on the website. Additive.
ALTER TABLE "WebsiteListing" ADD COLUMN "category" TEXT;
