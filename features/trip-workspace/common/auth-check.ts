import { cache } from "react";

import { syncUserProfile } from "@/lib/auth";
import { db } from "@/lib/db";
import { fromMinorUnits } from "@/lib/money";
import { getAuthenticatedUser } from "@/lib/supabase/server";

/** Maps DB minor-unit monetary fields on a Trip result to major units for the client. */
function toMajor<T extends { budget?: number | null; expenses?: { amount: number }[] }>(
  row: T
): T & { budget: number | null; expenses?: { amount: number }[] } {
  return {
    ...row,
    budget: fromMinorUnits(row.budget),
    expenses: row.expenses?.map((e) => ({ ...e, amount: fromMinorUnits(e.amount) })),
  };
}

export const verifyTripOwnership = cache(async (tripId: string) => {
  if (!tripId || typeof tripId !== "string") {
    return { authorized: false as const, user: null, trip: null, isOwner: false };
  }

  // Validate UUID to prevent PostgreSQL error
  const isValidUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tripId);
  if (!isValidUuid) {
    return { authorized: false as const, user: null, trip: null, isOwner: false };
  }

  const user = await getAuthenticatedUser();

  if (!user) {
    // Unauthenticated user - check if trip is public
    try {
      const publicTrip = await db.trip.findFirst({
        where: { id: tripId, isPublic: true },
      });
      if (publicTrip) {
        return { authorized: true as const, user: null, trip: toMajor(publicTrip), isOwner: false };
      }
    } catch {
      // ignore
    }
    return { authorized: false as const, user: null, trip: null, isOwner: false };
  }

  // Ensure profile row exists in Postgres safely without email unique constraint collisions
  try {
    await syncUserProfile(user);
  } catch (err) {
    console.error("Error syncing profile in auth-check:", err);
  }

  const includeConfig = {
    _count: {
      select: {
        itinerary: true,
        accommodations: true,
        checklistItems: true,
        notes: true,
        expenses: true,
        links: true,
      },
    },
    expenses: {
      select: {
        amount: true,
        currency: true,
      },
    },
    checklistItems: {
      select: {
        isCompleted: true,
      },
    },
  };

  // First check if user is owner by user.id or matching profile email
  const ownedTrip = await db.trip.findFirst({
    where: {
      id: tripId,
      OR: [
        { profileId: user.id },
        ...(user.email ? [{ profile: { email: user.email } }] : []),
      ],
    },
    include: includeConfig,
  });

  if (ownedTrip) {
    if (ownedTrip.profileId !== user.id) {
      await db.trip
        .update({
          where: { id: tripId },
          data: { profileId: user.id },
        })
        .catch((e) => console.warn("Reconciled trip profileId:", e));
    }
    return { authorized: true as const, user, trip: toMajor(ownedTrip), isOwner: true };
  }

  // If not owner, check if trip is public
  const publicTrip = await db.trip.findFirst({
    where: {
      id: tripId,
      isPublic: true,
    },
    include: includeConfig,
  });

  if (publicTrip) {
    return { authorized: true as const, user, trip: toMajor(publicTrip), isOwner: false };
  }

  return { authorized: false as const, user, trip: null, isOwner: false };
});
