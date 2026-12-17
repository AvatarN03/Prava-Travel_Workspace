"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import type { Link as PrismaLink } from "@prisma/client";
import {
  Bookmark,
  Compass,
  ExternalLink,
  FolderPlus,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { ConfirmDeleteDialog } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AddVaultLinkDialog } from "./add-vault-link-dialog";
import { AttachToTripDialog } from "./attach-to-trip-dialog";
import { EditVaultLinkDialog } from "./edit-vault-link-dialog";

import { deleteVaultLink } from "../actions";
import { VAULT_CATEGORIES } from "../schema";

interface VaultViewProps {
  initialLinks: PrismaLink[];
}

function getVaultCategoryBadgeClass(category: string): string {
  if (category === "Emergency & Safety") {
    return "bg-red-900 text-white border-red-900";
  }
  return "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:border-primary/30 dark:bg-primary/10 dark:text-sky-300";
}

export function VaultView({ initialLinks }: VaultViewProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");

  const [editingLink, setEditingLink] = useState<PrismaLink | null>(null);
  const [attachingLink, setAttachingLink] = useState<PrismaLink | null>(null);
  const [deletingLink, setDeletingLink] = useState<PrismaLink | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: initialLinks.length };
    initialLinks.forEach((l) => {
      const key = l.category || "Resource";
      counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }, [initialLinks]);

  const filteredLinks = useMemo(() => {
    return initialLinks.filter((link) => {
      const matchesCategory =
        selectedCategory === "ALL" || link.category === selectedCategory;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        link.title.toLowerCase().includes(q) ||
        link.url.toLowerCase().includes(q) ||
        (link.description && link.description.toLowerCase().includes(q));
      return matchesCategory && matchesSearch;
    });
  }, [initialLinks, selectedCategory, searchQuery]);

  const handleDelete = async () => {
    if (!deletingLink) return;
    try {
      setIsDeleting(true);
      const res = await deleteVaultLink(deletingLink.id);
      if (res.success) {
        toast.success("Bookmark removed from Vault.");
        setDeletingLink(null);
        router.refresh();
      } else {
        toast.error(res.error || "Failed to remove link.");
      }
    } catch {
      toast.error("An unexpected error occurred.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="space-y-3 pb-3 border-b border-border">
        <div>
          <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-primary" />
            Travel Resource Vault
          </h2>
          <p className="hidden sm:block text-xs text-muted-foreground mt-0.5">
            Save reusable visa portals, transit passes, booking tools, and travel guides to attach across your trips.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search vault bookmarks & URLs..."
              className="pl-8 h-9 text-xs bg-background border-border text-foreground"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
            <Select
              value={selectedCategory}
              onValueChange={setSelectedCategory}
            >
              <SelectTrigger
                aria-label="Filter vault bookmarks by category"
                className="flex-1 min-w-0 sm:flex-none sm:w-[205px] h-9 text-xs whitespace-nowrap cursor-pointer bg-background border-border text-foreground"
              >
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL" className="text-xs cursor-pointer">
                  All Categories ({categoryCounts.ALL})
                </SelectItem>
                {VAULT_CATEGORIES.map((cat) => (
                  <SelectItem key={cat.value} value={cat.value} className="text-xs cursor-pointer">
                    <span className="inline-flex items-center justify-between gap-2 whitespace-nowrap">
                      <span>{cat.label}</span>
                      <span className="text-[10px] font-mono text-muted-foreground">
                        ({categoryCounts[cat.value] ?? 0})
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <AddVaultLinkDialog />
          </div>
        </div>
      </div>

      {/* Vault Grid or Empty State */}
      {filteredLinks.length === 0 ? (
        <Card className="border-dashed rounded-md bg-card">
          <CardHeader className="text-center py-14">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md bg-primary/10 text-primary mb-3">
              <Bookmark className="h-6 w-6" />
            </div>
            <CardTitle className="text-base font-bold text-foreground">
              {initialLinks.length === 0
                ? "Your Travel Resource Vault is empty"
                : "No matching vault bookmarks"}
            </CardTitle>
            <CardDescription className="max-w-md mx-auto text-xs mt-1 text-muted-foreground">
              {initialLinks.length === 0
                ? "Save visa application portals, packing checklists, train pass tools, and travel blogs here to easily attach them to future trips."
                : "Try adjusting your search keywords or category filter."}
            </CardDescription>
          </CardHeader>
          {initialLinks.length === 0 && (
            <CardContent className="flex justify-center pb-14">
              <AddVaultLinkDialog
                trigger={
                  <Button
                    size="sm"
                    className="gap-1.5 cursor-pointer font-medium bg-sky-600 text-white hover:bg-sky-700 dark:bg-primary dark:text-zinc-950 dark:hover:bg-primary/90"
                  >
                    <Plus className="w-4 h-4" />
                    Save Your First Link
                  </Button>
                }
              />
            </CardContent>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredLinks.map((link) => {
            const categoryLabel = link.category || "Resource";
            const categoryBadgeClass = getVaultCategoryBadgeClass(categoryLabel);

            return (
              <Card
                key={link.id}
                className="prava-card-surface flex flex-col justify-between transition-colors shadow-xs"
              >
                <CardHeader className="p-4 pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold text-foreground line-clamp-1">
                        {link.title}
                      </h3>
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline truncate max-w-full mt-0.5"
                      >
                        <span className="truncate">{link.url.replace(/^https?:\/\//, "")}</span>
                        <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                      </a>
                    </div>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-muted-foreground hover:text-foreground cursor-pointer -mr-1 shrink-0"
                        >
                          <MoreVertical className="w-3.5 h-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="text-xs">
                        <DropdownMenuItem
                          className="cursor-pointer gap-2"
                          onClick={() => setAttachingLink(link)}
                        >
                          <FolderPlus className="w-3.5 h-3.5 text-primary" />
                          Attach to Trip...
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="cursor-pointer gap-2"
                          onClick={() => setEditingLink(link)}
                        >
                          <Pencil className="w-3.5 h-3.5 text-muted-foreground" />
                          Edit Details
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="cursor-pointer gap-2 text-destructive focus:text-destructive"
                          onClick={() => setDeletingLink(link)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete Bookmark
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </CardHeader>

                <CardContent className="p-4 pt-1 flex-1 flex flex-col justify-between gap-3">
                  {link.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                      {link.description}
                    </p>
                  )}

                  <div className="space-y-2.5 mt-auto">
                    <div>
                      <Badge
                        variant="outline"
                        className={`text-[10px] font-medium px-2 py-0.5 border ${categoryBadgeClass}`}
                      >
                        {categoryLabel}
                      </Badge>
                    </div>

                    <div className="pt-2 border-t border-border/50 flex items-center justify-between gap-2">
                      <span className="text-[10px] text-muted-foreground">
                        Saved {new Date(link.createdAt).toLocaleDateString()}
                      </span>

                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs gap-1.5 cursor-pointer font-medium hover:border-primary/40"
                        onClick={() => setAttachingLink(link)}
                      >
                        <Compass className="w-3 h-3" />
                        Attach to Trip
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Dialogs */}
      {editingLink && (
        <EditVaultLinkDialog
          item={editingLink}
          open={!!editingLink}
          onOpenChange={(open) => !open && setEditingLink(null)}
        />
      )}

      {attachingLink && (
        <AttachToTripDialog
          item={attachingLink}
          open={!!attachingLink}
          onOpenChange={(open) => !open && setAttachingLink(null)}
        />
      )}

      {deletingLink && (
        <ConfirmDeleteDialog
          open={!!deletingLink}
          onOpenChange={(open) => !open && setDeletingLink(null)}
          title="Delete Vault Bookmark"
          description={`Are you sure you want to remove "${deletingLink.title}" from your Travel Resource Vault?`}
          onConfirm={handleDelete}
          isDeleting={isDeleting}
        />
      )}
    </div>
  );
}
