"use client";

import { useMemo } from "react";
import Link from "next/link";

import {
  BedDouble,
  Calendar,
  Compass,
  Plus,
  Sparkles,
  Wallet,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { AccommodationCard } from "./accommodation-card";
import { AddAccommodationDialog } from "./add-accommodation-dialog";

import { useWorkspaceAi } from "../../context/workspace-ai-context";

import { getCurrencyConfig } from "@/lib/utils/currency";

import type { Accommodation } from "@prisma/client";

interface AccommodationListProps {
  tripId: string;
  items: Accommodation[];
  userCurrency?: string;
  fxRates?: Record<string, number>;
  destination?: string | null;
  tripTitle?: string;
}

export function AccommodationList({
  tripId,
  items,
  userCurrency = "INR",
  fxRates = {},
  destination,
  tripTitle,
}: AccommodationListProps) {
  const { sendAiPrompt } = useWorkspaceAi();
  const { symbol: currencySymbol, locale: currencyLocale } = getCurrencyConfig(userCurrency);

  const handleSuggestStaysWithAi = () => {
    const dest = destination || tripTitle || "my destination";
    const prompt = `Please suggest 2 to 3 great accommodation options (hotels, boutique stays, or apartments) for my trip to ${dest}. Include recommended check-in instructions, approximate nightly rates, addresses, and key amenities. Provide these as structured accommodation proposals so I can review and add them to my workspace.`;
    sendAiPrompt(prompt);
  };

  // Aggregate lodging spend & average nightly rate in user's preferred currency
  const { totalLodgingCost, avgNightlyCost } = useMemo(() => {
    const cleanUser = userCurrency.toUpperCase();
    const convertToUser = (amount: number, fromCurrency?: string | null) => {
      const cleanFrom = (fromCurrency || cleanUser).toUpperCase();
      if (cleanFrom === cleanUser) return amount;
      const rate = fxRates[cleanFrom];
      return rate && rate > 0 ? amount / rate : amount;
    };

    let totalCost = 0;
    let datedCost = 0;
    let datedNights = 0;

    items.forEach((item) => {
      if (item.cost && item.cost > 0) {
        const converted = convertToUser(item.cost, item.currency);
        totalCost += converted;

        if (item.checkIn && item.checkOut) {
          const diff = new Date(item.checkOut).getTime() - new Date(item.checkIn).getTime();
          const days = Math.round(diff / (1000 * 60 * 60 * 24));
          const nights = days > 0 ? days : 1;
          datedCost += converted;
          datedNights += nights;
        }
      }
    });

    const avg = datedNights > 0 && datedCost > 0 ? Math.round(datedCost / datedNights) : 0;
    return { totalLodgingCost: totalCost, avgNightlyCost: avg };
  }, [items, userCurrency, fxRates]);

  if (items.length === 0) {
    return (
      <div className="space-y-5 max-w-7xl mx-auto">
        {/* Compact Header */}
        <div className="flex items-center justify-between gap-2 pb-1">
          <span className="font-sans text-[11px] font-semibold tracking-widest text-primary uppercase">
            Accommodations & Stays
          </span>
        </div>

        {/* Actionable Empty State */}
        <div className="rounded-sm border border-dashed border-border bg-card/60 p-8 sm:p-12 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-sm bg-primary/10 text-primary border border-primary/20">
            <BedDouble className="h-6 w-6" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="text-base font-semibold text-foreground">
              No accommodations added yet
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Record your booked stays, check-in windows, confirmation codes, and addresses for offline reference during travel.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button
              size="sm"
              onClick={handleSuggestStaysWithAi}
              className="w-full sm:w-auto cursor-pointer gap-2 shadow-xs font-semibold"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
              <span>AI Assist · Suggest Stays</span>
            </Button>

            <AddAccommodationDialog
              tripId={tripId}
              defaultCurrency={userCurrency}
              trigger={
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full sm:w-auto cursor-pointer gap-1.5 border-border hover:bg-muted text-foreground"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add First Stay</span>
                </Button>
              }
            />

            <Link href="/travel-essentials?tab=maps">
              <Button
                variant="outline"
                size="sm"
                className="w-full sm:w-auto cursor-pointer gap-1.5 border-border hover:bg-muted text-foreground"
              >
                <Compass className="w-3.5 h-3.5 text-muted-foreground" />
                <span>Explore Stays on Maps</span>
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* ── Compact Accommodations Header ── */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="font-sans text-[11px] font-semibold tracking-widest text-primary uppercase">
            Accommodations & Stays
          </span>
          <span className="px-2 py-0.5 rounded-sm text-[10px] font-semibold bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950 tabular-nums">
            {items.length} Confirmed {items.length === 1 ? "Stay" : "Stays"}
          </span>
        </div>

        <AddAccommodationDialog
          tripId={tripId}
          defaultCurrency={userCurrency}
          trigger={
            <Button size="sm" className="h-8 gap-1.5 text-xs font-semibold cursor-pointer shadow-xs shrink-0">
              <Plus className="w-3.5 h-3.5" />
              Add Stay
            </Button>
          }
        />
      </div>

      {/* ── Stays Metric Strip (3 stats: Total Stays, Lodging Spend, Avg Nightly Rate) ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4">
        <div className="p-3 sm:p-3.5 rounded-sm border border-border bg-card shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-[11px] font-medium uppercase tracking-wider">Total Stays</span>
            <BedDouble className="w-3.5 h-3.5 text-primary shrink-0" />
          </div>
          <div className="text-lg sm:text-xl font-bold text-foreground tabular-nums">
            {items.length} <span className="text-xs font-normal text-muted-foreground">properties</span>
          </div>
        </div>

        <div className="p-3 sm:p-3.5 rounded-sm border border-border bg-card shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-[11px] font-medium uppercase tracking-wider">Lodging Spend</span>
            <Wallet className="w-3.5 h-3.5 text-primary shrink-0" />
          </div>
          <div className="text-lg sm:text-xl font-bold font-mono text-foreground tabular-nums">
            {currencySymbol}
            {totalLodgingCost.toLocaleString(currencyLocale, {
              minimumFractionDigits: 0,
              maximumFractionDigits: 2,
            })}
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 p-3 sm:p-3.5 rounded-sm border border-border bg-card shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-[11px] font-medium uppercase tracking-wider">Avg Nightly Rate</span>
            <Calendar className="w-3.5 h-3.5 text-sky-500 shrink-0" />
          </div>
          <div className="text-lg sm:text-xl font-bold font-mono text-foreground tabular-nums">
            {avgNightlyCost > 0
              ? `${currencySymbol}${avgNightlyCost.toLocaleString(currencyLocale)}/night`
              : "—"}
          </div>
        </div>
      </div>

      {/* ── Accommodations Cards Grid ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((item) => (
          <AccommodationCard
            key={item.id}
            item={item}
            userCurrency={userCurrency}
          />
        ))}
      </div>
    </div>
  );
}
