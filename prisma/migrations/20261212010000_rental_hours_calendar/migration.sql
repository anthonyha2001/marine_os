-- AlterTable
ALTER TABLE "RentalBlock" ALTER COLUMN "boatId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "RentalBoat" ADD COLUMN     "hourPrice" DECIMAL(12,2),
ADD COLUMN     "minHours" INTEGER,
ADD COLUMN     "packages" JSONB;

-- AlterTable
ALTER TABLE "RentalBooking" ADD COLUMN     "endMinute" INTEGER,
ADD COLUMN     "startMinute" INTEGER;

-- AlterTable
ALTER TABLE "RentalSettings" ADD COLUMN     "instantBook" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "openFrom" INTEGER NOT NULL DEFAULT 480,
ADD COLUMN     "openTo" INTEGER NOT NULL DEFAULT 1200;


-- D-086: a half-day price becomes a 4-hour package (the column is kept)
UPDATE "RentalBoat" SET "packages" = jsonb_build_array(jsonb_build_object('hours', 4, 'price', "halfDayPrice"))
WHERE "halfDayPrice" IS NOT NULL AND "packages" IS NULL;

-- D-086: older morning / afternoon bookings get their hours (the defaults they were sold with)
UPDATE "RentalBooking" SET "startMinute" = 540, "endMinute" = 780 WHERE "slot" = 'AM' AND "startMinute" IS NULL;
UPDATE "RentalBooking" SET "startMinute" = 840, "endMinute" = 1080 WHERE "slot" = 'PM' AND "startMinute" IS NULL;
