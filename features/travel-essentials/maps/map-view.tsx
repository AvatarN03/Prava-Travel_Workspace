"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  AlertCircle,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Crosshair,
  DollarSign,
  ExternalLink,
  Hotel,
  Loader2,
  Map,
  MapPin,
  Pill,
  RefreshCw,
  Search,
  ShoppingCart,
  Sparkles,
  Train,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  fetchMapLocationSuggestions,
  fetchNearbyTravelEssentials,
  formatDistance,
  reverseGeocodeLocation,
} from "./map-service";

import type {
  EssentialCategory,
  MapLocationSuggestion,
  NearbyEssentialPOI,
} from "./map-service";

// Client-only dynamic import to avoid Leaflet SSR window errors
const MapInner = dynamic(() => import("./map-inner"), {
  ssr: false,
  loading: () => (
    <div className="h-[480px] w-full flex items-center justify-center bg-muted/30 rounded-xl border border-border">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin text-primary" />
        <span>Initializing interactive travel map...</span>
      </div>
    </div>
  ),
});

// Top core travel destinations & metropolitan hubs (minimal quick pins)
const POPULAR_DESTINATIONS = [
  { name: "Mumbai, Maharashtra", coords: [19.0760, 72.8777] as [number, number] },
  { name: "New Delhi, NCR", coords: [28.6139, 77.2090] as [number, number] },
  { name: "Bengaluru, Karnataka", coords: [12.9716, 77.5946] as [number, number] },
  { name: "Goa (Panaji)", coords: [15.4909, 73.8278] as [number, number] },
];

const CATEGORY_TABS: {
  id: "all" | EssentialCategory;
  label: string;
  icon: React.ElementType;
  color: string;
}[] = [
    { id: "all", label: "All Essentials", icon: Sparkles, color: "text-primary" },
    { id: "hotel", label: "Hotels & Stays", icon: Hotel, color: "text-indigo-500" },
    { id: "pharmacy", label: "Hospitals & Medical", icon: Pill, color: "text-rose-500" },
    { id: "transit", label: "Transit & Metro", icon: Train, color: "text-sky-500" },
    { id: "atm", label: "ATMs & Cash", icon: DollarSign, color: "text-amber-500" },
    { id: "supermarket", label: "General Stores", icon: ShoppingCart, color: "text-emerald-500" },
  ];

export function MapView() {
  // Oriented to India (Mumbai as default center)
  const [center, setCenter] = useState<[number, number]>([19.0760, 72.8777]);
  const [zoom, setZoom] = useState<number>(13);
  const [locationName, setLocationName] = useState<string>("Mumbai, Maharashtra, India");
  const [isUserDeviceLocation, setIsUserDeviceLocation] = useState(false);
  const [deviceCoords, setDeviceCoords] = useState<[number, number] | null>(null);
  const [copiedCoords, setCopiedCoords] = useState(false);

  // Search & Autocomplete suggestions state
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [suggestions, setSuggestions] = useState<MapLocationSuggestion[]>([]);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const isSelectingRef = useRef(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Geolocation states
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  // Nearby Travel Essentials POI state
  const [pois, setPois] = useState<NearbyEssentialPOI[]>([]);
  const [isLoadingPois, setIsLoadingPois] = useState(true);
  const [activeCategory, setActiveCategory] = useState<"all" | EssentialCategory>("all");
  const [selectedPoi, setSelectedPoi] = useState<NearbyEssentialPOI | null>(null);
  const [previousCenter, setPreviousCenter] = useState(center);

  if (previousCenter !== center) {
    setPreviousCenter(center);
    setIsLoadingPois(true);
    setSelectedPoi(null);
  }

  // Debounced fetch for suggestions (stops if selection is made)
  useEffect(() => {
    if (isSelectingRef.current) {
      isSelectingRef.current = false;
      return;
    }

    const trimmed = searchQuery.trim();
    if (trimmed.length < 3) return;

    const timer = setTimeout(async () => {
      setIsSuggesting(true);
      try {
        const results = await fetchMapLocationSuggestions(trimmed);
        if (!isSelectingRef.current) {
          setSuggestions(results);
          setShowDropdown(results.length > 0);
        }
      } catch (err) {
        console.error("Failed to load map suggestions:", err);
      } finally {
        setIsSuggesting(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Click outside to dismiss suggestions dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch nearby travel essentials whenever center coordinates change
  useEffect(() => {
    let isCancelled = false;
    fetchNearbyTravelEssentials(center[0], center[1], "all")
      .then((data) => {
        if (!isCancelled) {
          setPois(data);
          setIsLoadingPois(false);
        }
      })
      .catch((err) => {
        console.error("Error loading nearby essentials:", err);
        if (!isCancelled) setIsLoadingPois(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [center]);

  // Handle category tab selection with targeted on-demand fetch if few places exist
  const handleCategorySelect = (tabId: "all" | EssentialCategory) => {
    setActiveCategory(tabId);
    if (tabId !== "all") {
      const existing = pois.filter((p) => p.category === tabId);
      if (existing.length < 4) {
        setIsLoadingPois(true);
        fetchNearbyTravelEssentials(center[0], center[1], tabId, 3000)
          .then((morePois) => {
            if (morePois.length > 0) {
              setPois((prev) => {
                const existingIds = new Set(prev.map((p) => p.id));
                const uniqueNew = morePois.filter((p) => !existingIds.has(p.id));
                return [...prev, ...uniqueNew].sort((a, b) => a.distanceMeters - b.distanceMeters);
              });
            }
          })
          .catch((err) => console.warn("Category load error:", err))
          .finally(() => setIsLoadingPois(false));
      }
    }
  };

  // Handle location search selection
  const handleSelectLocation = (
    name: string,
    coords: [number, number],
    isDevice: boolean = false
  ) => {
    isSelectingRef.current = true;
    setShowDropdown(false);
    setSuggestions([]);
    setSearchQuery("");
    setLocationError(null);

    setCenter(coords);
    setZoom(13);
    setLocationName(name);
    setIsUserDeviceLocation(isDevice);
  };

  // Handle direct search form submit
  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    isSelectingRef.current = true;
    setShowDropdown(false);
    setSuggestions([]);
    setIsSuggesting(true);

    try {
      const results = await fetchMapLocationSuggestions(searchQuery.trim());
      if (results.length > 0) {
        const first = results[0];
        handleSelectLocation(first.displayName, [first.lat, first.lon]);
      } else {
        setLocationError(`Could not find "${searchQuery}". Please check the spelling.`);
      }
    } catch {
      setLocationError("Failed to search location.");
    } finally {
      setIsSuggesting(false);
    }
  };

  // Handle "Locate Me" device GPS permission request
  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by your browser.");
      return;
    }

    setIsLocating(true);
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;
        const coords: [number, number] = [lat, lon];
        setDeviceCoords(coords);

        try {
          const geoInfo = await reverseGeocodeLocation(lat, lon);
          handleSelectLocation(geoInfo.shortName, coords, true);
        } catch {
          handleSelectLocation("My Device Location", coords, true);
        } finally {
          setIsLocating(false);
        }
      },
      (error) => {
        setIsLocating(false);
        if (error.code === error.PERMISSION_DENIED) {
          setLocationError(
            "Location access denied. Please allow location permissions in your browser to pinpoint your device on the map."
          );
        } else {
          setLocationError("Unable to retrieve your location. Please check your GPS or internet connection.");
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      }
    );
  };

  const handleCopyCoordinates = () => {
    const coordStr = `${center[0].toFixed(4)}, ${center[1].toFixed(4)}`;
    navigator.clipboard.writeText(coordStr);
    setCopiedCoords(true);
    toast.success(`Coordinates copied: ${coordStr}`);
    setTimeout(() => setCopiedCoords(false), 2000);
  };

  // Filtered POIs based on active category
  const filteredPois = useMemo(() => {
    if (activeCategory === "all") return pois;
    return pois.filter((p) => p.category === activeCategory);
  }, [pois, activeCategory]);

  // Counts per category
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: pois.length,
      hotel: 0,
      pharmacy: 0,
      supermarket: 0,
      atm: 0,
      transit: 0,
    };
    pois.forEach((p) => {
      counts[p.category] = (counts[p.category] || 0) + 1;
    });
    return counts;
  }, [pois]);

  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${locationName} ${center[0]},${center[1]}`
  )}`;

  const matchedQuickPin = useMemo(() => {
    const found = POPULAR_DESTINATIONS.find((dest) =>
      locationName.toLowerCase().includes(dest.name.split(",")[0].toLowerCase())
    );
    return found ? found.name : "";
  }, [locationName]);

  const renderLocateButton = (className: string) => (
    <Button
      type="button"
      variant={isUserDeviceLocation ? "default" : "outline"}
      size="sm"
      className={`h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer shadow-xs shrink-0 ${
        isUserDeviceLocation
          ? "bg-sky-600 text-white hover:bg-sky-700 dark:bg-primary dark:text-zinc-950 dark:hover:bg-primary/90"
          : ""
      } ${className}`}
      onClick={handleLocateMe}
      disabled={isLocating}
      title="Request device GPS location"
    >
      {isLocating ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
      ) : (
        <Crosshair
          className={`w-3.5 h-3.5 ${
            isUserDeviceLocation
              ? "text-white dark:text-zinc-950"
              : "text-primary"
          }`}
        />
      )}
      <span>
        {isLocating
          ? "Locating..."
          : isUserDeviceLocation
          ? "GPS Active"
          : "Locate Me"}
      </span>
    </Button>
  );

  return (
    <div className="space-y-6">
      {/* Header & Controls Strip */}
      <div className="flex flex-col gap-3 pb-2 border-b border-border">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
              <Map className="w-4 h-4 text-primary" />
              Interactive Travel Maps &amp; Local Essentials
            </h2>
            <Badge variant="outline" className="text-[10px] font-mono px-2 py-0 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400">
              ⚠️ Beta Mode — POI Data May Be Inaccurate
            </Badge>
          </div>
          <p className="hidden sm:block text-xs text-muted-foreground mt-0.5">
            Explore destinations, pinpoint device GPS, and locate verified hotels, hospitals, metro stations, and ATMs.
          </p>
        </div>

        {/* Search Bar with Autocomplete Suggestions, Quick Pins Dropdown & Locate Me */}
        <div className="flex flex-col md:flex-row gap-2.5 items-stretch md:items-center justify-between">
          <div ref={searchContainerRef} className="relative flex-1 md:max-w-lg">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search destination (e.g. Mumbai, Goa)..."
                  className="pl-8 pr-8 h-9 text-xs bg-background border-border text-foreground"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (e.target.value.trim().length >= 3) {
                      setShowDropdown(true);
                    } else {
                      setSuggestions([]);
                      setShowDropdown(false);
                    }
                  }}
                  onFocus={() => {
                    if (suggestions.length > 0 && searchQuery.trim().length >= 3) {
                      setShowDropdown(true);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setShowDropdown(false);
                  }}
                />
                {isSuggesting && (
                  <Loader2 className="absolute right-2.5 top-2.5 h-3.5 w-3.5 text-primary animate-spin" />
                )}
              </div>
              <Button
                type="submit"
                size="sm"
                className="h-9 px-3 text-xs cursor-pointer shrink-0 bg-sky-600 text-white hover:bg-sky-700 dark:bg-primary dark:text-zinc-950 dark:hover:bg-primary/90"
                disabled={isSuggesting}
              >
                {isSuggesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Search"}
              </Button>
              {/* Desktop Locate Me beside Search */}
              {renderLocateButton("hidden md:inline-flex")}
            </form>

            {/* Suggestions Dropdown (Closes reliably on select) */}
            {showDropdown && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-xl border border-border bg-popover/95 backdrop-blur-md shadow-xl overflow-hidden py-1 divide-y divide-border/40 animate-in fade-in-50 duration-100">
                <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground bg-muted/30 flex items-center justify-between">
                  <span>Destination Suggestions</span>
                  <span className="text-[9px] font-normal lowercase text-muted-foreground/70">
                    {suggestions.length} places
                  </span>
                </div>
                {suggestions.map((item, index) => (
                  <button
                    key={`${item.shortName}-${item.lat}-${item.lon}-${index}`}
                    type="button"
                    onClick={() => handleSelectLocation(item.displayName, [item.lat, item.lon])}
                    className="w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-3 hover:bg-primary/10 hover:text-primary transition-colors cursor-pointer group select-none"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground group-hover:bg-primary/20 group-hover:text-primary">
                        <MapPin className="h-3.5 w-3.5" />
                      </div>
                      <div className="truncate">
                        <span className="font-semibold text-foreground group-hover:text-primary">
                          {item.shortName}
                        </span>
                        {item.secondaryText && (
                          <span className="text-muted-foreground text-[11px] ml-1">
                            ({item.secondaryText})
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/50 group-hover:text-primary group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick Pins Dropdown & Mobile Locate Me */}
          <div className="flex items-center justify-between md:justify-end gap-2 shrink-0">
            <Select
              value={matchedQuickPin}
              onValueChange={(val) => {
                const dest = POPULAR_DESTINATIONS.find((d) => d.name === val);
                if (dest) handleSelectLocation(dest.name, dest.coords);
              }}
            >
              <SelectTrigger
                aria-label="Quick destination pins"
                className="flex-1 md:flex-none md:w-[210px] h-9 text-xs whitespace-nowrap cursor-pointer bg-background border-border text-foreground"
              >
                <div className="flex items-center gap-1.5 min-w-0 truncate">
                  <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                  <SelectValue placeholder="Quick pins..." />
                </div>
              </SelectTrigger>
              <SelectContent>
                {POPULAR_DESTINATIONS.map((dest) => (
                  <SelectItem key={dest.name} value={dest.name} className="text-xs cursor-pointer">
                    {dest.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Mobile Locate Me beside Quick Pins dropdown */}
            {renderLocateButton("md:hidden")}
          </div>
        </div>
      </div>

      {/* Geolocation Warning / Error Alert */}
      {locationError && (
        <div className="p-3 text-xs bg-destructive/10 border border-destructive/20 rounded-xl text-destructive flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{locationError}</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLocationError(null)}
            className="h-6 text-xs px-2 cursor-pointer"
          >
            Dismiss
          </Button>
        </div>
      )}

      {/* Interactive Map & Nearby Essentials Explorer Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left / Main Map View (8 Cols) */}
        <div className="lg:col-span-8 flex flex-col">
          <Card className="prava-card-surface overflow-hidden shadow-xs">
            {/* Map Top Bar */}
            <div className="p-3 border-b border-border/60 bg-muted/20 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-medium text-foreground min-w-0">
                <MapPin className="w-4 h-4 text-primary shrink-0" />
                <span className="font-semibold text-sm truncate max-w-[280px] sm:max-w-md">{locationName}</span>
                {isUserDeviceLocation && (
                  <Badge variant="outline" className="text-[10px] font-mono border-blue-500/40 text-blue-600 dark:text-blue-400 bg-blue-500/10 shrink-0">
                    GPS Active
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-2 text-[11px] font-mono text-muted-foreground">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleCopyCoordinates}
                  className="h-6 px-2 text-[10px] gap-1 cursor-pointer hover:bg-muted"
                  title="Copy GPS coordinates"
                >
                  {copiedCoords ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3 text-muted-foreground" />}
                  <span>{center[0].toFixed(4)}°N, {center[1].toFixed(4)}°E</span>
                </Button>

                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[10px] text-primary hover:underline font-semibold pl-1"
                >
                  <span>Open Maps</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
            </div>

            {/* Interactive Leaflet Map + Overlay Pin Legend */}
            <div className="relative">
              <MapInner
                center={center}
                zoom={zoom}
                locationName={locationName}
                isUserDeviceLocation={isUserDeviceLocation}
                deviceCoords={deviceCoords}
                pois={filteredPois}
                selectedPoi={selectedPoi}
                onSelectPoi={setSelectedPoi}
              />

              {/* Map Pin Visual Legend Overlay */}
              <div className="pointer-events-none absolute bottom-6 sm:bottom-2.5 left-2.5 right-2.5 sm:right-auto sm:max-w-[calc(100%-230px)] z-[450]">
                <div className="pointer-events-auto inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border border-border/80 bg-background/90 dark:bg-zinc-950/90 px-2.5 py-1.5 text-[10px] shadow-sm backdrop-blur-sm">
                  <div className="flex items-center gap-1">
                    <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-500 text-white">
                      <DollarSign className="w-2.5 h-2.5" />
                    </span>
                    <span className="font-medium text-foreground">ATMs</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-rose-500 text-white">
                      <Pill className="w-2.5 h-2.5" />
                    </span>
                    <span className="font-medium text-foreground">Medical</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-indigo-500 text-white">
                      <Hotel className="w-2.5 h-2.5" />
                    </span>
                    <span className="font-medium text-foreground">Hotels</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-sky-500 text-white">
                      <Train className="w-2.5 h-2.5" />
                    </span>
                    <span className="font-medium text-foreground">Transit</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-500 text-white">
                      <ShoppingCart className="w-2.5 h-2.5" />
                    </span>
                    <span className="font-medium text-foreground">Stores</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-slate-900 border border-primary text-primary">
                      <MapPin className="w-2.5 h-2.5" />
                    </span>
                    <span className="font-medium text-foreground">Hub</span>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* Right: Nearby Travel Essentials Explorer (4 Cols) */}
        <div className="lg:col-span-4 flex flex-col">
          <Card className="prava-card-surface shadow-xs flex-1 flex flex-col overflow-hidden">
            <CardHeader className="p-4 pb-3 border-b border-border/50 space-y-2.5">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary" />
                    <CardTitle className="text-sm font-semibold text-foreground">
                      Nearby Travel Essentials
                    </CardTitle>
                  </div>
                  {isLoadingPois && (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-primary" />
                  )}
                </div>
                <CardDescription className="text-xs text-muted-foreground mt-0.5">
                  Verified essentials within 1.5 km of {locationName.split(",")[0]}.
                </CardDescription>
              </div>

              {/* Category Filter Dropdown */}
              <Select
                value={activeCategory}
                onValueChange={(val) =>
                  handleCategorySelect(val as "all" | EssentialCategory)
                }
              >
                <SelectTrigger
                  aria-label="Filter nearby essentials by category"
                  className="w-full h-9 text-xs whitespace-nowrap cursor-pointer bg-background border-border text-foreground"
                >
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORY_TABS.map((tab) => {
                    const Icon = tab.icon;
                    const count = categoryCounts[tab.id] ?? 0;
                    return (
                      <SelectItem key={tab.id} value={tab.id} className="text-xs cursor-pointer">
                        <span className="inline-flex items-center gap-2 whitespace-nowrap">
                          <Icon className={`w-3.5 h-3.5 ${tab.color}`} />
                          <span>{tab.label}</span>
                          <span className="text-[10px] font-mono text-muted-foreground">
                            ({count})
                          </span>
                        </span>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </CardHeader>

            <CardContent className="p-0 flex-1 flex flex-col min-h-0 lg:relative">
              <div className="max-h-[420px] lg:max-h-none lg:absolute lg:inset-0 overflow-y-auto thin-scrollbar p-3">
              {isLoadingPois ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                  <span>Scanning local area for travel essentials...</span>
                </div>
              ) : filteredPois.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted-foreground space-y-1">
                  <p className="font-semibold text-foreground">No places found in this category.</p>
                  <p className="text-[11px]">Try switching to &quot;All Essentials&quot; or search another city hub.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredPois.map((poi) => {
                    const isSelected = selectedPoi?.id === poi.id;
                    const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      `${poi.name} ${poi.lat},${poi.lon}`
                    )}`;

                    return (
                      <div
                        key={poi.id}
                        onClick={() => setSelectedPoi(poi)}
                        className={`p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between space-y-1.5 ${isSelected
                            ? "border-primary bg-primary/5 shadow-xs ring-1 ring-primary/30"
                            : "border-border/70 bg-card hover:bg-muted/40 hover:border-border"
                          }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                              {poi.categoryLabel}
                            </span>
                            <h4 className={`text-xs font-bold leading-snug truncate ${isSelected ? "text-primary" : "text-foreground"}`}>
                              {poi.name}
                            </h4>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="font-mono text-xs font-bold text-primary block">
                              {formatDistance(poi.distanceMeters)}
                            </span>
                            <span className="text-[10px] text-muted-foreground flex items-center justify-end gap-0.5">
                              <Clock className="w-2.5 h-2.5" /> ~{poi.walkingMinutes}m
                            </span>
                          </div>
                        </div>

                        {poi.address && (
                          <p className="text-[11px] text-muted-foreground truncate">
                            {poi.address}
                          </p>
                        )}

                        <div className="flex items-center justify-between pt-1 border-t border-border/40 text-[11px]">
                          {poi.openingHours ? (
                            <span className="text-[10px] text-sky-600 dark:text-sky-400 font-medium">
                              {poi.openingHours}
                            </span>
                          ) : (
                            <span className="text-[10px] text-muted-foreground">Standard Hours</span>
                          )}

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedPoi(poi);
                              }}
                              className="text-[10px] text-primary hover:underline font-semibold cursor-pointer"
                            >
                              Show on Map
                            </button>
                            <a
                              href={gmapsUrl}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-0.5"
                            >
                              Directions <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
