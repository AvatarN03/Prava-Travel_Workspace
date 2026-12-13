"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  MapPin,
  MoreHorizontal,
  Pencil,
  Phone,
  Trash2,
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
import { EditAccommodationDialog } from "./edit-accommodation-dialog";

import { getCurrencyConfig } from "@/lib/utils/currency";
import { deleteAccommodation } from "../actions";

import type { Accommodation } from "@prisma/client";

interface AccommodationCardProps {
  item: Accommodation;
  userCurrency?: string;
}

export function AccommodationCard({
  item,
  userCurrency = "INR",
}: AccommodationCardProps) {
  const router = useRouter();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, startDelete] = useTransition();

  const { symbol: currencySymbol, locale: currencyLocale } = getCurrencyConfig(
    item.currency || userCurrency
  );

  const handleDelete = () => {
    startDelete(async () => {
      try {
        await deleteAccommodation({ id: item.id, tripId: item.tripId });
        toast.success(`Removed "${item.name}" from stays`);
        setIsDeleteOpen(false);
        router.refresh();
      } catch {
        toast.error("Failed to delete accommodation");
      }
    });
  };

  const handleCopyCode = () => {
    if (item.confirmationCode) {
      navigator.clipboard.writeText(item.confirmationCode);
      toast.success("Confirmation code copied to clipboard!");
    }
  };

  const formatDate = (date?: Date | null) => {
    if (!date) return null;
    return new Date(date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const mapsUrl = item.address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${item.name}, ${item.address}`
      )}`
    : null;

  return (
    <>
      <div className="group relative flex flex-col justify-between p-4 sm:p-5 rounded-sm border border-border bg-card hover:border-primary/50 hover:shadow-xs transition-all duration-200 space-y-3.5">
        <div className="space-y-3">
          {/* Header Row: Title & Location on Left, Price & Actions Menu on Right */}
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0 flex-1">
              <h4 className="text-sm sm:text-base font-bold text-foreground leading-snug">
                {item.name}
              </h4>

              {item.address && (
                <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                  <MapPin className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                  <span className="line-clamp-2">{item.address}</span>
                </p>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {item.cost !== null && item.cost > 0 && (
                <span className="inline-flex items-center text-[11px] sm:text-xs font-mono font-semibold text-primary dark:text-sky-300 bg-primary/10 px-2 py-0.5 rounded-xs border border-primary/20 tabular-nums">
                  {currencySymbol}
                  {item.cost.toLocaleString(currencyLocale, {
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 2,
                  })}
                </span>
              )}

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
                    disabled={isDeleting}
                  >
                    {isDeleting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <MoreHorizontal className="h-4 w-4" />
                    )}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="bg-card border-border">
                  <DropdownMenuItem onClick={() => setIsEditOpen(true)} className="cursor-pointer">
                    <Pencil className="h-3.5 w-3.5 mr-2" />
                    Edit Stay
                  </DropdownMenuItem>

                  {item.confirmationCode && (
                    <DropdownMenuItem onClick={handleCopyCode} className="cursor-pointer">
                      <Copy className="h-3.5 w-3.5 mr-2" />
                      Copy Confirmation Code
                    </DropdownMenuItem>
                  )}

                  <DropdownMenuSeparator />

                  <DropdownMenuItem
                    onClick={() => setIsDeleteOpen(true)}
                    className="text-destructive focus:text-destructive cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-2" />
                    Delete Stay
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Check-in & Check-out Grid */}
          {(item.checkIn || item.checkOut) && (
            <div className="grid grid-cols-2 gap-3 p-2.5 sm:px-3 rounded-sm bg-muted/40 dark:bg-card-subtle/70 border border-border/60">
              <div className="space-y-0.5 min-w-0">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground/80 font-sans font-semibold block">
                  Check-in
                </span>
                <span className="text-xs font-mono font-semibold text-foreground tabular-nums block truncate">
                  {formatDate(item.checkIn) || "Unset"}
                </span>
              </div>
              <div className="space-y-0.5 min-w-0 border-l border-border/60 pl-3">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground/80 font-sans font-semibold block">
                  Check-out
                </span>
                <span className="text-xs font-mono font-semibold text-foreground tabular-nums block truncate">
                  {formatDate(item.checkOut) || "Unset"}
                </span>
              </div>
            </div>
          )}

          {/* Confirmation Code Pill with 1-Click Copy */}
          {item.confirmationCode && (
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-sm bg-muted/50 border border-border/70 text-xs">
              <div className="flex items-center gap-1.5 min-w-0">
                <KeyRound className="w-3.5 h-3.5 text-primary shrink-0" />
                <span className="text-[11px] text-muted-foreground">Voucher:</span>
                <span className="font-mono font-bold text-foreground truncate">
                  {item.confirmationCode}
                </span>
              </div>

              <button
                type="button"
                onClick={handleCopyCode}
                className="text-[11px] text-primary hover:underline flex items-center gap-1 font-medium cursor-pointer shrink-0"
              >
                <Copy className="w-3 h-3" /> Copy
              </button>
            </div>
          )}

          {/* Notes */}
          {item.notes && (
            <p className="text-xs text-muted-foreground leading-relaxed pt-1.5 border-t border-border/60">
              {item.notes}
            </p>
          )}
        </div>

        {/* Quick Action Links Footer */}
        {(item.contactPhone || mapsUrl) && (
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border/60 text-xs">
            {item.contactPhone && (
              <a
                href={`tel:${item.contactPhone}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border border-border/70 bg-background hover:bg-muted text-foreground transition-colors font-medium text-[11px]"
              >
                <Phone className="w-3 h-3 text-primary" />
                Call Stay
              </a>
            )}

            {mapsUrl && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border border-border/70 bg-background hover:bg-muted text-foreground transition-colors font-medium text-[11px]"
              >
                <ExternalLink className="w-3 h-3 text-primary" />
                Open in Maps
              </a>
            )}
          </div>
        )}
      </div>

      <EditAccommodationDialog
        item={item}
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
      />

      <ConfirmDeleteDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title="Delete Stay"
        description={`Are you sure you want to remove "${item.name}"?`}
        onConfirm={handleDelete}
        isDeleting={isDeleting}
      />
    </>
  );
}
