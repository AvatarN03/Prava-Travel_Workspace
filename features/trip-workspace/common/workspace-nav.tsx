"use client";

import { usePathname, useRouter } from "next/navigation";

import {
  BedDouble,
  CheckSquare,
  Compass,
  FileText,
  Link2,
  ListTodo,
  Receipt,
} from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { cn } from "@/lib/utils";

export interface WorkspaceCounts {
  itinerary?: number;
  accommodations?: number;
  expenses?: number;
  notes?: number;
  checklist?: { completed: number; total: number };
  links?: number;
}

interface WorkspaceNavProps {
  tripId: string;
  counts?: WorkspaceCounts;
}

const NAV_ITEMS = [
  { label: "Overview",      value: "overview",       icon: Compass,     },
  { label: "Itinerary",     value: "itinerary",      icon: ListTodo,    },
  { label: "Accommodation", value: "accommodations", icon: BedDouble,   },
  { label: "Expenses",      value: "expenses",       icon: Receipt,     },
  { label: "Notes",         value: "notes",          icon: FileText,    },
  { label: "Checklist",     value: "checklist",      icon: CheckSquare, },
  { label: "Links",         value: "links",          icon: Link2,       },
];

export function WorkspaceNav({ tripId }: WorkspaceNavProps) {
  const router = useRouter();
  const pathname = usePathname();

  // Derive active tab from the current URL segment
  const activeTab =
    NAV_ITEMS.find((item) => pathname.includes(`/${item.value}`))?.value ??
    "overview";

  const activeNavItem =
    NAV_ITEMS.find((item) => item.value === activeTab) || NAV_ITEMS[0];
  const ActiveIcon = activeNavItem.icon;

  const handleTabChange = (value: string) => {
    router.push(`/trips/${tripId}/${value}`);
  };

  return (
    // Hidden on Desktop (md:hidden) because the left Desktop Sidebar contextually drives trip module navigation
    <div className="md:hidden border-b border-border/80 bg-background">
      {/* Mobile Phones (< sm): 1-Tap Select Dropdown */}
      <div className="sm:p-2 p-2">
        <Select value={activeTab} onValueChange={handleTabChange}>
          <SelectTrigger className="w-full h-10 bg-card border-border shadow-xs px-3 rounded-sm text-left cursor-pointer focus:ring-primary">
            <div className="flex items-center gap-2.5 min-w-0">
              <ActiveIcon className="w-4 h-4 text-primary shrink-0" />
              <span className="truncate font-sans text-xs font-semibold text-foreground">
                {activeNavItem.label}
              </span>
            </div>
          </SelectTrigger>
          <SelectContent className="w-[calc(100vw-2rem)] max-w-sm">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <SelectItem
                  key={item.value}
                  value={item.value}
                  className="cursor-pointer py-2 font-sans text-xs font-medium"
                >
                  <div className="flex items-center gap-2.5 w-full">
                    <Icon className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                    <span className="font-sans font-medium text-foreground text-xs">{item.label}</span>
                  </div>
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
      </div>

      {/* Tablets (sm to md): Scrollable Tabs Strip */}
      <div className="hidden sm:block overflow-x-auto no-scrollbar">
        <Tabs value={activeTab} onValueChange={handleTabChange}>
          <TabsList
            className={cn(
              "w-full h-auto justify-start rounded-none bg-transparent p-0 gap-0 overflow-x-auto no-scrollbar"
            )}
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.value;

              return (
                <TabsTrigger
                  key={item.value}
                  value={item.value}
                  className={cn(
                    "group inline-flex items-center gap-1.5 px-3 py-2 font-sans text-xs font-medium whitespace-nowrap cursor-pointer",
                    "rounded-none border-b-2 transition-colors duration-150",
                    "border-transparent text-muted-foreground hover:text-foreground hover:border-border",
                    "data-[state=active]:bg-transparent data-[state=active]:shadow-none",
                    "data-[state=active]:text-primary data-[state=active]:border-primary",
                    "data-[state=active]:font-semibold"
                  )}
                >
                  <Icon
                    className={cn(
                      "w-3.5 h-3.5 shrink-0",
                      isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                    )}
                  />
                  <span>{item.label}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>
      </div>
    </div>
  );
}
