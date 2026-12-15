"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  CheckCircle2,
  CheckSquare,
  Clock,
  Filter,
  ListTodo,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AddTaskDialog } from "./add-task-dialog";
import { TaskItem } from "./task-item";

import { useWorkspaceAi } from "../../context/workspace-ai-context";

import { generateAiChecklist, seedEssentialChecklist } from "../actions";

import type { ChecklistItem } from "@prisma/client";

interface ChecklistViewProps {
  tripId: string;
  items: ChecklistItem[];
}

export function ChecklistView({ tripId, items }: ChecklistViewProps) {
  const router = useRouter();
  const { setUserQuota } = useWorkspaceAi();
  const [filter, setFilter] = useState<"ALL" | "PENDING" | "COMPLETED">("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [isSeeding, startSeeding] = useTransition();
  const [isAiGenerating, startAiGenerating] = useTransition();

  const categories = useMemo(() => {
    return Array.from(new Set(items.map((i) => i.category || "General")));
  }, [items]);

  const completedCount = useMemo(() => {
    return items.filter((i) => i.isCompleted).length;
  }, [items]);

  const pendingCount = items.length - completedCount;

  const percentage = useMemo(() => {
    if (items.length === 0) return 0;
    return Math.round((completedCount / items.length) * 100);
  }, [items, completedCount]);

  const readinessStatus = useMemo(() => {
    if (percentage === 100) return { label: "Ready for Departure", color: "text-primary bg-primary/10 border-primary/25" };
    if (percentage >= 80) return { label: "Final Touches", color: "text-sky-500 bg-sky-500/10 border-sky-500/20" };
    if (percentage >= 40) return { label: "Preparations Underway", color: "text-amber-500 bg-amber-500/10 border-amber-500/20" };
    return { label: "Getting Started", color: "text-muted-foreground bg-muted/50 border-border" };
  }, [percentage]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const itemCat = item.category || "General";
      const matchesFilter =
        filter === "PENDING"
          ? !item.isCompleted
          : filter === "COMPLETED"
            ? item.isCompleted
            : true;
      const matchesCat = categoryFilter === "ALL" ? true : itemCat === categoryFilter;
      const matchesSearch =
        q === ""
          ? true
          : item.title.toLowerCase().includes(q) || itemCat.toLowerCase().includes(q);
      return matchesFilter && matchesCat && matchesSearch;
    });
  }, [items, filter, categoryFilter, searchQuery]);

  const groupedCategories = useMemo(() => {
    const map = new Map<string, ChecklistItem[]>();

    filteredItems.forEach((item) => {
      const cat = item.category || "General";
      const list = map.get(cat) || [];
      list.push(item);
      map.set(cat, list);
    });

    return Array.from(map.entries());
  }, [filteredItems]);

  const handleSeedEssentials = () => {
    if (isSeeding || isAiGenerating) return;
    startSeeding(async () => {
      const res = await seedEssentialChecklist(tripId);
      if (res.success) {
        if (res.count && res.count > 0) {
          toast.success(`Added ${res.count} essential travel tasks!`);
        } else {
          toast.info(res.message || "All starter essentials are already in your checklist.");
        }
        router.refresh();
      } else {
        toast.error(res.error || "Failed to add starter checklist");
      }
    });
  };

  const handleGenerateAi = () => {
    if (items.length > 0 || isAiGenerating || isSeeding) return;
    startAiGenerating(async () => {
      const res = await generateAiChecklist(tripId);
      if (res.success) {
        if (res.userQuota) {
          setUserQuota(res.userQuota);
        }
        if (res.count && res.count > 0) {
          toast.success(`Generated ${res.count} travel items (${res.creditsCost || 3} credits used)`);
        } else {
          toast.info(res.message || "All suggested items are already in your checklist.");
        }
        router.refresh();
      } else {
        toast.error(res.error || "Failed to generate AI checklist");
      }
    });
  };

  if (items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Compact Section Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <span className="font-sans text-[11px] font-semibold tracking-widest text-primary uppercase">
              Preparation Roadmap
            </span>
            <span className="px-2 py-0.5 rounded-sm text-[10px] font-semibold bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950 tabular-nums">
              0 Tasks
            </span>
          </div>
          <div className="flex items-center justify-end gap-1.5 sm:gap-2 flex-nowrap shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={handleGenerateAi}
              disabled={isAiGenerating || isSeeding}
              title="Generate tailored checklist with AI (3 credits)"
              aria-label="AI Packing List"
              className="h-8 w-8 px-0 sm:w-auto sm:px-3 gap-1.5 text-xs font-semibold rounded-sm border-primary/40 text-primary hover:bg-primary/10 dark:bg-primary/10 dark:hover:bg-primary/20 cursor-pointer shadow-2xs shrink-0"
            >
              {isAiGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-primary" />}
              <span className="hidden sm:inline">AI Packing List</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleSeedEssentials}
              disabled={isSeeding || isAiGenerating}
              title="Add Starter Essentials"
              aria-label="Starter Essentials"
              className="h-8 w-8 px-0 sm:w-auto sm:px-3 gap-1.5 text-xs font-medium rounded-sm border-border dark:border-border dark:text-foreground dark:hover:bg-zinc-800/60 cursor-pointer shadow-2xs hover:bg-muted/80 shrink-0"
            >
              {isSeeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckSquare className="w-3.5 h-3.5 text-muted-foreground dark:text-muted-foreground" />}
              <span className="hidden sm:inline">Essentials</span>
            </Button>
            <AddTaskDialog
              tripId={tripId}
              trigger={
                <Button size="sm" className="h-8 px-2.5 sm:px-3 gap-1.5 text-xs font-semibold rounded-sm cursor-pointer shadow-2xs shrink-0">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Task</span>
                </Button>
              }
            />
          </div>
        </div>

        {/* Empty State Card */}
        <Card className="rounded-sm border border-dashed border-border p-12 text-center bg-card/40 shadow-2xs">
          <div className="w-12 h-12 rounded-full bg-muted/60 flex items-center justify-center mx-auto mb-3 text-muted-foreground">
            <CheckSquare className="w-6 h-6 text-primary" />
          </div>
          <h3 className="text-base font-bold text-foreground">No checklist tasks created</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
            Stay on track with packing lists, passport validity checks, visa documents, and departure day reminders.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-6">
            <Button
              variant="outline"
              size="sm"
              onClick={handleSeedEssentials}
              disabled={isSeeding}
              className="h-9 gap-1.5 text-xs font-semibold rounded-sm border-border cursor-pointer hover:bg-muted/80 shadow-2xs"
            >
              {isSeeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-primary" />}
              <span>Load 10 Essential Travel Tasks</span>
            </Button>
            <AddTaskDialog
              tripId={tripId}
              trigger={
                <Button size="sm" className="h-9 gap-1.5 text-xs font-semibold rounded-sm cursor-pointer shadow-2xs">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Custom Task</span>
                </Button>
              }
            />
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Compact Section Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="font-sans text-[11px] font-semibold tracking-widest text-primary uppercase">
            Preparation Roadmap
          </span>
          <span className="px-2 py-0.5 rounded-sm text-[10px] font-semibold bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950 tabular-nums">
            {completedCount}/{items.length} Done ({percentage}%)
          </span>
        </div>

        {/* Action Triggers (AI Packing List omitted once checklist items exist) */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0 flex-nowrap">
          <Button
            variant="outline"
            size="sm"
            onClick={handleSeedEssentials}
            disabled={isSeeding}
            title="Add Starter Essentials"
            aria-label="Add Starter Essentials"
            className="h-8 w-8 px-0 sm:w-auto sm:px-3 gap-1.5 text-xs font-medium rounded-sm border-border cursor-pointer hover:bg-muted/80 shadow-2xs shrink-0"
          >
            {isSeeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckSquare className="w-3.5 h-3.5 text-muted-foreground dark:text-muted-foreground" />}
            <span className="hidden sm:inline">+ Essentials</span>
          </Button>

          <AddTaskDialog
            tripId={tripId}
            trigger={
              <Button
                size="sm"
                className="h-8 px-2.5 sm:px-3 gap-1.5 text-xs font-semibold rounded-sm cursor-pointer shadow-2xs shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Task</span>
              </Button>
            }
          />
        </div>
      </div>

      {/* 3-Stat Metric Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <Card className="rounded-sm prava-card-surface p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground dark:text-muted-foreground flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-primary" /> Readiness Score
            </span>
            <span className={`text-[10px] font-medium border rounded-xs px-1.5 py-0.5 ${readinessStatus.color}`}>
              {readinessStatus.label}
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono tracking-tight text-foreground dark:text-foreground tabular-nums">
              {percentage}%
            </span>
            <span className="text-xs text-muted-foreground dark:text-muted-foreground">completed</span>
          </div>
          <div className="h-1.5 w-full rounded-xs bg-muted dark:bg-zinc-800 overflow-hidden mt-2.5">
            <div
              className={`h-full rounded-xs transition-all duration-300 ${percentage === 100 ? "bg-primary" : percentage >= 50 ? "bg-primary" : "bg-sky-500"
                }`}
              style={{ width: `${percentage}%` }}
            />
          </div>
        </Card>

        <Card className="rounded-sm prava-card-surface p-4">
          <span className="text-xs font-medium text-muted-foreground dark:text-muted-foreground flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-primary" /> Tasks Remaining
          </span>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono tracking-tight text-foreground dark:text-foreground tabular-nums">
              {pendingCount}
            </span>
            <span className="text-xs text-muted-foreground dark:text-muted-foreground">pending</span>
          </div>
          <p className="text-[11px] text-muted-foreground dark:text-muted-foreground mt-1 truncate">
            {pendingCount === 0 ? "All items checked off!" : "Pending action items before trip"}
          </p>
        </Card>

        <Card className="rounded-sm prava-card-surface p-4">
          <span className="text-xs font-medium text-muted-foreground dark:text-muted-foreground flex items-center gap-1.5">
            <ListTodo className="w-3.5 h-3.5 text-primary" /> Total Categories
          </span>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono tracking-tight text-foreground dark:text-foreground tabular-nums">
              {groupedCategories.length}
            </span>
            <span className="text-xs text-muted-foreground dark:text-muted-foreground">groups</span>
          </div>
          <p className="text-[11px] text-muted-foreground dark:text-muted-foreground mt-1 truncate">
            {completedCount} total tasks fulfilled
          </p>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Left: Search Input */}
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground dark:text-zinc-500" />
          <Input
            placeholder="Search tasks or categories..."
            className="pl-8.5 pr-8 h-9 text-xs rounded-sm bg-background border-border text-foreground"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground dark:text-zinc-500 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Right: Category & Status Dropdowns */}
        <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="h-9 w-full sm:w-[180px] text-xs rounded-sm bg-background border-border text-foreground cursor-pointer">
              <Tag className="w-3.5 h-3.5 text-muted-foreground mr-1.5 shrink-0" />
              <SelectValue placeholder="All Categories" />
            </SelectTrigger>
            <SelectContent className="rounded-sm bg-card border-border">
              <SelectItem value="ALL" className="text-xs cursor-pointer">
                All Categories ({items.length})
              </SelectItem>
              {categories.map((cat) => {
                const count = items.filter((i) => (i.category || "General") === cat).length;
                return (
                  <SelectItem key={cat} value={cat} className="text-xs cursor-pointer">
                    {cat} ({count})
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>

          <Select
            value={filter}
            onValueChange={(val) => setFilter(val as "ALL" | "PENDING" | "COMPLETED")}
          >
            <SelectTrigger className="h-9 w-full sm:w-[165px] text-xs rounded-sm bg-background border-border text-foreground cursor-pointer">
              <Filter className="w-3.5 h-3.5 text-muted-foreground mr-1.5 shrink-0" />
              <SelectValue placeholder="All Tasks" />
            </SelectTrigger>
            <SelectContent className="rounded-sm bg-card border-border">
              <SelectItem value="ALL" className="text-xs cursor-pointer">
                All Tasks ({items.length})
              </SelectItem>
              <SelectItem value="PENDING" className="text-xs cursor-pointer">
                To Do ({pendingCount})
              </SelectItem>
              <SelectItem value="COMPLETED" className="text-xs cursor-pointer">
                Completed ({completedCount})
              </SelectItem>
            </SelectContent>
          </Select>

          {(filter !== "ALL" || categoryFilter !== "ALL") && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setFilter("ALL");
                setCategoryFilter("ALL");
              }}
              className="col-span-2 sm:col-span-1 h-8 sm:h-9 px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Categorized Tasks Groups */}
      <div className="space-y-6">
        {groupedCategories.length === 0 ? (
          <Card className="rounded-sm border border-dashed border-border/80 dark:border-border p-8 text-center bg-card/40 dark:bg-card">
            <p className="text-sm font-semibold text-foreground dark:text-foreground">
              No {filter === "PENDING" ? "pending" : filter === "COMPLETED" ? "completed" : ""} tasks found
            </p>
            <p className="text-xs text-muted-foreground dark:text-muted-foreground mt-1">
              Try adjusting your search query or reset the category and status filters.
            </p>
            <div className="mt-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setFilter("ALL");
                  setCategoryFilter("ALL");
                }}
                className="h-8 text-xs rounded-sm cursor-pointer"
              >
                Reset Filters
              </Button>
            </div>
          </Card>
        ) : (
          groupedCategories.map(([category, catItems]) => {
            const catCompleted = catItems.filter((i) => i.isCompleted).length;

            return (
              <div key={category} className="space-y-2">
                <div className="flex items-center justify-between pb-1.5 border-b border-border/60 dark:border-border">
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground dark:text-muted-foreground font-mono">
                      {category}
                    </h4>
                    <span className="text-[11px] font-mono text-muted-foreground dark:text-zinc-500">
                      ({catItems.length})
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-muted-foreground dark:text-muted-foreground">
                    {catCompleted}/{catItems.length} done
                  </span>
                </div>

                <div className="space-y-1.5">
                  {catItems.map((item) => (
                    <TaskItem key={item.id} item={item} />
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
