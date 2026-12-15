export default function ChecklistLoading() {
  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-pulse">
      {/* Compact Section Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <div className="h-3 w-32 bg-primary/30 rounded-xs" />
          <div className="h-4 w-24 bg-foreground/15 rounded-sm" />
        </div>

        {/* Action Triggers (single row on mobile & desktop) */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0 flex-nowrap">
          <div className="h-8 w-8 sm:w-28 bg-card-subtle border border-border rounded-sm" />
          <div className="h-8 w-24 sm:w-26 bg-primary/50 rounded-sm" />
        </div>
      </div>

      {/* 3-Stat Metric Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="rounded-sm border border-border/80 bg-card p-4 shadow-2xs space-y-2.5 min-w-0"
          >
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-24 bg-muted/60 rounded-xs" />
              <div className="h-4 w-16 bg-muted/40 rounded-xs" />
            </div>
            <div className="h-7 w-20 bg-muted/80 rounded-sm" />
            <div className="h-1.5 w-full bg-muted/50 rounded-xs" />
          </div>
        ))}
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Search Input: full width on mobile, max-w-sm on desktop */}
        <div className="w-full sm:max-w-sm h-9 bg-card-subtle rounded-sm border border-border" />
        {/* Category & Status Dropdowns */}
        <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
          <div className="h-9 w-full sm:w-[180px] bg-card-subtle border border-border rounded-sm" />
          <div className="h-9 w-full sm:w-[165px] bg-card-subtle border border-border rounded-sm" />
        </div>
      </div>

      {/* Categorized Tasks Groups */}
      <div className="space-y-4">
        {Array.from({ length: 2 }).map((_, c) => (
          <div
            key={c}
            className="rounded-sm border border-border/80 bg-card p-4 space-y-3 shadow-2xs"
          >
            <div className="flex items-center justify-between pb-1.5 border-b border-border/60">
              <div className="h-4 w-32 bg-muted/80 rounded-xs" />
              <div className="h-3.5 w-16 bg-muted/40 rounded-xs" />
            </div>
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, j) => (
                <div
                  key={j}
                  className="h-11 bg-card-subtle rounded-sm border border-border/60 flex items-center justify-between px-3 gap-2"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-4 w-4 rounded-xs bg-muted/70 shrink-0" />
                    <div className="h-4 w-40 sm:w-60 bg-muted/80 rounded-xs truncate" />
                  </div>
                  <div className="h-4 w-16 bg-muted/40 rounded-full shrink-0" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
