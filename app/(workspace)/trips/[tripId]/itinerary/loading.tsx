export default function ItineraryLoading() {
  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-pulse">
      {/* Compact Itinerary Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border/80">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="h-3 w-24 bg-primary/30 rounded-xs" />
          <div className="h-4 w-28 bg-foreground/15 rounded-sm" />
        </div>

        {/* Action Triggers (Right-aligned on mobile with Est. Cost kept visible) */}
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-end gap-2 w-full sm:w-auto shrink-0">
          {/* Est. Cost */}
          <div className="inline-flex h-8 w-24 sm:w-28 bg-card-subtle border border-border/80 rounded-sm" />
          {/* Calendar Sync (Icon-only on Mobile, full width on Desktop) */}
          <div className="h-8 w-8 sm:w-32 bg-card border border-border rounded-sm" />
          {/* Add Activity Button */}
          <div className="h-8 w-26 sm:w-28 bg-primary/50 rounded-sm" />
        </div>
      </div>

      {/* Day selector: mirrors the compact day filter in the loaded view. */}
      <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
        <div className="space-y-1">
          <div className="h-3.5 w-16 bg-muted/80 rounded-xs" />
          <div className="h-3 w-44 bg-muted/50 rounded-xs" />
        </div>
        <div className="h-9 w-44 shrink-0 rounded-sm border border-border bg-card" />
      </div>

      {/* Day Section & Timeline List */}
      <div className="space-y-4">
        {/* Day Header Bar */}
        <div className="flex items-center justify-between pb-2 border-b border-border/70">
          <div className="flex items-center gap-2.5">
            <div className="h-6 w-6 rounded-sm bg-primary/20" />
            <div className="h-4 w-28 bg-muted/80 rounded-xs" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-4 w-16 bg-muted/40 rounded-xs" />
            <div className="h-4 w-20 bg-muted/50 rounded-xs" />
          </div>
        </div>

        {/* Timeline Activities List matching real ItineraryView structure */}
        <div className="space-y-3 relative before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-border/70">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="group relative flex items-start gap-3 sm:gap-4 pl-0"
            >
              {/* Timeline Node on Left */}
              <div className="flex flex-col items-center shrink-0 mt-3.5 z-10">
                <div className="h-6 w-6 rounded-full bg-background border-2 border-primary/50 flex items-center justify-center shadow-xs">
                  <div className="h-2 w-2 rounded-full bg-primary/40" />
                </div>
              </div>

              {/* Card Body */}
              <div className="flex-1 rounded-sm border border-border/80 bg-card p-3.5 sm:p-4 space-y-2 shadow-2xs min-w-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="h-5 w-44 sm:w-64 bg-muted/80 rounded-xs" />
                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="h-5 w-12 rounded-xs bg-primary/15" />
                    <div className="h-6 w-6 rounded-sm bg-muted/40 shrink-0" />
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="h-3.5 w-28 bg-muted/50 rounded-xs" />
                  <div className="h-3.5 w-14 bg-muted/50 rounded-xs" />
                </div>

                <div className="h-3 w-4/5 bg-muted/40 rounded-xs pt-1 border-t border-border/60" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
