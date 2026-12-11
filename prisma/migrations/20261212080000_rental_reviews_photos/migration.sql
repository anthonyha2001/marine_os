-- D-103: more photos per rental boat, and customers' reviews of finished rentals. Additive only.
ALTER TABLE "RentalBoat" ADD COLUMN "photoIds" TEXT[] DEFAULT ARRAY[]::TEXT[];

CREATE TABLE "RentalReview" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "boatId" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "customerId" TEXT,
    "name" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "accuracy" INTEGER,
    "condition" INTEGER,
    "team" INTEGER,
    "text" TEXT,
    "tripDate" DATE NOT NULL,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "hiddenReason" TEXT,
    "reply" TEXT,
    "repliedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RentalReview_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RentalReview_bookingId_key" ON "RentalReview"("bookingId");
CREATE INDEX "RentalReview_boatId_hidden_idx" ON "RentalReview"("boatId", "hidden");
CREATE INDEX "RentalReview_companyId_createdAt_idx" ON "RentalReview"("companyId", "createdAt");

ALTER TABLE "RentalReview" ADD CONSTRAINT "RentalReview_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "RentalReview" ADD CONSTRAINT "RentalReview_boatId_fkey" FOREIGN KEY ("boatId") REFERENCES "RentalBoat"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RentalReview" ADD CONSTRAINT "RentalReview_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "RentalBooking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
