-- Conversion fails atomically if existing values cannot fit a PostgreSQL integer.
BEGIN;

ALTER TABLE "trips" RENAME COLUMN "budget" TO "budget_minor";
ALTER TABLE "trips" ALTER COLUMN "budget_minor" TYPE INTEGER USING round("budget_minor"::numeric * 100)::integer;

ALTER TABLE "itinerary_items" RENAME COLUMN "cost" TO "cost_minor";
ALTER TABLE "itinerary_items" ALTER COLUMN "cost_minor" TYPE INTEGER USING round("cost_minor"::numeric * 100)::integer;

ALTER TABLE "accommodations" RENAME COLUMN "cost" TO "cost_minor";
ALTER TABLE "accommodations" ALTER COLUMN "cost_minor" TYPE INTEGER USING round("cost_minor"::numeric * 100)::integer;

ALTER TABLE "expenses" RENAME COLUMN "amount" TO "amount_minor";
ALTER TABLE "expenses" ALTER COLUMN "amount_minor" TYPE INTEGER USING round("amount_minor"::numeric * 100)::integer;

COMMIT;
