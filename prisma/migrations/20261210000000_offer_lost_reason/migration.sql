-- Why an offer was lost (Odoo-style lost reasons). Nullable, no data change.
ALTER TABLE "Offer" ADD COLUMN "lostReason" TEXT;
