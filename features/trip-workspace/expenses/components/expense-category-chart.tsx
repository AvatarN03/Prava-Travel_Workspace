"use client";

import type * as React from "react";
import { useState } from "react";

import { BarChart3, PieChart as PieChartIcon, X } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { cn } from "@/lib/utils";

export interface ExpenseCategoryDatum {
  category: string;
  label: string;
  shortLabel: string;
  amount: number;
  pct: number;
  count: number;
  hex: string;
  icon: React.ElementType;
}

interface ExpenseCategoryChartProps {
  data: ExpenseCategoryDatum[];
  totalSpent: number;
  userCurrency: string;
  currencySymbol: string;
  currencyLocale: string;
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: ExpenseCategoryDatum }>;
  currencySymbol: string;
  currencyLocale: string;
}

function CategoryChartTooltip({
  active,
  payload,
  currencySymbol,
  currencyLocale,
}: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="rounded-sm border border-border bg-popover/95 px-2.5 py-1.5 text-xs text-popover-foreground shadow-md backdrop-blur-xs">
      <div className="flex items-center gap-1.5 font-semibold text-foreground">
        <span
          className="h-2 w-2 rounded-full shrink-0"
          style={{ backgroundColor: item.hex }}
        />
        <span>{item.label}</span>
      </div>
      <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-muted-foreground tabular-nums">
        <span className="font-bold text-foreground">
          {currencySymbol}
          {item.amount.toLocaleString(currencyLocale, {
            minimumFractionDigits: 0,
            maximumFractionDigits: 2,
          })}
        </span>
        <span>({item.pct.toFixed(1)}%)</span>
      </div>
    </div>
  );
}

export function ExpenseCategoryChart({
  data,
  totalSpent,
  userCurrency,
  currencySymbol,
  currencyLocale,
  selectedCategory,
  onSelectCategory,
}: ExpenseCategoryChartProps) {
  const [chartMode, setChartMode] = useState<"donut" | "bar">("donut");
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);

  const focusedCategory =
    hoveredCategory ?? (selectedCategory !== "ALL" ? selectedCategory : null);
  const focusedDatum = focusedCategory
    ? data.find((d) => d.category === focusedCategory) || null
    : null;

  const handleToggleCategory = (category: string) => {
    onSelectCategory(selectedCategory === category ? "ALL" : category);
  };

  return (
    <div className="rounded-sm prava-card-surface p-4 sm:p-5 space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2">
            <PieChartIcon className="w-4 h-4 text-primary shrink-0" />
            <span className="text-xs sm:text-sm font-semibold text-foreground">
              Spend Distribution by Category
            </span>
          </div>
          <p className="text-[11px] sm:text-xs text-muted-foreground">
            {data.length} active {data.length === 1 ? "category" : "categories"} · Converted to {userCurrency} ({currencySymbol})
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-auto">
          {selectedCategory !== "ALL" && (
            <button
              type="button"
              onClick={() => onSelectCategory("ALL")}
              className="text-[11px] text-primary hover:underline flex items-center gap-1 cursor-pointer font-medium"
            >
              <span>Reset filter</span>
              <X className="w-3 h-3" />
            </button>
          )}

          {/* Chart Type Switcher */}
          <div className="flex items-center rounded-sm border border-border bg-muted/40 dark:bg-card-subtle p-0.5">
            <button
              type="button"
              onClick={() => setChartMode("donut")}
              aria-label="Donut chart view"
              className={cn(
                "flex h-6.5 w-6.5 items-center justify-center rounded-xs transition-colors cursor-pointer",
                chartMode === "donut"
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <PieChartIcon className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setChartMode("bar")}
              aria-label="Bar chart view"
              className={cn(
                "flex h-6.5 w-6.5 items-center justify-center rounded-xs transition-colors cursor-pointer",
                chartMode === "bar"
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <BarChart3 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Recharts Visual + Interactive Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        {/* Left: Recharts Container */}
        <div className="lg:col-span-5 h-[220px] w-full min-w-0 relative">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            {chartMode === "donut" ? (
              <PieChart>
                <Pie
                  data={data}
                  dataKey="amount"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={84}
                  paddingAngle={2}
                  stroke="none"
                  onMouseEnter={(_, index) => {
                    const item = data[index];
                    if (item) setHoveredCategory(item.category);
                  }}
                  onMouseLeave={() => setHoveredCategory(null)}
                  onClick={(_, index) => {
                    const item = data[index];
                    if (item) handleToggleCategory(item.category);
                  }}
                  className="cursor-pointer outline-none"
                >
                  {data.map((entry) => {
                    const dimmed =
                      focusedCategory !== null && focusedCategory !== entry.category;
                    return (
                      <Cell
                        key={entry.category}
                        fill={entry.hex}
                        fillOpacity={dimmed ? 0.3 : 1}
                      />
                    );
                  })}
                </Pie>
                <Tooltip
                  content={(props) => (
                    <CategoryChartTooltip
                      active={props.active}
                      payload={props.payload as ReadonlyArray<{ payload?: ExpenseCategoryDatum }>}
                      currencySymbol={currencySymbol}
                      currencyLocale={currencyLocale}
                    />
                  )}
                />
              </PieChart>
            ) : (
              <BarChart
                data={data}
                margin={{ top: 10, right: 8, left: 8, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="currentColor"
                  className="text-border/60"
                />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fontSize: 10, fill: "currentColor" }}
                  className="text-muted-foreground"
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis hide />
                <Tooltip
                  cursor={{ fill: "rgba(45, 155, 240, 0.08)" }}
                  content={(props) => (
                    <CategoryChartTooltip
                      active={props.active}
                      payload={props.payload as ReadonlyArray<{ payload?: ExpenseCategoryDatum }>}
                      currencySymbol={currencySymbol}
                      currencyLocale={currencyLocale}
                    />
                  )}
                />
                <Bar
                  dataKey="amount"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={40}
                  onMouseEnter={(_, index) => {
                    const item = data[index];
                    if (item) setHoveredCategory(item.category);
                  }}
                  onMouseLeave={() => setHoveredCategory(null)}
                  onClick={(_, index) => {
                    const item = data[index];
                    if (item) handleToggleCategory(item.category);
                  }}
                  className="cursor-pointer"
                >
                  {data.map((entry) => {
                    const dimmed =
                      focusedCategory !== null && focusedCategory !== entry.category;
                    return (
                      <Cell
                        key={entry.category}
                        fill={entry.hex}
                        fillOpacity={dimmed ? 0.35 : 1}
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            )}
          </ResponsiveContainer>

          {/* Donut Center Summary */}
          {chartMode === "donut" && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
              {focusedDatum ? (
                <>
                  <span className="text-[11px] font-semibold text-foreground truncate max-w-[100px]">
                    {focusedDatum.shortLabel}
                  </span>
                  <span className="text-base font-bold font-mono text-foreground leading-tight mt-0.5 tabular-nums">
                    {currencySymbol}
                    {focusedDatum.amount.toLocaleString(currencyLocale, {
                      maximumFractionDigits: 0,
                    })}
                  </span>
                  <span className="text-[10px] font-mono font-semibold text-primary mt-0.5">
                    {focusedDatum.pct.toFixed(1)}%
                  </span>
                </>
              ) : (
                <>
                  <span className="text-base font-bold font-mono text-foreground leading-tight tabular-nums">
                    {currencySymbol}
                    {totalSpent.toLocaleString(currencyLocale, {
                      maximumFractionDigits: 0,
                    })}
                  </span>
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground mt-0.5">
                    Total Spent
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Right: Clickable Category Breakdown Rows */}
        <div className="lg:col-span-7">
          <div className="border border-border/80 bg-background/40 dark:bg-card-subtle/40 divide-y divide-border/60 rounded-sm overflow-hidden">
            {data.map((item) => {
              const Icon = item.icon;
              const isSelected = selectedCategory === item.category;
              const isHovered = hoveredCategory === item.category;

              return (
                <button
                  key={item.category}
                  type="button"
                  onClick={() => handleToggleCategory(item.category)}
                  onMouseEnter={() => setHoveredCategory(item.category)}
                  onMouseLeave={() => setHoveredCategory(null)}
                  className={cn(
                    "w-full py-2.5 px-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer",
                    isSelected
                      ? "bg-primary/10 dark:bg-primary/15"
                      : isHovered
                        ? "bg-muted/60"
                        : "hover:bg-muted/35"
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-6 h-6 rounded-xs flex items-center justify-center shrink-0 text-white shadow-2xs"
                      style={{ backgroundColor: item.hex }}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-foreground block truncate">
                        {item.label}
                      </span>
                      <span className="text-[10px] text-muted-foreground font-mono">
                        {item.count} {item.count === 1 ? "expense" : "expenses"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-baseline gap-2 shrink-0 text-right">
                    <span className="text-xs font-bold font-mono text-foreground tabular-nums">
                      {currencySymbol}
                      {item.amount.toLocaleString(currencyLocale, {
                        minimumFractionDigits: 0,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                    <span className="text-[11px] font-mono font-medium text-muted-foreground w-11 text-right tabular-nums">
                      {item.pct.toFixed(1)}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
