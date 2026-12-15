"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import {
  Car,
  CircleHelp,
  Coins,
  Compass,
  Download,
  Filter,
  Hotel,
  MoreHorizontal,
  Pencil,
  Plane,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  Target,
  Trash2,
  TrendingUp,
  Utensils,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { ConfirmDeleteDialog } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { AddExpenseDialog } from "./add-expense-dialog";
import { EditExpenseDialog } from "./edit-expense-dialog";
import {
  ExpenseCategoryChart,
  type ExpenseCategoryDatum,
} from "./expense-category-chart";

import { getCurrencyConfig } from "@/lib/utils/currency";
import { deleteExpense, updateTripBudget } from "../actions";

import type { Expense } from "@prisma/client";

interface ExpenseTrackerProps {
  tripId: string;
  items: Expense[];
  userCurrency?: string;
  fxRates?: Record<string, number>;
  tripTitle?: string;
  initialBudget?: number | null;
}

const CAT_CONFIG: Record<
  string,
  {
    label: string;
    shortLabel: string;
    hex: string;
    icon: React.ElementType;
  }
> = {
  FOOD: { label: "Food & Dining", shortLabel: "Food", hex: "#0284c7", icon: Utensils },
  TRANSPORT: { label: "Transport", shortLabel: "Transit", hex: "#38bdf8", icon: Car },
  ACCOMMODATION: { label: "Accommodation", shortLabel: "Lodging", hex: "#2D9BF0", icon: Hotel },
  FLIGHT: { label: "Flights", shortLabel: "Flights", hex: "#1d4ed8", icon: Plane },
  ACTIVITIES: { label: "Activities", shortLabel: "Activities", hex: "#6366f1", icon: Compass },
  SHOPPING: { label: "Shopping", shortLabel: "Shopping", hex: "#818cf8", icon: ShoppingBag },
  OTHER: { label: "Other / Misc", shortLabel: "Other", hex: "#64748b", icon: CircleHelp },
};

function ExpenseActionsMenu({
  onEdit,
  onDelete,
}: {
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-muted-foreground hover:text-foreground cursor-pointer rounded-xs shrink-0"
        >
          <MoreHorizontal className="h-3.5 w-3.5" />
          <span className="sr-only">Actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="rounded-sm bg-card border-border">
        <DropdownMenuItem onClick={onEdit} className="cursor-pointer text-xs">
          <Pencil className="h-3.5 w-3.5 mr-2" />
          Edit Expense
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={onDelete}
          className="text-destructive focus:text-destructive cursor-pointer text-xs"
        >
          <Trash2 className="h-3.5 w-3.5 mr-2" />
          Delete Expense
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ExpenseTracker({
  tripId,
  items,
  userCurrency = "INR",
  fxRates = {},
  tripTitle = "Trip",
  initialBudget = null,
}: ExpenseTrackerProps) {
  const router = useRouter();
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [deletingExpense, setDeletingExpense] = useState<Expense | null>(null);
  const [budgetGoal, setBudgetGoal] = useState<number | null>(initialBudget ?? null);
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState("");
  const [isSavingBudget, setIsSavingBudget] = useState(false);

  const { symbol: currencySymbol, locale: currencyLocale } = useMemo(
    () => getCurrencyConfig(userCurrency),
    [userCurrency]
  );

  // Convert an amount in `fromCurrency` to `userCurrency`
  const convertToUserCurrency = useCallback(
    (amount: number, fromCurrency: string): number => {
      const cleanFrom = fromCurrency?.toUpperCase() || "USD";
      const cleanUser = userCurrency?.toUpperCase() || "INR";

      if (cleanFrom === cleanUser) return amount;
      const rate = fxRates[cleanFrom];
      if (rate && rate > 0) {
        return amount / rate;
      }
      return amount; // fallback if rate unavailable
    },
    [userCurrency, fxRates]
  );

  // Compute Total Spent strictly converted to user's preferred currency
  const totalSpentInUserCurrency = useMemo(() => {
    return items.reduce((acc, curr) => {
      return acc + convertToUserCurrency(curr.amount, curr.currency);
    }, 0);
  }, [items, convertToUserCurrency]);

  // Category totals converted to userCurrency
  const categoryTotals = useMemo(() => {
    const map = new Map<string, number>();
    items.forEach((item) => {
      const converted = convertToUserCurrency(item.amount, item.currency);
      map.set(item.category, (map.get(item.category) || 0) + converted);
    });
    return map;
  }, [items, convertToUserCurrency]);

  const sortedCategories = useMemo(() => {
    return Array.from(categoryTotals.entries())
      .filter(([, amount]) => amount > 0)
      .sort((a, b) => b[1] - a[1]);
  }, [categoryTotals]);

  const categoryChartData: ExpenseCategoryDatum[] = useMemo(() => {
    return sortedCategories.map(([category, amount]) => {
      const cfg = CAT_CONFIG[category] || CAT_CONFIG.OTHER;
      const count = items.filter((i) => i.category === category).length;
      const pct = totalSpentInUserCurrency > 0 ? (amount / totalSpentInUserCurrency) * 100 : 0;

      return {
        category,
        label: cfg.label,
        shortLabel: cfg.shortLabel,
        amount,
        pct,
        count,
        hex: cfg.hex,
        icon: cfg.icon,
      };
    });
  }, [sortedCategories, items, totalSpentInUserCurrency]);

  const topCategory = useMemo(() => {
    let top = "None";
    let max = 0;
    categoryTotals.forEach((val, cat) => {
      if (val > max) {
        max = val;
        top = CAT_CONFIG[cat]?.label || cat;
      }
    });
    return { name: top, amount: max };
  }, [categoryTotals]);

  // Unique currencies used in this trip
  const usedCurrencies = useMemo(() => {
    return Array.from(new Set(items.map((i) => i.currency.toUpperCase())));
  }, [items]);

  // Filtered expenses (client-side synchronous search, zero debounce)
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchesCat = categoryFilter === "ALL" ? true : item.category === categoryFilter;
      if (!matchesCat) return false;
      if (q === "") return true;

      const cfg = CAT_CONFIG[item.category] || CAT_CONFIG.OTHER;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.notes && item.notes.toLowerCase().includes(q)) ||
        (item.paidBy && item.paidBy.toLowerCase().includes(q)) ||
        cfg.label.toLowerCase().includes(q) ||
        item.currency.toLowerCase().includes(q)
      );
    });
  }, [items, categoryFilter, searchQuery]);

  // 1-Click CSV Export
  const handleExportCsv = () => {
    if (items.length === 0) {
      toast.info("No expenses to export.");
      return;
    }

    const headers = [
      "Date",
      "Title",
      "Category",
      "Amount",
      "Currency",
      "Converted Amount",
      "Home Currency",
      "Paid By",
      "Notes",
    ];
    const rows = items.map((item) => {
      const converted = convertToUserCurrency(item.amount, item.currency);
      return [
        new Date(item.date).toISOString().split("T")[0],
        `"${item.title.replace(/"/g, '""')}"`,
        item.category,
        item.amount.toFixed(2),
        item.currency,
        converted.toFixed(2),
        userCurrency,
        `"${(item.paidBy || "").replace(/"/g, '""')}"`,
        `"${(item.notes || "").replace(/"/g, '""')}"`,
      ].join(",");
    });

    const csvContent = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `expenses-${tripTitle.toLowerCase().replace(/[^a-z0-9]/g, "-")}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Expenses exported to CSV!");
  };

  const handleSetBudget = async () => {
    const cleaned = budgetInput.replace(/[^0-9.]/g, "");
    const parsed = parseFloat(cleaned);
    if (isNaN(parsed) || parsed <= 0) {
      toast.error("Please enter a valid budget amount greater than 0");
      return;
    }

    setIsSavingBudget(true);
    try {
      const res = await updateTripBudget(tripId, parsed);
      if (res?.success) {
        setBudgetGoal(parsed);
        setIsEditingBudget(false);
        toast.success(`Target budget set to ${currencySymbol}${parsed.toLocaleString()}`);
        router.refresh();
      } else {
        toast.error(res?.error || "Failed to update budget");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update budget");
    } finally {
      setIsSavingBudget(false);
    }
  };

  const handleClearBudget = async () => {
    setIsSavingBudget(true);
    try {
      const res = await updateTripBudget(tripId, null);
      if (res.success) {
        setBudgetGoal(null);
        setBudgetInput("");
        setIsEditingBudget(false);
        toast.success("Budget goal removed");
        router.refresh();
      } else {
        toast.error(res.error || "Failed to remove budget");
      }
    } catch {
      toast.error("Failed to remove budget");
    } finally {
      setIsSavingBudget(false);
    }
  };

  const budgetUsedPct = budgetGoal ? Math.round((totalSpentInUserCurrency / budgetGoal) * 100) : 0;
  const isOverBudget = budgetGoal ? totalSpentInUserCurrency > budgetGoal : false;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Compact Financial Ledger Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="font-sans text-[11px] font-semibold tracking-widest text-primary uppercase">
            Financial Ledger
          </span>
          <span className="px-2 py-0.5 rounded-sm text-[10px] font-semibold bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950 tabular-nums">
            {items.length} {items.length === 1 ? "Expense" : "Expenses"}
          </span>
        </div>

        {/* Action Triggers */}
        <div className="flex items-center justify-end gap-2 w-full sm:w-auto shrink-0">
          {items.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              className="h-8 gap-1.5 text-xs font-medium rounded-sm border-border cursor-pointer hover:bg-muted/80 shadow-2xs text-foreground shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-muted-foreground" />
              <span>Export CSV</span>
            </Button>
          )}

          <AddExpenseDialog
            tripId={tripId}
            defaultCurrency={userCurrency}
            trigger={
              <Button
                size="sm"
                className="h-8 gap-1.5 text-xs font-semibold rounded-sm cursor-pointer shadow-2xs shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Record Expense</span>
              </Button>
            }
          />
        </div>
      </div>

      {/* 4-Stat Metric Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        {/* Total Spent in User Currency */}
        <Card className="rounded-sm prava-card-surface p-3 sm:p-4 min-w-0">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-medium text-muted-foreground flex items-center gap-1.5 min-w-0 truncate">
              <Receipt className="w-3.5 h-3.5 text-primary shrink-0" />
              <span className="truncate">Total Spent</span>
            </span>
            {usedCurrencies.length > 1 && (
              <Badge className="text-[10px] font-mono gap-1 rounded-sm px-1.5 py-0.5 bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950 border-transparent shrink-0">
                <Coins className="w-2.5 h-2.5 text-primary" />
                {usedCurrencies.length} FX
              </Badge>
            )}
          </div>
          <div className="mt-2 sm:mt-2.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 min-w-0">
            <span className="text-lg sm:text-2xl font-bold font-mono tracking-tight text-foreground tabular-nums break-all">
              {currencySymbol}
              {totalSpentInUserCurrency.toLocaleString(currencyLocale, {
                minimumFractionDigits: 0,
                maximumFractionDigits: 2,
              })}
            </span>
            <span className="text-[10px] sm:text-xs font-semibold text-muted-foreground font-mono shrink-0">
              {userCurrency}
            </span>
          </div>
          <p className="text-[10px] sm:text-[11px] text-muted-foreground mt-1 truncate">
            {items.length} receipt{items.length === 1 ? "" : "s"} converted
          </p>
        </Card>

        {/* Target Budget Meter */}
        <Card className="rounded-sm prava-card-surface p-3 sm:p-4 flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-medium text-muted-foreground flex items-center gap-1.5 min-w-0 truncate">
              <Target className="w-3.5 h-3.5 text-primary shrink-0" />
              <span className="truncate">Budget Goal</span>
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {budgetGoal && !isEditingBudget && (
                <button
                  type="button"
                  onClick={handleClearBudget}
                  disabled={isSavingBudget}
                  className="text-[10px] text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                  title="Remove budget goal"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setBudgetInput(budgetGoal ? String(budgetGoal) : "");
                  setIsEditingBudget(!isEditingBudget);
                }}
                className="text-[11px] text-primary hover:underline font-medium cursor-pointer"
              >
                {budgetGoal ? (isEditingBudget ? "Cancel" : "Edit") : "+ Set"}
              </button>
            </div>
          </div>

          {isEditingBudget ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSetBudget();
              }}
              className="mt-2 flex flex-wrap sm:flex-nowrap items-center gap-1.5"
            >
              <Input
                type="text"
                inputMode="decimal"
                placeholder="e.g. 2000"
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSetBudget();
                  }
                  if (e.key === "Escape") {
                    setIsEditingBudget(false);
                  }
                }}
                autoFocus
                className="h-7 text-xs font-mono rounded-xs min-w-0 flex-1"
                disabled={isSavingBudget}
              />
              <Button
                type="submit"
                size="sm"
                disabled={isSavingBudget}
                className="h-7 px-2.5 text-xs rounded-xs cursor-pointer shrink-0 font-medium"
              >
                {isSavingBudget ? "..." : "Save"}
              </Button>
            </form>
          ) : budgetGoal ? (
            <div className="mt-2 min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-x-1.5 text-xs">
                <span className="text-base sm:text-lg font-bold text-foreground font-mono tabular-nums truncate">
                  {currencySymbol}
                  {budgetGoal.toLocaleString(currencyLocale)}
                </span>
                <span className={`text-[11px] font-mono font-semibold shrink-0 ${isOverBudget ? "text-rose-500" : budgetUsedPct >= 85 ? "text-amber-500" : "text-primary"}`}>
                  {budgetUsedPct}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-xs bg-muted overflow-hidden mt-1.5">
                <div
                  className={`h-full rounded-xs transition-all duration-300 ${
                    isOverBudget ? "bg-rose-500" : budgetUsedPct >= 85 ? "bg-amber-500" : "bg-primary"
                  }`}
                  style={{ width: `${Math.min(100, budgetUsedPct)}%` }}
                />
              </div>
              <p className="text-[10px] text-muted-foreground mt-1 truncate">
                {isOverBudget
                  ? `Over by ${currencySymbol}${(totalSpentInUserCurrency - budgetGoal).toLocaleString(currencyLocale, { maximumFractionDigits: 0 })}`
                  : `${currencySymbol}${(budgetGoal - totalSpentInUserCurrency).toLocaleString(currencyLocale, { maximumFractionDigits: 0 })} left`}
              </p>
            </div>
          ) : (
            <div className="mt-2 sm:mt-2.5">
              <span className="text-xs sm:text-sm font-medium text-muted-foreground italic">No goal set</span>
              <p className="text-[10px] text-muted-foreground/80 mt-1 truncate">Set limit to track burn.</p>
            </div>
          )}
        </Card>

        {/* Top Category */}
        <Card className="rounded-sm prava-card-surface p-3 sm:p-4 min-w-0">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-medium text-muted-foreground flex items-center gap-1.5 min-w-0 truncate">
              <TrendingUp className="w-3.5 h-3.5 text-primary shrink-0" />
              <span className="truncate">Top Category</span>
            </span>
          </div>
          <div className="mt-2 sm:mt-2.5 flex items-baseline gap-2 min-w-0">
            <span className="text-base sm:text-lg font-bold tracking-tight text-foreground truncate">
              {topCategory.name}
            </span>
          </div>
          <p className="text-[10px] sm:text-[11px] text-muted-foreground mt-1 font-mono truncate tabular-nums">
            {topCategory.amount > 0
              ? `${currencySymbol}${topCategory.amount.toLocaleString(currencyLocale, { maximumFractionDigits: 0 })} (${totalSpentInUserCurrency > 0 ? Math.round((topCategory.amount / totalSpentInUserCurrency) * 100) : 0}%)`
              : "No expenditures"}
          </p>
        </Card>

        {/* Currencies & Average Spend */}
        <Card className="rounded-sm prava-card-surface p-3 sm:p-4 min-w-0">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-medium text-muted-foreground flex items-center gap-1.5 min-w-0 truncate">
              <Wallet className="w-3.5 h-3.5 text-primary shrink-0" />
              <span className="truncate">Average Spend</span>
            </span>
          </div>
          <div className="mt-2 sm:mt-2.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 min-w-0">
            <span className="text-lg sm:text-2xl font-bold font-mono tracking-tight text-foreground tabular-nums">
              {items.length > 0
                ? `${currencySymbol}${(totalSpentInUserCurrency / items.length).toLocaleString(currencyLocale, { maximumFractionDigits: 0 })}`
                : "—"}
            </span>
            <span className="text-[10px] sm:text-xs font-semibold text-muted-foreground font-mono shrink-0">/ item</span>
          </div>
          <p className="text-[10px] sm:text-[11px] text-muted-foreground mt-1 truncate">
            {usedCurrencies.length > 0 ? `Currencies: ${usedCurrencies.join(", ")}` : "No currencies recorded"}
          </p>
        </Card>
      </div>

      {/* Recharts Category Distribution Visual */}
      {items.length > 0 && totalSpentInUserCurrency > 0 && (
        <ExpenseCategoryChart
          data={categoryChartData}
          totalSpent={totalSpentInUserCurrency}
          userCurrency={userCurrency}
          currencySymbol={currencySymbol}
          currencyLocale={currencyLocale}
          selectedCategory={categoryFilter}
          onSelectCategory={setCategoryFilter}
        />
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Left: Search Input */}
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search title, category, payer, currency..."
            className="pl-8.5 pr-8 h-9 text-xs rounded-sm bg-background border-border text-foreground"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Right controls: Category Dropdown & Quick Count */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="h-9 w-full sm:w-[190px] text-xs rounded-sm bg-background border-border text-foreground cursor-pointer">
              <Filter className="w-3.5 h-3.5 text-muted-foreground mr-1.5 shrink-0" />
              <SelectValue placeholder="All Categories" />
            </SelectTrigger>
            <SelectContent className="rounded-sm bg-card border-border">
              <SelectItem value="ALL" className="text-xs cursor-pointer">
                All Categories ({items.length})
              </SelectItem>
              {Object.entries(CAT_CONFIG).map(([catKey, cfg]) => {
                const count = items.filter((i) => i.category === catKey).length;
                return (
                  <SelectItem key={catKey} value={catKey} className="text-xs cursor-pointer">
                    {cfg.label} ({count})
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>

          {categoryFilter !== "ALL" && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCategoryFilter("ALL")}
              className="h-9 px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Expenses Table */}
      {filteredItems.length === 0 ? (
        <Card className="rounded-sm border border-dashed border-border/80 p-10 text-center bg-card/40">
          <div className="w-10 h-10 rounded-full bg-muted/60 flex items-center justify-center mx-auto mb-3 text-muted-foreground">
            <Receipt className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-semibold text-foreground">
            {items.length === 0 ? "No expenses recorded yet" : "No matching expenses"}
          </h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
            {items.length === 0
              ? "Start logging dining, transit, accommodations, flights, and activities to build your ledger."
              : "Try adjusting your search query or reset the category filter to see all receipts."}
          </p>
          {items.length === 0 ? (
            <div className="mt-4">
              <AddExpenseDialog
                tripId={tripId}
                defaultCurrency={userCurrency}
                trigger={
                  <Button size="sm" className="h-8 gap-1.5 text-xs font-semibold rounded-sm cursor-pointer shadow-2xs">
                    <Plus className="w-3.5 h-3.5" />
                    Record First Expense
                  </Button>
                }
              />
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchQuery("");
                setCategoryFilter("ALL");
              }}
              className="mt-4 h-8 text-xs rounded-sm cursor-pointer"
            >
              Reset filters
            </Button>
          )}
        </Card>
      ) : (
        <>
          {/* Mobile & Tablet Expense Cards (< lg) */}
          <div className="lg:hidden space-y-2.5">
            {filteredItems.map((item) => {
              const cfg = CAT_CONFIG[item.category] || CAT_CONFIG.OTHER;
              const Icon = cfg.icon;
              const convertedAmount = convertToUserCurrency(item.amount, item.currency);
              const isDifferentCurrency = item.currency.toUpperCase() !== userCurrency.toUpperCase();
              const nativeCfg = getCurrencyConfig(item.currency);

              return (
                <div
                  key={item.id}
                  className="rounded-sm prava-card-surface p-3.5 space-y-2.5 overflow-hidden"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm font-semibold text-foreground leading-snug line-clamp-2 break-words">
                        {item.title}
                      </p>
                      {item.notes && (
                        <p className="text-xs text-muted-foreground line-clamp-2 break-words">
                          {item.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex items-start gap-1 shrink-0">
                      <div className="text-right">
                        <p className="text-sm font-bold font-mono text-foreground tabular-nums">
                          {nativeCfg.symbol}
                          {item.amount.toLocaleString(nativeCfg.locale, {
                            minimumFractionDigits: 0,
                            maximumFractionDigits: 2,
                          })}
                          <span className="ml-1 text-[10px] font-semibold text-muted-foreground">
                            {item.currency}
                          </span>
                        </p>
                        {isDifferentCurrency && (
                          <p className="text-[11px] font-mono text-muted-foreground tabular-nums">
                            ≈ {currencySymbol}
                            {convertedAmount.toLocaleString(currencyLocale, {
                              minimumFractionDigits: 0,
                              maximumFractionDigits: 2,
                            })}
                          </p>
                        )}
                      </div>

                      <ExpenseActionsMenu
                        onEdit={() => setEditingExpense(item)}
                        onDelete={() => setDeletingExpense(item)}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60 text-[11px] text-muted-foreground flex-wrap">
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                      <Badge
                        variant="outline"
                        className="text-[10px] font-medium rounded-xs px-2 py-0.5 gap-1 inline-flex items-center border-border/80 bg-muted/40 dark:bg-card-subtle text-foreground shrink-0"
                      >
                        <Icon className="w-3 h-3 text-primary" />
                        <span>{cfg.label}</span>
                      </Badge>
                      <span className="font-mono tabular-nums shrink-0">
                        {new Date(item.date).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                    </div>

                    <span className="px-2 py-0.5 rounded-xs bg-muted/60 text-muted-foreground text-[10px] font-medium max-w-[140px] truncate shrink-0">
                      {item.paidBy || "Me"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Expenses Table (lg+) */}
          <div className="hidden lg:block rounded-sm prava-card-surface overflow-hidden">
            <div className="max-h-[500px] overflow-auto thin-scrollbar">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-muted/95 backdrop-blur-xs border-b border-border shadow-2xs">
                  <tr className="text-muted-foreground font-semibold uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-3">Expense Title</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3">Native Amount</th>
                    <th className="py-3 px-3">Converted ({userCurrency})</th>
                    <th className="py-3 px-3">Paid By</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filteredItems.map((item) => {
                    const cfg = CAT_CONFIG[item.category] || CAT_CONFIG.OTHER;
                    const Icon = cfg.icon;
                    const convertedAmount = convertToUserCurrency(item.amount, item.currency);
                    const isDifferentCurrency = item.currency.toUpperCase() !== userCurrency.toUpperCase();
                    const nativeCfg = getCurrencyConfig(item.currency);

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-muted/40 transition-colors group"
                      >
                        {/* Date */}
                        <td className="py-3 px-4 whitespace-nowrap text-foreground font-mono font-medium text-xs">
                          {new Date(item.date).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </td>

                        {/* Title & Notes */}
                        <td className="py-3 px-3">
                          <div className="font-semibold text-foreground text-sm flex items-center gap-1.5">
                            {item.title}
                          </div>
                          {item.notes && (
                            <div className="text-xs text-muted-foreground truncate max-w-sm mt-0.5">
                              {item.notes}
                            </div>
                          )}
                        </td>

                        {/* Category */}
                        <td className="py-3 px-3 whitespace-nowrap">
                          <Badge
                            variant="outline"
                            className="text-[11px] font-medium rounded-xs px-2 py-0.5 gap-1.5 inline-flex items-center border-border/80 bg-muted/40 dark:bg-card-subtle text-foreground"
                          >
                            <Icon className="w-3 h-3 text-primary" />
                            <span>{cfg.label}</span>
                          </Badge>
                        </td>

                        {/* Native Amount */}
                        <td className="py-3 px-3 whitespace-nowrap font-mono font-bold text-foreground text-sm tabular-nums">
                          {nativeCfg.symbol}
                          {item.amount.toLocaleString(nativeCfg.locale, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}{" "}
                          <span className="text-xs font-semibold text-muted-foreground">{item.currency}</span>
                        </td>

                        {/* Converted in User Preferred Currency */}
                        <td className="py-3 px-3 whitespace-nowrap font-mono text-foreground tabular-nums">
                          {isDifferentCurrency ? (
                            <span className="font-bold text-foreground text-sm">
                              ≈ {currencySymbol}{convertedAmount.toLocaleString(currencyLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{" "}
                              <span className="text-[10px] font-medium text-muted-foreground">{userCurrency}</span>
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground/60 font-medium">—</span>
                          )}
                        </td>

                        {/* Paid By */}
                        <td className="py-3 px-3 whitespace-nowrap text-foreground font-medium text-xs">
                          <span className="px-2 py-0.5 rounded-xs bg-muted/60 text-muted-foreground text-[11px]">
                            {item.paidBy || "Me"}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <ExpenseActionsMenu
                            onEdit={() => setEditingExpense(item)}
                            onDelete={() => setDeletingExpense(item)}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Edit Expense Dialog */}
      {editingExpense && (
        <EditExpenseDialog
          item={editingExpense}
          open={!!editingExpense}
          onOpenChange={(open) => !open && setEditingExpense(null)}
        />
      )}

      {/* Confirm Delete Dialog */}
      {deletingExpense && (
        <ConfirmDeleteDialog
          open={!!deletingExpense}
          onOpenChange={(open) => !open && setDeletingExpense(null)}
          title="Delete Expense Record"
          description={`Are you sure you want to delete "${deletingExpense.title}"?`}
          onConfirm={async () => {
            await deleteExpense({ id: deletingExpense.id, tripId });
            setDeletingExpense(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
