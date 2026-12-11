-- Service pages and quote requests with photos (additive only)
ALTER TABLE "WebsiteService" ADD COLUMN "details" TEXT;
ALTER TABLE "WebsiteService" ADD COLUMN "duration" TEXT;
ALTER TABLE "WebsiteService" ADD COLUMN "steps" JSONB;
ALTER TABLE "WebsiteService" ADD COLUMN "faq" JSONB;
ALTER TABLE "WebsiteMessage" ADD COLUMN "serviceName" TEXT;

CREATE TABLE "WebsiteMessagePhoto" (
    "id" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WebsiteMessagePhoto_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "WebsiteMessagePhoto_messageId_idx" ON "WebsiteMessagePhoto"("messageId");
ALTER TABLE "WebsiteMessagePhoto" ADD CONSTRAINT "WebsiteMessagePhoto_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "WebsiteMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;
