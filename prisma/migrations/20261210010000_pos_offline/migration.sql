-- Offline till sales (D-066): retry-safe device id, temporary receipt number, time rung up.
ALTER TABLE "PosSale" ADD COLUMN "offlineId" TEXT;
ALTER TABLE "PosSale" ADD COLUMN "offlineNumber" TEXT;
ALTER TABLE "PosSale" ADD COLUMN "offlineAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "PosSale_companyId_offlineId_key" ON "PosSale"("companyId", "offlineId");
