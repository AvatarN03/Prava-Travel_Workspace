export default function AccommodationsLoading() {
  return (
    <div className="space-y-5 max-w-7xl mx-auto animate-pulse">
      {/* Compact Accommodations Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <div className="h-3 w-28 bg-primary/30 rounded-xs" />
          <div className="h-4 w-28 bg-foreground/15 rounded-sm" />
        </div>

        <div className="h-8 w-24 sm:w-26 bg-primary/50 rounded-sm shrink-0" />
      </div>

      {/* 3-Stat Metric Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className={`${i === 2 ? "col-span-2 sm:col-span-1 " : ""}p-3 sm:p-3.5 rounded-sm border border-border/80 bg-card space-y-1 shadow-2xs min-w-0`}
          >
            <div className="flex items-center justify-between">
              <div className="h-3 w-16 sm:w-20 bg-muted/60 rounded-xs" />
              <div className="h-3.5 w-3.5 bg-muted/50 rounded-xs shrink-0" />
            </div>
            <div className="h-6 sm:h-7 w-16 sm:w-20 bg-muted/80 rounded-sm" />
          </div>
        ))}
      </div>

      {/* Accommodations Cards Grid (2 columns on md+, matching AccommodationList) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-sm border border-border/80 bg-card p-4 sm:p-5 space-y-3.5 shadow-2xs flex flex-col justify-between"
          >
            <div className="space-y-3">
              {/* Header Row: Title & Address on Left, Price & Actions on Right */}
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="h-5 w-44 sm:w-60 bg-muted/80 rounded-xs" />
                  <div className="h-3.5 w-36 sm:w-48 bg-muted/50 rounded-xs" />
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="h-5 w-14 rounded-xs bg-primary/15" />
                  <div className="h-6 w-6 rounded-sm bg-muted/40 shrink-0" />
                </div>
              </div>

              {/* Check-in / Check-out Grid */}
              <div className="grid grid-cols-2 gap-3 p-2.5 sm:px-3 rounded-sm bg-card-subtle border border-border/60">
                <div className="space-y-1">
                  <div className="h-2.5 w-12 bg-muted/50 rounded-xs" />
                  <div className="h-3.5 w-24 bg-muted/70 rounded-xs" />
                </div>
                <div className="space-y-1 border-l border-border/60 pl-3">
                  <div className="h-2.5 w-14 bg-muted/50 rounded-xs" />
                  <div className="h-3.5 w-24 bg-muted/70 rounded-xs" />
                </div>
              </div>
            </div>

            {/* Footer Row */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border/60">
              <div className="h-6 w-24 bg-muted/50 rounded-sm" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
