export default function LinksLoading() {
  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-pulse">
      {/* Compact Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <div className="h-3 w-28 bg-primary/30 rounded-xs" />
          <div className="h-4 w-20 bg-foreground/15 rounded-sm" />
        </div>

        {/* Action Triggers */}
        <div className="flex items-center justify-end gap-2 w-full sm:w-auto shrink-0">
          <div className="h-8 w-32 sm:w-36 bg-card border border-border rounded-sm" />
          <div className="h-8 w-24 sm:w-28 bg-primary/50 rounded-sm" />
        </div>
      </div>

      {/* 3-Stat Metric Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="rounded-sm border border-border/80 bg-card p-4 shadow-2xs space-y-2 min-w-0"
          >
            <div className="h-3.5 w-24 bg-muted/60 rounded-xs" />
            <div className="h-7 w-16 bg-muted/80 rounded-sm" />
            <div className="h-3 w-32 bg-muted/40 rounded-xs" />
          </div>
        ))}
      </div>

      {/* Search & Category Dropdown Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="w-full sm:max-w-sm h-9 bg-card rounded-sm border border-border" />
        <div className="w-full sm:w-[190px] h-9 bg-card rounded-sm border border-border" />
      </div>

      {/* Links Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, j) => (
          <div
            key={j}
            className="rounded-sm border border-primary/25 bg-card overflow-hidden shadow-2xs flex flex-col justify-between"
          >
            <div className="p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="h-4 w-44 bg-muted/80 rounded-xs" />
                <div className="h-5 w-5 bg-muted/40 rounded-xs shrink-0" />
              </div>
              <div className="space-y-1">
                <div className="h-3 w-full bg-muted/50 rounded-xs" />
                <div className="h-3 w-2/3 bg-muted/50 rounded-xs" />
              </div>
              <div className="flex items-center gap-1.5 pt-1">
                <div className="h-4 w-20 bg-primary/15 rounded-xs" />
                <div className="h-4 w-16 bg-muted/50 rounded-xs" />
              </div>
            </div>
            <div className="px-4 py-2.5 border-t border-border/50 bg-muted/15 flex items-center justify-between">
              <div className="h-3.5 w-24 bg-muted/50 rounded-xs" />
              <div className="h-3.5 w-16 bg-primary/30 rounded-xs" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
