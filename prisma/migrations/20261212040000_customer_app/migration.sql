-- Customer app sign-in with a password (additive only)
ALTER TABLE "Customer" ADD COLUMN "passwordHash" TEXT;
ALTER TABLE "Customer" ADD COLUMN "passwordSetAt" TIMESTAMP(3);
ALTER TABLE "Customer" ADD COLUMN "signInFails" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Customer" ADD COLUMN "signInLockedUntil" TIMESTAMP(3);
