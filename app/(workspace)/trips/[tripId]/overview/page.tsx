import { notFound, redirect } from "next/navigation";

import { OverviewDashboard } from "@/features/trip-workspace";

import { verifyTripOwnership } from "@/features/trip-workspace/common/auth-check";
import { db } from "@/lib/db";
import { fromMinorUnits } from "@/lib/money";

interface OverviewPageProps {
  params: Promise<{
    tripId: string;
  }>;
}

export const metadata = {
  title: "Trip Overview",
  description: "High-level summary of trip itinerary, budget, stays, and preparation checklist.",
};

export default async function OverviewPage({ params }: OverviewPageProps) {
  const { tripId } = await params;
  const { authorized, trip, isOwner } = await verifyTripOwnership(tripId);

  if (!authorized || !trip) {
    notFound();
  }

  if (!isOwner) redirect(`/trips/${tripId}/itinerary`);

  // Query all workspace entities for this trip in parallel
  const [itinerary, accommodations, expenses, notes, checklist, links] =
    await Promise.all([
      db.itineraryItem.findMany({
        where: { tripId },
        orderBy: [{ dayNumber: "asc" }, { order: "asc" }, { createdAt: "asc" }],
      }),
      db.accommodation.findMany({
        where: { tripId },
        orderBy: [{ checkIn: "asc" }, { createdAt: "asc" }],
      }),
      db.expense.findMany({
        where: { tripId },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      }),
      db.note.findMany({
        where: { tripId },
        orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
      }),
      db.checklistItem.findMany({
        where: { tripId },
        orderBy: [{ isCompleted: "asc" }, { order: "asc" }, { createdAt: "asc" }],
      }),
      db.link.findMany({
        where: { tripId },
        orderBy: { createdAt: "desc" },
      }),
    ]);

  return (
    <div className="space-y-4">
      <OverviewDashboard
        trip={trip}
        itinerary={itinerary.map((item) => ({ ...item, cost: fromMinorUnits(item.cost) }))}
        accommodations={accommodations.map((item) => ({ ...item, cost: fromMinorUnits(item.cost) }))}
        expenses={expenses.map((item) => ({ ...item, amount: fromMinorUnits(item.amount) }))}
        notes={notes}
        checklist={checklist}
        links={links}
      />
    </div>
  );
}
