-- D-105: review request sent, saved boats on the account, the sea forecast spot, boat calendar feeds. Additive only.
ALTER TABLE "RentalBooking" ADD COLUMN "reviewAskedAt" TIMESTAMP(3);
ALTER TABLE "RentalSettings" ADD COLUMN "seaLat" DOUBLE PRECISION, ADD COLUMN "seaLng" DOUBLE PRECISION;
ALTER TABLE "RentalBoat" ADD COLUMN "calendarToken" TEXT;
CREATE UNIQUE INDEX "RentalBoat_calendarToken_key" ON "RentalBoat"("calendarToken");

CREATE TABLE "SavedBoat" (
    "customerId" TEXT NOT NULL,
    "boatId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedBoat_pkey" PRIMARY KEY ("customerId","boatId")
);
CREATE INDEX "SavedBoat_boatId_idx" ON "SavedBoat"("boatId");
ALTER TABLE "SavedBoat" ADD CONSTRAINT "SavedBoat_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SavedBoat" ADD CONSTRAINT "SavedBoat_boatId_fkey" FOREIGN KEY ("boatId") REFERENCES "RentalBoat"("id") ON DELETE CASCADE ON UPDATE CASCADE;
