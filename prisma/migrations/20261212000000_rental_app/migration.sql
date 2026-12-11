-- AlterTable
ALTER TABLE "RentalBoat" ADD COLUMN     "halfDayPrice" DECIMAL(12,2),
ADD COLUMN     "weekendPrice" DECIMAL(12,2);

-- AlterTable
ALTER TABLE "RentalBooking" ADD COLUMN     "backChecks" JSONB,
ADD COLUMN     "backFuel" INTEGER,
ADD COLUMN     "backHours" DECIMAL(10,1),
ADD COLUMN     "extrasTotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "invoiceId" TEXT,
ADD COLUMN     "outChecks" JSONB,
ADD COLUMN     "outFuel" INTEGER,
ADD COLUMN     "outHours" DECIMAL(10,1),
ADD COLUMN     "outSignature" TEXT,
ADD COLUMN     "outSignedBy" TEXT,
ADD COLUMN     "priceLines" JSONB,
ADD COLUMN     "slot" TEXT NOT NULL DEFAULT 'DAY';

-- CreateTable
CREATE TABLE "RentalExtra" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "per" TEXT NOT NULL DEFAULT 'BOOKING',
    "published" BOOLEAN NOT NULL DEFAULT true,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RentalExtra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RentalBookingExtra" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "extraId" TEXT,
    "name" TEXT NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "per" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "amount" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "RentalBookingExtra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RentalBlock" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "boatId" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RentalBlock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RentalCharge" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RentalCharge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RentalPayment" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "date" DATE NOT NULL,
    "note" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RentalPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RentalSettings" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "seasons" JSONB NOT NULL DEFAULT '[]',
    "discounts" JSONB NOT NULL DEFAULT '[]',
    "checklist" JSONB NOT NULL DEFAULT '[]',
    "terms" TEXT,
    "morning" TEXT NOT NULL DEFAULT '09:00 - 13:00',
    "afternoon" TEXT NOT NULL DEFAULT '14:00 - 18:00',
    "fuelEighthPrice" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RentalSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RentalExtra_companyId_idx" ON "RentalExtra"("companyId");

-- CreateIndex
CREATE INDEX "RentalBookingExtra_bookingId_idx" ON "RentalBookingExtra"("bookingId");

-- CreateIndex
CREATE INDEX "RentalBlock_boatId_startDate_idx" ON "RentalBlock"("boatId", "startDate");

-- CreateIndex
CREATE INDEX "RentalCharge_bookingId_idx" ON "RentalCharge"("bookingId");

-- CreateIndex
CREATE INDEX "RentalPayment_bookingId_idx" ON "RentalPayment"("bookingId");

-- CreateIndex
CREATE INDEX "RentalPayment_companyId_date_idx" ON "RentalPayment"("companyId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "RentalSettings_companyId_key" ON "RentalSettings"("companyId");

-- AddForeignKey
ALTER TABLE "RentalExtra" ADD CONSTRAINT "RentalExtra_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalBookingExtra" ADD CONSTRAINT "RentalBookingExtra_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "RentalBooking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalBlock" ADD CONSTRAINT "RentalBlock_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalBlock" ADD CONSTRAINT "RentalBlock_boatId_fkey" FOREIGN KEY ("boatId") REFERENCES "RentalBoat"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalCharge" ADD CONSTRAINT "RentalCharge_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "RentalBooking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalPayment" ADD CONSTRAINT "RentalPayment_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalPayment" ADD CONSTRAINT "RentalPayment_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "RentalBooking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalSettings" ADD CONSTRAINT "RentalSettings_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

