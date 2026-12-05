"use client";

import * as React from "react";
import { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  AlertTriangle,
  Calendar as CalendarIcon,
  Check,
  Compass,
  ImageIcon,
  Loader2,
  MapPin,
  Plus,
  RotateCw,
  Sparkles,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

import { useWorkspaceAi } from "@/features/trip-workspace/context/workspace-ai-context";

import { isTripDatesPassed } from "@/lib/utils";
import { createTrip, getDestinationCoverImages, getUserAiPreferences } from "../actions";

import type { TripStatus } from "../types";
import type { UnsplashImage } from "@/services/unsplash/types";

interface CreateTripDialogProps {
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function CreateTripDialog({
  trigger,
  open: controlledOpen,
  onOpenChange: setControlledOpen,
}: CreateTripDialogProps) {
  const router = useRouter();
  const { sendAiPrompt } = useWorkspaceAi();
  const [internalOpen, setInternalOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : internalOpen;
  const setIsOpen = isControlled ? setControlledOpen! : setInternalOpen;

  const [formData, setFormData] = useState({
    title: "",
    destination: "",
    description: "",
    startDate: "",
    endDate: "",
    status: "PLANNING" as TripStatus,
  });

  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);
  const [images, setImages] = useState<UnsplashImage[]>([]);
  const [imagesLoading, setImagesLoading] = useState(isOpen);
  const [imagePage, setImagePage] = useState(1);
  const [previousOpen, setPreviousOpen] = useState(isOpen);

  if (previousOpen !== isOpen) {
    setPreviousOpen(isOpen);
    if (isOpen && images.length === 0) setImagesLoading(true);
  }

  const [userAiAutoPropose, setUserAiAutoPropose] = useState<boolean>(true);
  const [generateProposal, setGenerateProposal] = useState<boolean>(false);

  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const lastSearchedDest = React.useRef<string>("");
  const debounceTimerRef = React.useRef<NodeJS.Timeout | null>(null);

  // Check user's account proposal preference when dialog opens (default proposal generation is false)
  useEffect(() => {
    if (isOpen) {
      getUserAiPreferences().then((pref) => {
        setUserAiAutoPropose(pref.aiAutoPropose);
        setGenerateProposal(false);
      });
    }
  }, [isOpen]);

  // Fetch tour-vibe cover images from server action
  const fetchCoverImages = useCallback(async (destination: string, page: number = 1) => {
    try {
      const res = await getDestinationCoverImages(destination, page);
      if (res.success && res.images?.length > 0) {
        setImages(res.images);
      }
    } catch (err) {
      console.error("Failed to load cover images:", err);
    } finally {
      setImagesLoading(false);
    }
  }, []);

  // Initial load of fallback images when dialog opens (zero Unsplash API rate limit consumption)
  useEffect(() => {
    if (!isOpen || images.length !== 0) return;
    let cancelled = false;
    getDestinationCoverImages("", 1)
      .then((res) => {
        if (cancelled) return;
        setImagesLoading(false);
        if (res.success && res.images?.length > 0) setImages(res.images);
      })
      .catch((err) => {
        if (!cancelled) {
          console.error("Failed to load cover images:", err);
          setImagesLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, [isOpen, images.length]);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  // Trigger search only when user types a destination and leaves input (onBlur / Enter)
  const triggerDestinationSearch = useCallback((dest: string) => {
    const trimmed = dest.trim();
    if (trimmed === lastSearchedDest.current) return;
    lastSearchedDest.current = trimmed;
    setImagePage(1);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    // If destination is empty, serve local fallbacks with zero Unsplash API calls
    if (!trimmed) {
      setImagesLoading(true);
      fetchCoverImages("", 1);
      return;
    }

    // Only query Unsplash API when user has typed a destination
    debounceTimerRef.current = setTimeout(() => {
      setImagesLoading(true);
      fetchCoverImages(trimmed, 1);
    }, 400);
  }, [fetchCoverImages]);

  const handleRefreshImages = (e: React.MouseEvent) => {
    e.preventDefault();
    const nextPage = imagePage + 1;
    setImagePage(nextPage);
    setImagesLoading(true);
    fetchCoverImages(lastSearchedDest.current, nextPage);
  };

  const resetForm = () => {
    setFormData({
      title: "",
      destination: "",
      description: "",
      startDate: "",
      endDate: "",
      status: "PLANNING",
    });
    setSelectedImageUrl(null);
    setImagePage(1);
    lastSearchedDest.current = "";
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    setError(null);
    setFieldErrors({});
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    startTransition(async () => {
      const res = await createTrip({
        ...formData,
        coverImageUrl: selectedImageUrl || undefined,
      });

      if (res.success && res.data) {
        const newTripId = res.data.id;
        const targetDest = res.data.destination || res.data.title;
        setIsOpen(false);
        resetForm();
        if (userAiAutoPropose && generateProposal) {
          sendAiPrompt(
            `Create an initial structured itinerary proposal for ${targetDest} with day-by-day activities, timings, and recommended accommodations.`
          );
        }
        router.push(`/trips/${newTripId}`);
        router.refresh();
      } else {
        setError(res.error || "Failed to create trip");
        if (res.fieldErrors) {
          setFieldErrors(res.fieldErrors);
        }
      }
    });
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        if (!open) resetForm();
      }}
    >
      {trigger ? (
        <DialogTrigger asChild>{trigger}</DialogTrigger>
      ) : (
        <DialogTrigger asChild>
          <Button
            size="sm"
            className="prava-btn-primary h-9 px-3.5 gap-1.5 shadow-xs cursor-pointer text-xs font-semibold"
          >
            <Plus className="w-4 h-4 mr-1" />
            Create Trip
          </Button>
        </DialogTrigger>
      )}

      <DialogContent className="w-[80vw] max-w-[80vw] sm:w-full sm:max-w-[560px] h-[80vh] max-h-[80vh] sm:h-auto sm:max-h-[85vh] flex flex-col p-0 gap-0 overflow-hidden shadow-2xl border-border/80 dark:border-border bg-card dark:bg-card">
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <DialogHeader className="p-4 sm:p-6 pb-3 sm:pb-4 pr-12 border-b border-border/60 dark:border-border shrink-0 text-left bg-card dark:bg-card">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-primary/10 text-primary shrink-0">
                <Compass className="h-4.5 w-4.5" />
              </div>
              <DialogTitle className="font-sans text-lg sm:text-xl font-light tracking-tight text-foreground dark:text-zinc-50">
                Create New <span className="font-serif italic font-normal text-foreground dark:text-foreground">Trip</span>
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-muted-foreground dark:text-muted-foreground">
              Plan an itinerary, organize stays, and coordinate travel with AI-assisted proposals.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 space-y-4 ultra-thin-scrollbar">
            {error && (
              <div className="rounded-md bg-destructive/10 border border-destructive/20 p-3 text-xs space-y-1.5">
                <p className="text-destructive font-medium">{error}</p>
                {error.includes("limit reached") && (
                  <div className="pt-0.5">
                    <a
                      href="/subscription"
                      className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                    >
                      View Pro Wanderer Plans &rarr;
                    </a>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-4">
            {/* Title */}
            <div className="space-y-1.5">
              <Label htmlFor="title" className="text-xs font-semibold text-foreground dark:text-foreground">
                Trip Title <span className="text-destructive">*</span>
              </Label>
              <Input
                id="title"
                placeholder="e.g., Summer in Kyoto, Swiss Alps Trek"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                required
                disabled={isPending}
                className="h-10 text-sm focus-visible:ring-primary dark:bg-card-subtle dark:border-border dark:text-foreground"
              />
              {fieldErrors.title && (
                <p className="text-[11px] text-destructive">{fieldErrors.title[0]}</p>
              )}
            </div>

            {/* Destination */}
            <div className="space-y-1.5">
              <Label htmlFor="destination" className="text-xs font-semibold text-foreground dark:text-foreground flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground dark:text-muted-foreground" /> Destination
              </Label>
              <Input
                id="destination"
                placeholder="e.g., Kyoto, Japan or Amalfi Coast"
                value={formData.destination}
                onChange={(e) => setFormData({ ...formData, destination: e.target.value })}
                onBlur={() => triggerDestinationSearch(formData.destination)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    triggerDestinationSearch(formData.destination);
                  }
                }}
                disabled={isPending}
                className="h-10 text-sm focus-visible:ring-primary dark:bg-card-subtle dark:border-border dark:text-foreground"
              />
              {fieldErrors.destination && (
                <p className="text-[11px] text-destructive">{fieldErrors.destination[0]}</p>
              )}
            </div>

            {/* Dates Grid with shadcn DatePicker */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="startDate" className="text-xs font-semibold text-foreground dark:text-foreground flex items-center gap-1.5">
                  <CalendarIcon className="h-3.5 w-3.5 text-muted-foreground dark:text-muted-foreground" /> Start Date
                </Label>
                <DatePicker
                  date={formData.startDate ? new Date(formData.startDate) : null}
                  onDateChange={(d) => {
                    const str = d ? d.toISOString().split("T")[0] : "";
                    setFormData({ ...formData, startDate: str });
                  }}
                  placeholder="Select start date"
                  disabled={isPending}
                  maxDate={formData.endDate ? new Date(formData.endDate) : null}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="endDate" className="text-xs font-semibold text-foreground dark:text-foreground flex items-center gap-1.5">
                  <CalendarIcon className="h-3.5 w-3.5 text-muted-foreground dark:text-muted-foreground" /> End Date
                </Label>
                <DatePicker
                  date={formData.endDate ? new Date(formData.endDate) : null}
                  onDateChange={(d) => {
                    const str = d ? d.toISOString().split("T")[0] : "";
                    setFormData({ ...formData, endDate: str });
                  }}
                  placeholder="Select end date"
                  disabled={isPending}
                  minDate={formData.startDate ? new Date(formData.startDate) : null}
                />
              </div>
            </div>
            {fieldErrors.endDate && (
              <p className="text-[11px] text-destructive">{fieldErrors.endDate[0]}</p>
            )}

            {/* Status Select with shadcn/ui */}
            <div className="space-y-1.5">
              <Label htmlFor="status" className="text-xs font-semibold text-foreground dark:text-foreground">
                Initial Status
              </Label>
              <Select
                value={formData.status}
                onValueChange={(val) => setFormData({ ...formData, status: val as TripStatus })}
                disabled={isPending}
              >
                <SelectTrigger id="status" className="h-10 text-sm focus:ring-primary dark:bg-card-subtle dark:border-border dark:text-foreground">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent className="dark:bg-card dark:border-border">
                  <SelectItem value="PLANNING">Planning</SelectItem>
                  <SelectItem value="ACTIVE">Active (In Progress)</SelectItem>
                  <SelectItem value="COMPLETED">Completed</SelectItem>
                  <SelectItem value="ARCHIVED">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Past Dates Warning for Planning Trips */}
            {formData.status === "PLANNING" && isTripDatesPassed(formData.startDate, formData.endDate) && (
              <div className="rounded-md bg-amber-500/10 border border-amber-500/30 p-2.5 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200 animate-in fade-in duration-150">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-semibold text-amber-950 dark:text-amber-100 text-[11px]">
                    Planned dates are in the past
                  </p>
                  <p className="text-[11px] text-amber-800/90 dark:text-amber-300/80 leading-snug">
                    You are creating a trip in <strong>Planning</strong> status with dates that have already passed. A notification banner will appear in your workspace to help you update its status, adjust the dates, or remove it.
                  </p>
                </div>
              </div>
            )}

            {/* Tour-Vibe & Destination Cover Image Selector */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <ImageIcon className="h-3.5 w-3.5 text-primary" /> Choose Cover Photo
                  <span className="text-[11px] font-normal text-muted-foreground">(Optional)</span>
                </Label>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleRefreshImages}
                  disabled={imagesLoading || isPending}
                  className="h-7 px-2 text-[11px] text-muted-foreground hover:text-primary hover:bg-primary/10 gap-1 cursor-pointer"
                >
                  <RotateCw className={`h-3 w-3 ${imagesLoading ? "animate-spin" : ""}`} />
                  <span>Refresh Images</span>
                </Button>
              </div>

              {/* 6 Image Choices Responsive Grid */}
              <div className="grid grid-cols-3 gap-2">
                {imagesLoading && images.length === 0 ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <Skeleton key={i} className="h-20 sm:h-22 w-full rounded-lg" />
                  ))
                ) : (
                  images.map((img) => {
                    const isSelected = selectedImageUrl === img.url;
                    return (
                      <div
                        key={img.id}
                        role="button"
                        tabIndex={0}
                        aria-label={img.alt}
                        aria-pressed={isSelected}
                        onClick={() => {
                          setSelectedImageUrl(isSelected ? null : img.url);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedImageUrl(isSelected ? null : img.url);
                          }
                        }}
                        className={`group relative h-20 sm:h-22 rounded-lg overflow-hidden cursor-pointer border transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                          isSelected
                            ? "border-primary ring-2 ring-primary ring-offset-1 shadow-sm scale-[1.02]"
                            : "border-border hover:border-primary/50 hover:shadow-xs"
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.thumbUrl}
                          alt={img.alt}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div
                          className={`absolute inset-0 transition-opacity duration-200 ${
                            isSelected
                              ? "bg-primary/20"
                              : "bg-black/0 group-hover:bg-black/15"
                          }`}
                        />

                        {isSelected && (
                          <div className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-white shadow-xs">
                            <Check className="h-3 w-3 stroke-[3]" />
                          </div>
                        )}

                        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent p-1 px-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          <p className="text-[9px] text-white/90 truncate font-medium">
                            {img.photographerName}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {selectedImageUrl && (
                <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-0.5">
                  <span className="text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                    <Check className="h-3 w-3" /> Cover image selected
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedImageUrl(null)}
                    className="text-muted-foreground hover:text-destructive hover:underline cursor-pointer"
                  >
                    Remove cover
                  </button>
                </div>
              )}
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <Label htmlFor="description" className="text-xs font-semibold text-foreground dark:text-foreground">
                Notes & Highlights <span className="text-[11px] font-normal text-muted-foreground dark:text-muted-foreground">(Optional)</span>
              </Label>
              <Textarea
                id="description"
                placeholder="Key highlights, packing essentials, or travel vibe..."
                rows={2}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                disabled={isPending}
                className="text-sm focus-visible:ring-primary resize-none dark:bg-card-subtle dark:border-border dark:text-foreground"
              />
            </div>

            {/* Structured Proposal Generation Option (Visible based on general preferences toggle) */}
            {userAiAutoPropose && (
              <div className="rounded-sm border border-primary/30 bg-primary/5 dark:bg-primary/10 p-3.5 flex items-center justify-between gap-3">
                <div className="space-y-0.5 pr-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground dark:text-foreground">
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    Structured Itinerary Proposal
                  </div>
                  <p className="text-[11px] text-muted-foreground dark:text-muted-foreground leading-relaxed">
                    Auto-draft an initial day-by-day itinerary proposal with interactive 1-click additions upon workspace creation.
                  </p>
                </div>
                <Switch
                  checked={generateProposal}
                  onCheckedChange={setGenerateProposal}
                  className="cursor-pointer"
                  disabled={isPending}
                />
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="p-3 sm:p-4 sm:px-6 border-t border-border/60 dark:border-border shrink-0 bg-muted/15 sm:bg-card dark:bg-card flex flex-row items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsOpen(false)}
            disabled={isPending}
            className="cursor-pointer dark:border-border dark:hover:bg-[#121622]"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={isPending}
            className="prava-btn-primary h-8 px-4 text-xs font-semibold shadow-xs cursor-pointer"
          >
            {isPending && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
            Create Trip
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
    </Dialog>
  );
}
