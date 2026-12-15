"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  ChevronDown,
  ChevronUp,
  Copy,
  Loader2,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Tag,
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
import { MarkdownRenderer } from "@/features/blog";
import { EditNoteDialog } from "./edit-note-dialog";

import { deleteNote, togglePinNote } from "../actions";

import type { Note } from "@prisma/client";

interface NoteCardProps {
  item: Note;
}

export function NoteCard({ item }: NoteCardProps) {
  const router = useRouter();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isPinning, startPinning] = useTransition();

  const handleDelete = async () => {
    const res = await deleteNote({ id: item.id, tripId: item.tripId });
    if (res.success) {
      toast.success("Note deleted.");
      setIsDeleteOpen(false);
      router.refresh();
    } else {
      toast.error(res.error || "Failed to delete note.");
    }
  };

  const handleTogglePin = () => {
    startPinning(async () => {
      await togglePinNote({
        id: item.id,
        tripId: item.tripId,
        isPinned: !item.isPinned,
      });
      toast.success(item.isPinned ? "Note unpinned." : "Note pinned to top!");
      router.refresh();
    });
  };

  const handleCopyContent = () => {
    navigator.clipboard.writeText(`${item.title}\n\n${item.content}`);
    toast.success("Note copied to clipboard!");
  };

  const isLongNote = item.content.length > 250 || item.content.split("\n").length > 5;

  return (
    <>
      <div
        className={`group relative flex flex-col justify-between rounded-sm prava-card-surface overflow-hidden ${
          item.isPinned ? "border-primary/65 hover:border-primary" : ""
        }`}
      >
        {/* Pinned top accent */}
        {item.isPinned && (
          <div className="h-1 w-full bg-primary" />
        )}

        <div className="p-4 space-y-2.5 flex-1">
          {/* Header row: Title + Actions Menu */}
          <div className="flex items-start justify-between gap-2">
            <h4 className="text-sm font-bold text-foreground leading-snug tracking-tight min-w-0 flex-1">
              {item.title}
            </h4>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-foreground cursor-pointer -mr-1 -mt-1 shrink-0 rounded-xs hover:bg-muted"
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                  <span className="sr-only">Note Options</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="rounded-sm">
                <DropdownMenuItem onClick={handleTogglePin} disabled={isPinning} className="cursor-pointer text-xs">
                  {isPinning ? (
                    <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
                  ) : item.isPinned ? (
                    <PinOff className="h-3.5 w-3.5 mr-2" />
                  ) : (
                    <Pin className="h-3.5 w-3.5 mr-2" />
                  )}
                  {item.isPinned ? "Unpin Note" : "Pin to Top"}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleCopyContent} className="cursor-pointer text-xs">
                  <Copy className="h-3.5 w-3.5 mr-2" />
                  Copy Note
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setIsEditOpen(true)} className="cursor-pointer text-xs">
                  <Pencil className="h-3.5 w-3.5 mr-2" />
                  Edit Note
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => setIsDeleteOpen(true)}
                  className="text-destructive focus:text-destructive cursor-pointer text-xs"
                >
                  <Trash2 className="h-3.5 w-3.5 mr-2" />
                  Delete Note
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Markdown Content */}
          <div className="relative pt-0.5">
            <div
              className={`text-xs text-muted-foreground leading-relaxed transition-all ${
                !isExpanded && isLongNote ? "max-h-28 overflow-hidden" : ""
              }`}
            >
              <MarkdownRenderer content={item.content} />
            </div>

            {!isExpanded && isLongNote && (
              <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-card to-transparent pointer-events-none" />
            )}
          </div>
        </div>

        {/* Footer: Category & Pinned badges, Date, Read more & Copy */}
        <div className="px-4 py-2.5 flex items-center justify-between gap-2 flex-wrap text-[11px] text-muted-foreground border-t border-border/50 bg-muted/15">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            <span className="inline-flex items-center gap-1 text-[10px] font-medium border border-border/80 bg-muted/40 dark:bg-card-subtle text-foreground rounded-xs px-2 py-0.5">
              <Tag className="w-2.5 h-2.5 text-primary shrink-0" />
              <span>{item.category || "General"}</span>
            </span>

            {item.isPinned && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-primary text-primary-foreground rounded-xs px-1.5 py-0.5 font-mono">
                <Pin className="w-2.5 h-2.5 fill-current" />
                Pinned
              </span>
            )}

            <span className="font-mono text-[10px] text-muted-foreground">
              ·{" "}
              {new Date(item.updatedAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              })}
            </span>
          </div>

          <div className="flex items-center gap-2 ml-auto shrink-0">
            {isLongNote && (
              <button
                type="button"
                onClick={() => setIsExpanded(!isExpanded)}
                className="inline-flex items-center gap-0.5 text-primary hover:underline font-medium cursor-pointer text-[11px]"
              >
                {isExpanded ? (
                  <>
                    <span>Collapse</span>
                    <ChevronUp className="w-3 h-3" />
                  </>
                ) : (
                  <>
                    <span>Read more</span>
                    <ChevronDown className="w-3 h-3" />
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyContent}
              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer p-1 rounded-xs hover:bg-muted/60 transition-colors"
              title="Copy note"
            >
              <Copy className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      <EditNoteDialog
        item={item}
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
      />

      <ConfirmDeleteDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title="Delete Travel Note"
        description={`Are you sure you want to delete note "${item.title}"?`}
        onConfirm={handleDelete}
      />
    </>
  );
}
