-- Customer app stages 3-5 (D-091): trip info, check-in, ID photos, notifications. Additive only.
ALTER TABLE "RentalSettings" ADD COLUMN "meetingPoint" TEXT;
ALTER TABLE "RentalSettings" ADD COLUMN "mapQuery" TEXT;
ALTER TABLE "RentalSettings" ADD COLUMN "cancelRules" TEXT;
ALTER TABLE "RentalSettings" ADD COLUMN "whatToBring" TEXT;
ALTER TABLE "RentalSettings" ADD COLUMN "signAhead" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "RentalSettings" ADD COLUMN "askIdPhoto" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "RentalSettings" ADD COLUMN "reminderHour" INTEGER NOT NULL DEFAULT 18;

ALTER TABLE "RentalBooking" ADD COLUMN "checkinAt" TIMESTAMP(3);
ALTER TABLE "RentalBooking" ADD COLUMN "guests" INTEGER;
ALTER TABLE "RentalBooking" ADD COLUMN "dayContact" TEXT;
ALTER TABLE "RentalBooking" ADD COLUMN "preSignature" TEXT;
ALTER TABLE "RentalBooking" ADD COLUMN "preSignedBy" TEXT;
ALTER TABLE "RentalBooking" ADD COLUMN "preSignedAt" TIMESTAMP(3);
ALTER TABLE "RentalBooking" ADD COLUMN "reminderSentAt" TIMESTAMP(3);

CREATE TABLE "RentalIdPhoto" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RentalIdPhoto_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "RentalIdPhoto_bookingId_idx" ON "RentalIdPhoto"("bookingId");
ALTER TABLE "RentalIdPhoto" ADD CONSTRAINT "RentalIdPhoto_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "RentalBooking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "PushSubscription" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "topics" TEXT[] DEFAULT ARRAY['trips', 'boat', 'messages']::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");
CREATE INDEX "PushSubscription_customerId_idx" ON "PushSubscription"("customerId");
ALTER TABLE "PushSubscription" ADD CONSTRAINT "PushSubscription_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
