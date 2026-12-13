CREATE TABLE "OfferingMeeting" (
    "id" SERIAL NOT NULL,
    "offeringId" INTEGER NOT NULL,
    "days" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "beginTime" TEXT,
    "endTime" TEXT,
    "startDate" DATE,
    "endDate" DATE,
    "building" TEXT,
    "room" TEXT,

    CONSTRAINT "OfferingMeeting_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "OfferingMeeting_offeringId_idx" ON "OfferingMeeting"("offeringId");

ALTER TABLE "OfferingMeeting"
ADD CONSTRAINT "OfferingMeeting_offeringId_fkey"
FOREIGN KEY ("offeringId") REFERENCES "Offering"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
