"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import {
  Compass,
  Copy,
  ExternalLink,
  Globe,
  Home,
  MapPin,
  MoreHorizontal,
  Pencil,
  Plane,
  Tag,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { ConfirmDeleteDialog } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EditLinkDialog } from "./edit-link-dialog";

import { deleteLink } from "../actions";

import type { Link as PrismaLink } from "@prisma/client";

interface LinkCardProps {
  item: PrismaLink;
}

export function LinkCard({ item }: LinkCardProps) {
  const router = useRouter();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const handleDelete = async () => {
    const res = await deleteLink({ id: item.id, tripId: item.tripId! });
    if (res.success) {
      toast.success("Bookmark deleted.");
      setIsDeleteOpen(false);
      router.refresh();
    } else {
      toast.error(res.error || "Failed to delete bookmark.");
    }
  };

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(item.url);
    toast.success("URL copied to clipboard!");
  };

  const getDomainInfo = (urlStr: string) => {
    try {
      const u = new URL(urlStr);
      const host = u.hostname.toLowerCase().replace(/^www\./, "");

      if (host.includes("google.com") && u.pathname.includes("maps")) {
        return { label: "Google Maps", host, icon: MapPin };
      }
      if (host.includes("airbnb")) {
        return { label: "Airbnb", host, icon: Home };
      }
      if (host.includes("booking.com")) {
        return { label: "Booking.com", host, icon: Home };
      }
      if (host.includes("tripadvisor")) {
        return { label: "TripAdvisor", host, icon: Compass };
      }
      if (host.includes("skyscanner") || host.includes("kayak") || host.includes("expedia") || host.includes("airline")) {
        return { label: "Flights/Travel", host, icon: Plane };
      }

      return { label: host, host, icon: Globe };
    } catch {
      return { label: "External Link", host: "external", icon: Globe };
    }
  };

  const domainInfo = getDomainInfo(item.url);
  const DomainIcon = domainInfo.icon;

  return (
    <>
      <div className="group relative flex flex-col justify-between rounded-sm prava-card-surface overflow-hidden">
        <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
          <div className="space-y-2">
            {/* Header row: Title + Actions Menu */}
            <div className="flex items-start justify-between gap-3">
              <h4 className="text-sm font-bold text-foreground leading-snug line-clamp-2 tracking-tight min-w-0 flex-1">
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-primary hover:underline transition-colors"
                >
                  {item.title}
                </a>
              </h4>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-muted shrink-0 cursor-pointer -mr-1 -mt-1 rounded-xs"
                  >
                    <MoreHorizontal className="h-3.5 w-3.5" />
                    <span className="sr-only">Options</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="rounded-sm">
                  <DropdownMenuItem onClick={handleCopyUrl} className="cursor-pointer text-xs">
                    <Copy className="h-3.5 w-3.5 mr-2" />
                    Copy Link
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setIsEditOpen(true)} className="cursor-pointer text-xs">
                    <Pencil className="h-3.5 w-3.5 mr-2" />
                    Edit Bookmark
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setIsDeleteOpen(true)}
                    className="text-destructive focus:text-destructive cursor-pointer text-xs"
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-2" />
                    Delete Bookmark
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Description */}
            {item.description && (
              <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                {item.description}
              </p>
            )}
          </div>

          {/* Domain & Category Badges shifted to bottom of main card content */}
          <div className="flex items-center gap-1.5 flex-wrap pt-1">
            <span className="inline-flex items-center gap-1 text-[10px] font-medium border rounded-xs px-2 py-0.5 text-primary dark:text-sky-300 bg-primary/10 border-primary/20">
              <DomainIcon className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate max-w-[130px]">{domainInfo.label}</span>
            </span>
            {item.category && (
              <Badge
                variant="outline"
                className="inline-flex items-center gap-1 text-[10px] font-medium rounded-xs px-2 py-0.5 border-border/80 bg-muted/40 dark:bg-card-subtle text-foreground"
              >
                <Tag className="w-2.5 h-2.5 text-primary shrink-0" />
                <span>{item.category}</span>
              </Badge>
            )}
          </div>
        </div>

        {/* Footer Link & Copy */}
        <div className="px-4 py-2.5 border-t border-border/50 bg-muted/15 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={handleCopyUrl}
            className="text-muted-foreground hover:text-foreground text-[11px] inline-flex items-center gap-1 font-medium cursor-pointer"
            title="Copy URL"
          >
            <Copy className="w-3 h-3" />
            <span className="font-mono text-[10px] truncate max-w-[140px]">{domainInfo.host}</span>
          </button>

          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline text-xs"
          >
            <span>Visit Link</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      <EditLinkDialog
        item={item}
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
      />

      <ConfirmDeleteDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title="Delete Reference Link"
        description={`Are you sure you want to delete "${item.title}"?`}
        onConfirm={handleDelete}
      />
    </>
  );
}
