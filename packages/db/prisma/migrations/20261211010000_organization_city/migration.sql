ALTER TABLE "Organization" ADD COLUMN "city" TEXT;
CREATE INDEX "Organization_countryCode_city_idx" ON "Organization"("countryCode", "city");
