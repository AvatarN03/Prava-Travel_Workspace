"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  Bed,
  Bus,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  MoreHorizontal,
  Pencil,
  Plane,
  ShoppingBag,
  Trash2,
  Utensils,
} from "lucide-react";
import { toast } from "sonner";

import { ConfirmDeleteDialog } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EditItineraryDialog } from "./edit-itinerary-dialog";

import { buildItineraryItemGoogleCalendarUrl } from "@/lib/calendar/calendar-utils";
import { getCurrencyConfig } from "@/lib/utils/currency";
import { deleteItineraryItem } from "../actions";

import type { ItineraryItem } from "@prisma/client";

const CAT_ICONS: Record<string, React.ElementType> = {
  Activity: Camera,
  Food: Utensils,
  Transport: Bus,
  Accommodation: Bed,
  Flight: Plane,
  Shopping: ShoppingBag,
  Tour: CheckCircle2,
};

interface ItineraryCardProps {
  item: ItineraryItem;
  userCurrency?: string;
  tripTitle?: string;
  destination?: string | null;
  tripStartDate?: Date | string | null;
}

export function ItineraryCard({
  item,
  userCurrency = "INR",
  tripTitle,
  destination,
  tripStartDate,
}: ItineraryCardProps) {
  const router = useRouter();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, startDelete] = useTransition();
  const { symbol: currencySymbol, locale: currencyLocale } = getCurrencyConfig(userCurrency);

  const handleAddToGoogleCalendar = () => {
    const url = buildItineraryItemGoogleCalendarUrl(
      {
        title: tripTitle || "Trip",
        destination: destination || item.location,
        startDate: tripStartDate,
      },
      item
    );
    window.open(url, "_blank", "noopener,noreferrer");
    toast.success("Opened activity in Google Calendar!");
  };

  const handleDelete = () => {
    startDelete(async () => {
      try {
        await deleteItineraryItem({ id: item.id, tripId: item.tripId });
        toast.success(`Removed "${item.title}" from itinerary`);
        setIsDeleteOpen(false);
        router.refresh();
      } catch {
        toast.error("Failed to delete event");
      }
    });
  };

  const catKey = item.category || "Activity";
  const Icon = CAT_ICONS[catKey] || CAT_ICONS.Activity;

  const mapsUrl = item.location
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.location)}`
    : null;

  return (
    <>
      <div className="group relative flex items-start gap-3 sm:gap-4 pl-0">
        {/* Timeline circular node */}
        <div className="flex flex-col items-center shrink-0 mt-3.5 z-10">
          <div className="h-6 w-6 rounded-full bg-background border-2 border-primary flex items-center justify-center shadow-xs">
            <Icon className="h-3 w-3 text-primary" />
          </div>
        </div>

        {/* Card Body */}
        <div className="flex-1 rounded-sm border border-border/80 bg-card hover:border-primary/50 hover:shadow-xs transition-all duration-150 p-3.5 sm:p-4 space-y-2">
          {/* Header Row: Title on Left, Price + Actions Menu on Right */}
          <div className="flex items-start justify-between gap-3">
            <h4 className="text-sm sm:text-base font-semibold text-foreground leading-snug min-w-0 flex-1">
              {item.title}
            </h4>

            <div className="flex items-center gap-1.5 shrink-0">
              {item.cost !== null && item.cost > 0 && (
                <span className="inline-flex items-center gap-0.5 text-[11px] font-mono font-semibold text-primary dark:text-sky-300 bg-primary/10 border border-primary/20 rounded-xs px-2 py-0.5 tabular-nums">
                  {currencySymbol}
                  {item.cost.toLocaleString(currencyLocale, {
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 2,
                  })}
                </span>
              )}

              {/* Actions Menu */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
                    disabled={isDeleting}
                  >
                    {isDeleting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <MoreHorizontal className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => setIsEditOpen(true)} className="cursor-pointer">
                    <Pencil className="h-3.5 w-3.5 mr-2" />
                    Edit Event
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleAddToGoogleCalendar} className="cursor-pointer">
                    <Calendar className="h-3.5 w-3.5 mr-2 text-primary" />
                    Add to Google Calendar
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setIsDeleteOpen(true)}
                    className="text-destructive focus:text-destructive cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-2" />
                    Delete Event
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Location & Timing */}
          {(item.location || item.time) && (
            <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
              {item.location && (
                <div className="flex items-center gap-1.5 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                  {mapsUrl ? (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="hover:text-foreground hover:underline inline-flex items-center gap-1 truncate"
                    >
                      <span className="truncate">{item.location}</span>
                      <ExternalLink className="w-3 h-3 shrink-0 opacity-60" />
                    </a>
                  ) : (
                    <span className="truncate">{item.location}</span>
                  )}
                </div>
              )}

              {item.time && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground font-mono tabular-nums shrink-0">
                  <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
                  {item.time}
                </span>
              )}
            </div>
          )}

          {/* Description & Tips */}
          {item.description && (
            <p className="text-xs text-muted-foreground leading-relaxed pt-2 whitespace-pre-wrap border-t border-border/60">
              {item.description}
            </p>
          )}
        </div>
      </div>

      <EditItineraryDialog
        item={item}
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
      />

      <ConfirmDeleteDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title="Delete Itinerary Event"
        description={`Are you sure you want to delete "${item.title}" from Day ${item.dayNumber || 1}?`}
        onConfirm={handleDelete}
        isDeleting={isDeleting}
      />
    </>
  );
}
