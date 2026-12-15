export default function ExpensesLoading() {
  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-pulse">
      {/* Compact Financial Ledger Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <div className="h-3 w-28 bg-primary/30 rounded-xs" />
          <div className="h-4 w-24 bg-foreground/15 rounded-sm" />
        </div>

        {/* Action Triggers */}
        <div className="flex items-center justify-end gap-2 w-full sm:w-auto shrink-0">
          <div className="hidden sm:inline-flex h-8 w-28 bg-card-subtle border border-border rounded-sm" />
          <div className="h-8 w-32 bg-primary/50 rounded-sm" />
        </div>
      </div>

      {/* 4-Stat Metric Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-sm border border-border/80 bg-card p-3 sm:p-4 space-y-2 shadow-2xs min-w-0"
          >
            <div className="flex items-center justify-between">
              <div className="h-3 w-16 sm:w-20 bg-muted/60 rounded-xs" />
              <div className="h-3.5 w-3.5 bg-muted/50 rounded-xs shrink-0" />
            </div>
            <div className="h-6 sm:h-7 w-20 sm:w-24 bg-muted/80 rounded-sm" />
            <div className="h-2.5 w-24 sm:w-28 bg-muted/40 rounded-xs" />
          </div>
        ))}
      </div>

      {/* Recharts Category Distribution Skeleton */}
      <div className="rounded-sm border border-border/80 bg-card p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <div className="h-4 w-48 bg-muted/80 rounded-xs" />
            <div className="h-3 w-40 bg-muted/50 rounded-xs" />
          </div>
          <div className="h-7 w-14 bg-card-subtle border border-border rounded-sm" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-5 flex items-center justify-center h-[220px]">
            <div className="h-40 w-40 rounded-full border-[18px] border-primary/25 bg-transparent" />
          </div>
          <div className="lg:col-span-7 border border-border/60 rounded-sm divide-y divide-border/50">
            {Array.from({ length: 4 }).map((_, c) => (
              <div key={c} className="p-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-6 w-6 rounded-xs bg-primary/20" />
                  <div className="space-y-1">
                    <div className="h-3.5 w-24 bg-muted/70 rounded-xs" />
                    <div className="h-2.5 w-16 bg-muted/40 rounded-xs" />
                  </div>
                </div>
                <div className="h-3.5 w-16 bg-muted/60 rounded-xs" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="w-full sm:max-w-sm h-9 bg-card-subtle rounded-sm border border-border" />
        <div className="w-full sm:w-[190px] h-9 bg-card-subtle rounded-sm border border-border" />
      </div>

      {/* Mobile & Tablet Cards (< lg) & Desktop Table Skeleton (lg+) */}
      <div className="lg:hidden space-y-2.5">
        {Array.from({ length: 3 }).map((_, k) => (
          <div
            key={k}
            className="rounded-sm border border-border/80 bg-card p-3.5 space-y-2.5 shadow-2xs"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5 flex-1">
                <div className="h-4 w-40 bg-muted/80 rounded-xs" />
                <div className="h-3 w-28 bg-muted/50 rounded-xs" />
              </div>
              <div className="h-5 w-16 bg-muted/70 rounded-xs shrink-0" />
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-border/60">
              <div className="flex items-center gap-2">
                <div className="h-4 w-20 bg-muted/50 rounded-xs" />
                <div className="h-3 w-16 bg-muted/40 rounded-xs" />
              </div>
              <div className="h-4 w-12 bg-muted/50 rounded-xs" />
            </div>
          </div>
        ))}
      </div>

      <div className="hidden lg:block rounded-sm border border-border/80 bg-card overflow-hidden shadow-2xs">
        <div className="divide-y divide-border/60">
          {Array.from({ length: 4 }).map((_, k) => (
            <div
              key={k}
              className="h-14 flex items-center justify-between px-4 gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-4 w-20 bg-muted/50 rounded-xs shrink-0" />
                <div className="h-4 w-44 bg-muted/80 rounded-xs" />
              </div>
              <div className="h-5 w-20 bg-muted/70 rounded-xs shrink-0" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
