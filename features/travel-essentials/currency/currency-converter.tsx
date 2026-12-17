"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";

import {
  ArrowRightLeft,
  ChevronDown,
  ChevronUp,
  Coins,
  Info,
  LineChart,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";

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
  DEFAULT_WATCHLIST_CURRENCIES,
  SUPPORTED_CURRENCIES,
  getFallbackRates,
} from "./currency-service";
import type {
  CurrencyPerformanceData,
  FxRates,
} from "../types";

interface CurrencyConverterProps {
  initialRates: FxRates | null;
  userPreferredCurrency?: string;
  onRefresh: (base: string) => Promise<FxRates | null>;
  onFetchPerformance?: (
    base: string,
    target: string,
    range: "7D" | "1M" | "3M" | "1Y"
  ) => Promise<CurrencyPerformanceData | null>;
}

type TimeRange = "7D" | "1M" | "3M" | "1Y";
const subscribeMounted = () => () => {};

interface FxTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{
    payload?: {
      formattedDate: string;
      rate: number;
    };
  }>;
  baseCurrency: string;
  selectedTarget: string;
}

function FxPerformanceTooltip({
  active,
  payload,
  baseCurrency,
  selectedTarget,
}: FxTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-sm border border-border bg-popover/95 px-2.5 py-1.5 text-xs text-popover-foreground shadow-md backdrop-blur-xs">
      <div className="text-[10px] font-mono text-muted-foreground">
        {point.formattedDate}
      </div>
      <div className="mt-0.5 font-mono font-bold text-foreground tabular-nums">
        1 {baseCurrency} = {point.rate.toFixed(4)} {selectedTarget}
      </div>
    </div>
  );
}

export function CurrencyConverter({
  initialRates,
  userPreferredCurrency = "INR",
  onRefresh,
  onFetchPerformance,
}: CurrencyConverterProps) {
  const [rates, setRates] = useState<FxRates | null>(initialRates);
  const [baseCurrency, setBaseCurrency] = useState<string>(userPreferredCurrency);
  const [selectedTarget, setSelectedTarget] = useState<string>(
    userPreferredCurrency === "INR" ? "USD" : userPreferredCurrency === "USD" ? "EUR" : "USD"
  );
  const [amount, setAmount] = useState<string>(userPreferredCurrency === "INR" ? "1000" : "100");
  const [isRefreshing, startRefresh] = useTransition();

  // Client-side in-memory caches for instantaneous UI switching
  const ratesCacheRef = useRef<Map<string, FxRates>>(new Map());
  const perfCacheRef = useRef<Map<string, CurrencyPerformanceData>>(new Map());

  // Seed cache with initialRates if provided
  useEffect(() => {
    if (initialRates && initialRates.base) {
      ratesCacheRef.current.set(initialRates.base.toUpperCase(), initialRates);
    }
  }, [initialRates]);

  // If initialRates was null on mount (e.g. on-demand tab loading), fetch rates
  useEffect(() => {
    if (!rates) {
      const cleanBase = baseCurrency.toUpperCase();
      const cached = ratesCacheRef.current.get(cleanBase);
      if (cached) {
        setRates(cached);
      } else {
        startRefresh(async () => {
          try {
            const updated = await onRefresh(cleanBase);
            if (updated) {
              ratesCacheRef.current.set(cleanBase, updated);
              setRates(updated);
            } else if (!rates) {
              const fallback = getFallbackRates(cleanBase);
              setRates(fallback);
            }
          } catch {
            if (!rates) {
              const fallback = getFallbackRates(cleanBase);
              setRates(fallback);
            }
          }
        });
      }
    }
  }, [rates, baseCurrency, onRefresh]);

  // Watchlist state persisted in localStorage
  const [editedWatchlist, setWatchlist] = useState<string[] | null>(null);
  const isMounted = useSyncExternalStore(subscribeMounted, () => true, () => false);
  const storedWatchlist = useMemo(() => {
    if (!isMounted) return [];
    try {
      const saved = localStorage.getItem("prava_fx_watchlist");
      const parsed: unknown = saved ? JSON.parse(saved) : null;
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter((value): value is string => typeof value === "string");
      }
    } catch {
      // Fall back to the default currencies if storage is unavailable or invalid.
    }
    return [...DEFAULT_WATCHLIST_CURRENCIES];
  }, [isMounted]);
  const watchlist = (editedWatchlist ?? storedWatchlist).filter((code) => code !== baseCurrency);

  // Performance historical chart state
  const [range, setRange] = useState<TimeRange>("1M");
  const [perfData, setPerfData] = useState<CurrencyPerformanceData | null>(null);
  const [isLoadingPerf, startPerfTransition] = useTransition();

  // Currency search filter for ratings table & watchlist collapse state
  const [searchQuery, setSearchQuery] = useState("");
  const [currencyToAdd, setCurrencyToAdd] = useState("");
  const [showAllWatchlist, setShowAllWatchlist] = useState(false);

  const visibleWatchlist = showAllWatchlist ? watchlist : watchlist.slice(0, 4);

  // Persist watchlist changes
  const saveWatchlist = (newList: string[]) => {
    setWatchlist(newList);
    try {
      localStorage.setItem("prava_fx_watchlist", JSON.stringify(newList));
    } catch {
      // Ignore
    }
  };

  const handleAddToWatchlist = (code: string) => {
    if (!code || code === baseCurrency || watchlist.includes(code)) return;
    const next = [...watchlist, code];
    saveWatchlist(next);
    if (next.length > 4) {
      setShowAllWatchlist(true);
    }
    setCurrencyToAdd("");
  };

  const handleRemoveFromWatchlist = (code: string) => {
    saveWatchlist(watchlist.filter((c) => c !== code));
  };

  // Fetch performance data with client-side cache memoization
  useEffect(() => {
    if (!onFetchPerformance || !selectedTarget) return;

    const cacheKey = `${baseCurrency.toUpperCase()}_${selectedTarget.toUpperCase()}_${range}`;
    const cached = perfCacheRef.current.get(cacheKey);

    if (cached) {
      setPerfData(cached);
      return;
    }

    startPerfTransition(async () => {
      try {
        const data = await onFetchPerformance(baseCurrency, selectedTarget, range);
        if (data) {
          perfCacheRef.current.set(cacheKey, data);
          setPerfData(data);
        }
      } catch (err) {
        console.error("Error loading currency performance:", err);
      }
    });
  }, [baseCurrency, selectedTarget, range, onFetchPerformance]);

  const handleBaseChange = (newBase: string, forceRefresh: boolean = false) => {
    const cleanBase = newBase.toUpperCase();
    setBaseCurrency(cleanBase);
    if (selectedTarget === cleanBase) {
      setSelectedTarget(cleanBase === "USD" ? "EUR" : "USD");
    }

    if (!forceRefresh) {
      const cached = ratesCacheRef.current.get(cleanBase);
      if (cached) {
        setRates(cached);
        return;
      }
    }

    startRefresh(async () => {
      try {
        const updated = await onRefresh(cleanBase);
        if (updated) {
          ratesCacheRef.current.set(cleanBase, updated);
          setRates(updated);
        } else if (!ratesCacheRef.current.has(cleanBase)) {
          const fallback = getFallbackRates(cleanBase);
          setRates(fallback);
        }
      } catch {
        if (!ratesCacheRef.current.has(cleanBase)) {
          const fallback = getFallbackRates(cleanBase);
          setRates(fallback);
        }
      }
    });
  };

  const handleResetToPreferred = () => {
    handleBaseChange(userPreferredCurrency);
  };

  const handleSwapCalculator = () => {
    const prevBase = baseCurrency;
    const prevTarget = selectedTarget;
    setBaseCurrency(prevTarget);
    setSelectedTarget(prevBase);

    const cached = ratesCacheRef.current.get(prevTarget.toUpperCase());
    if (cached) {
      setRates(cached);
      return;
    }

    startRefresh(async () => {
      const updated = await onRefresh(prevTarget);
      if (updated) {
        ratesCacheRef.current.set(prevTarget.toUpperCase(), updated);
        setRates(updated);
      }
    });
  };

  const targetRate = rates?.rates?.[selectedTarget] || 1;
  const parsedAmount = parseFloat(amount) || 0;
  const convertedValue = (parsedAmount * targetRate).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const baseCurrencyMeta =
    SUPPORTED_CURRENCIES.find((c) => c.code === baseCurrency) || {
      code: baseCurrency,
      name: baseCurrency,
      symbol: "$",
      flag: "🌐",
    };

  const targetCurrencyMeta =
    SUPPORTED_CURRENCIES.find((c) => c.code === selectedTarget) || {
      code: selectedTarget,
      name: selectedTarget,
      symbol: "",
      flag: "🌐",
    };

  // Filtered currencies for ratings table
  const filteredCurrencies = useMemo(() => {
    return SUPPORTED_CURRENCIES.filter((c) => {
      if (c.code === baseCurrency) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q);
    });
  }, [baseCurrency, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Top Header & Base Preference Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm sm:text-base font-semibold text-foreground flex items-center gap-2">
              <Coins className="w-4 h-4 text-primary shrink-0" />
              <span>Currency Exchange & Trends</span>
            </h2>
            <Badge className="text-[10px] font-mono px-2 py-0.5 rounded-sm bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950 border-transparent">
              ECB Mid-Market Feed
            </Badge>
          </div>
          <p className="hidden sm:block text-xs text-muted-foreground mt-0.5">
            Real-time conversion, watchlist tracking, and historical strength analysis against your preferred currency.
          </p>
        </div>

        {/* Base Currency Selector & Reset */}
        <div className="flex items-center justify-end gap-2 self-end sm:self-auto shrink-0">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-muted-foreground text-xs font-medium hidden sm:inline">
              Base:
            </span>
            <Select value={baseCurrency} onValueChange={handleBaseChange}>
              <SelectTrigger className="h-8 w-20 shrink-0 text-xs font-semibold bg-background border-border text-foreground cursor-pointer px-2.5 rounded-sm">
                <SelectValue placeholder={baseCurrency}>
                  {baseCurrency}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="max-h-60 w-64 thin-scrollbar bg-card border-border rounded-sm">
                {SUPPORTED_CURRENCIES.map((c) => (
                  <SelectItem key={c.code} value={c.code} className="text-xs cursor-pointer">
                    <span className="font-semibold">{c.code}</span> - {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {baseCurrency !== userPreferredCurrency && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 text-xs px-2 text-primary hover:text-primary cursor-pointer rounded-sm"
                onClick={handleResetToPreferred}
                title={`Reset to profile default (${userPreferredCurrency})`}
              >
                Reset ({userPreferredCurrency})
              </Button>
            )}
          </div>

          <Button
            variant="outline"
            size="sm"
            className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground border-border cursor-pointer rounded-sm"
            onClick={() => handleBaseChange(baseCurrency, true)}
            disabled={isRefreshing}
            title="Refresh exchange rates"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-primary" : ""}`} />
            <span className="hidden sm:inline ml-1">Refresh</span>
          </Button>
        </div>
      </div>

      {/* Quick Converter Bar */}
      <Card className="rounded-sm prava-card-surface">
        <CardContent className="p-4 sm:p-5">
          <div className="grid grid-cols-1 sm:grid-cols-11 gap-3 items-center">
            {/* Pay Amount */}
            <div className="sm:col-span-5 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-foreground">You Pay ({baseCurrencyMeta.flag} {baseCurrency})</span>
                <span className="text-[11px] text-muted-foreground font-mono tabular-nums">1 {baseCurrency} = {targetRate.toFixed(4)} {selectedTarget}</span>
              </div>
              <div className="relative">
                <Input
                  type="number"
                  min="0"
                  step="any"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="text-base font-mono font-bold h-10 pr-16 bg-background border-border text-foreground rounded-sm"
                  placeholder="1000"
                />
                <span className="absolute right-3 top-2.5 text-xs font-semibold text-muted-foreground font-mono">
                  {baseCurrency}
                </span>
              </div>

              {/* Quick Amount Chips */}
              <div className="flex items-center gap-1.5 pt-1 overflow-x-auto no-scrollbar">
                {(baseCurrency === "INR"
                  ? ["500", "1000", "5000", "10000", "50000"]
                  : ["50", "100", "500", "1000", "5000"]
                ).map((chipVal) => (
                  <button
                    key={chipVal}
                    type="button"
                    onClick={() => setAmount(chipVal)}
                    className={`px-2 py-0.5 rounded-xs text-[11px] font-mono transition-all cursor-pointer border ${
                      amount === chipVal
                        ? "bg-primary text-primary-foreground border-primary font-semibold shadow-2xs"
                        : "bg-muted/50 border-border/70 text-muted-foreground hover:text-foreground hover:bg-muted dark:bg-card-subtle dark:hover:border-primary/40"
                    }`}
                  >
                    {baseCurrency === "INR" ? `₹${Number(chipVal).toLocaleString("en-IN")}` : chipVal}
                  </button>
                ))}
              </div>
            </div>

            {/* Swap Button */}
            <div className="sm:col-span-1 flex justify-center pt-2 sm:pt-4">
              <Button
                variant="outline"
                size="icon"
                className="rounded-full h-8 w-8 border-border text-muted-foreground hover:bg-primary/10 hover:text-primary hover:border-primary/40 cursor-pointer"
                onClick={handleSwapCalculator}
                disabled={isRefreshing}
                title="Swap currencies"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
              </Button>
            </div>

            {/* Receive Amount */}
            <div className="sm:col-span-5 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-foreground">You Receive (Est.)</span>
                <span className="hidden sm:inline text-[11px] text-muted-foreground truncate">{targetCurrencyMeta.name}</span>
              </div>
              <div className="flex items-center justify-between gap-2 h-10 px-3 rounded-sm border border-border bg-muted/40 dark:bg-card-subtle font-mono text-base font-bold text-foreground">
                <span className="truncate tabular-nums">{convertedValue}</span>
                <Select value={selectedTarget} onValueChange={setSelectedTarget}>
                  <SelectTrigger className="h-7 w-20 shrink-0 text-xs font-semibold bg-background border-border text-foreground cursor-pointer rounded-xs">
                    <SelectValue placeholder={selectedTarget}>{selectedTarget}</SelectValue>
                  </SelectTrigger>
                  <SelectContent className="max-h-60 w-60 thin-scrollbar bg-card border-border rounded-sm">
                    {SUPPORTED_CURRENCIES.filter((c) => c.code !== baseCurrency).map((c) => (
                      <SelectItem key={c.code} value={c.code} className="text-xs cursor-pointer">
                        <span className="font-semibold">{c.code}</span> - {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Conversion Reference */}
              <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1 font-mono tabular-nums">
                <span>1 {baseCurrency} = {targetRate.toFixed(4)} {selectedTarget}</span>
                <span>1 {selectedTarget} = {(targetRate > 0 ? 1 / targetRate : 0).toFixed(4)} {baseCurrency}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Exchange Rate Watchlist */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Star className="w-3.5 h-3.5 text-primary fill-primary" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Exchange Rate Watchlist
            </h3>
            <span className="px-2 py-0.5 rounded-sm text-[10px] font-semibold bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950 font-mono tabular-nums">
              {watchlist.length} pinned
            </span>
          </div>

          {/* Add Currency to Watchlist Dropdown */}
          <div className="flex items-center gap-2 ml-auto shrink-0">
            <Select value={currencyToAdd} onValueChange={handleAddToWatchlist}>
              <SelectTrigger className="h-8 text-xs font-medium bg-background border-border text-foreground cursor-pointer w-44 rounded-sm">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Plus className="w-3.5 h-3.5 text-primary" />
                  <span>Add currency...</span>
                </div>
              </SelectTrigger>
              <SelectContent className="max-h-60 w-64 thin-scrollbar bg-card border-border rounded-sm">
                {SUPPORTED_CURRENCIES.filter(
                  (c) => c.code !== baseCurrency && !watchlist.includes(c.code)
                ).map((c) => (
                  <SelectItem key={c.code} value={c.code} className="text-xs cursor-pointer">
                    <span className="font-semibold">{c.code}</span> - {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {watchlist.length === 0 ? (
          <div className="p-6 rounded-sm border border-dashed border-border text-center text-xs text-muted-foreground">
            No currencies pinned to your watchlist. Use the &quot;Add currency&quot; selector above to pin destination rates.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {visibleWatchlist.map((code) => {
                const meta = SUPPORTED_CURRENCIES.find((c) => c.code === code) || {
                  code,
                  name: code,
                  symbol: "",
                  flag: "🌐",
                };
                const rate = rates?.rates?.[code] || 1;
                const change = rates?.changes?.[code] ?? 0;
                const isSelected = selectedTarget === code;

                return (
                  <div
                    key={code}
                    onClick={() => setSelectedTarget(code)}
                    className={`p-2.5 rounded-sm transition-all cursor-pointer relative group flex flex-col justify-between space-y-1.5 select-none ${
                      isSelected
                        ? "border border-sky-600 bg-sky-600 text-white dark:border-primary dark:bg-primary dark:text-zinc-950 shadow-sm"
                        : "prava-card-surface"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveFromWatchlist(code);
                      }}
                      className={`absolute top-1 right-1 h-5 w-5 rounded-full items-center justify-center hidden group-hover:flex transition-colors cursor-pointer ${
                        isSelected
                          ? "text-white/80 hover:text-white hover:bg-white/15 dark:text-zinc-950/75 dark:hover:text-zinc-950 dark:hover:bg-zinc-950/15"
                          : "text-muted-foreground/60 hover:text-destructive hover:bg-destructive/10"
                      }`}
                      title={`Remove ${code} from watchlist`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>

                    <div className="flex items-center gap-1.5">
                      <span className="text-sm">{meta.flag}</span>
                      <span className={`text-xs font-bold ${isSelected ? "text-white dark:text-zinc-950" : "text-foreground"}`}>
                        {code}
                      </span>
                    </div>

                    <div className={`font-mono text-xs font-bold tabular-nums ${isSelected ? "text-white dark:text-zinc-950" : "text-foreground"}`}>
                      {rate.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 3 })}
                    </div>

                    <div className="flex items-center justify-between text-[11px]">
                      <span
                        className={`font-mono font-medium flex items-center gap-0.5 tabular-nums ${
                          isSelected
                            ? change >= 0
                              ? "text-white/95 dark:text-zinc-950/90"
                              : "text-rose-100 dark:text-rose-950"
                            : change >= 0
                              ? "text-primary dark:text-sky-400"
                              : "text-rose-500"
                        }`}
                      >
                        {change >= 0 ? (
                          <TrendingUp className="w-2.5 h-2.5" />
                        ) : (
                          <TrendingDown className="w-2.5 h-2.5" />
                        )}
                        {change >= 0 ? `+${change}%` : `${change}%`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {watchlist.length > 4 && (
              <div className="flex justify-center pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAllWatchlist((prev) => !prev)}
                  className="h-7 px-3 text-xs font-medium text-primary hover:text-primary hover:bg-primary/10 cursor-pointer gap-1 rounded-sm"
                >
                  {showAllWatchlist ? (
                    <>
                      <span>Show less</span>
                      <ChevronUp className="w-3.5 h-3.5" />
                    </>
                  ) : (
                    <>
                      <span>Show more ({watchlist.length - 4} more)</span>
                      <ChevronDown className="w-3.5 h-3.5" />
                    </>
                  )}
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      {/* 3. Currency Performance & "Is My Currency Getting Stronger?" Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Performance Line Chart (2 Cols) */}
        <Card className="lg:col-span-2 rounded-sm prava-card-surface">
          <CardHeader className="p-4 sm:p-5 pb-3 border-b border-border/60">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <LineChart className="w-4 h-4 text-primary" />
                  <CardTitle className="text-sm font-semibold text-foreground">
                    {baseCurrency} / {selectedTarget} Performance
                  </CardTitle>
                  <span className="hidden sm:inline text-xs text-muted-foreground">
                    ({targetCurrencyMeta.name})
                  </span>
                </div>
                <CardDescription className="hidden sm:block text-xs text-muted-foreground mt-0.5">
                  Historical ECB exchange rates over time.
                </CardDescription>
              </div>

              {/* Target Currency Selector (left) & Range Toggle Buttons (right) */}
              <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
                <div className="flex items-center gap-1.5 text-xs shrink-0">
                  <span className="text-muted-foreground text-xs font-medium hidden sm:inline">
                    Pair:
                  </span>
                  <Select value={selectedTarget} onValueChange={setSelectedTarget}>
                    <SelectTrigger className="h-8 w-22 text-xs font-semibold bg-background border-border text-foreground cursor-pointer px-2 rounded-sm">
                      <SelectValue placeholder={selectedTarget}>{selectedTarget}</SelectValue>
                    </SelectTrigger>
                    <SelectContent className="max-h-60 w-60 thin-scrollbar bg-card border-border rounded-sm">
                      {SUPPORTED_CURRENCIES.filter((c) => c.code !== baseCurrency).map((c) => (
                        <SelectItem key={c.code} value={c.code} className="text-xs cursor-pointer">
                          <span className="font-semibold">{c.code}</span> - {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="inline-flex rounded-sm border border-border p-0.5 bg-muted/60 text-xs font-semibold shrink-0 ml-auto sm:ml-0">
                  {(["7D", "1M", "3M", "1Y"] as TimeRange[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRange(r)}
                      className={`px-2.5 py-1 rounded-xs transition-all cursor-pointer ${
                        range === r
                          ? "bg-primary text-primary-foreground shadow-2xs font-bold"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-4 sm:p-5 space-y-4">
            {/* Quick Metrics Bar */}
            {perfData && (
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-between gap-3 p-3 rounded-sm bg-muted/40 dark:bg-card-subtle border border-border/60 text-xs">
                <div>
                  <span className="text-[11px] text-muted-foreground block">Current Rate</span>
                  <span className="text-sm font-bold font-mono text-foreground tabular-nums">
                    1 {baseCurrency} = {perfData.currentRate} {selectedTarget}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] text-muted-foreground block">{range} Net Change</span>
                  <span
                    className={`text-sm font-bold font-mono flex items-center gap-1 tabular-nums ${
                      perfData.changePercent >= 0
                        ? "text-primary dark:text-sky-400"
                        : "text-rose-500"
                    }`}
                  >
                    {perfData.changePercent >= 0 ? "+" : ""}
                    {perfData.changePercent}% ({perfData.changeAmount >= 0 ? "+" : ""}
                    {perfData.changeAmount} {selectedTarget})
                  </span>
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <span className="text-[11px] text-muted-foreground block">Period Range</span>
                  <span className="text-xs font-medium font-mono text-muted-foreground tabular-nums">
                    Low: {perfData.lowRate} — High: {perfData.highRate}
                  </span>
                </div>
              </div>
            )}

            {/* Recharts Historical Area Chart */}
            <div className="relative w-full h-56 bg-muted/20 rounded-sm border border-border/50 pt-3 pr-2 pb-1 pl-0 flex items-center justify-center overflow-hidden">
              {isLoadingPerf ? (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-primary" />
                  <span>Loading historical rates...</span>
                </div>
              ) : perfData && perfData.points && perfData.points.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <AreaChart
                    data={perfData.points}
                    margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="fxPerfGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2D9BF0" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#2D9BF0" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="currentColor"
                      className="text-border/50"
                    />
                    <XAxis
                      dataKey="formattedDate"
                      minTickGap={24}
                      tick={{ fontSize: 10, fill: "currentColor" }}
                      className="text-muted-foreground font-mono"
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={["auto", "auto"]}
                      width={52}
                      tickFormatter={(v: number) => Number(v).toFixed(2)}
                      tick={{ fontSize: 10, fill: "currentColor" }}
                      className="text-muted-foreground font-mono"
                      axisLine={false}
                      tickLine={false}
                    />
                    <RechartsTooltip
                      cursor={{ stroke: "#2D9BF0", strokeWidth: 1, strokeDasharray: "3 3" }}
                      content={(props) => (
                        <FxPerformanceTooltip
                          active={props.active}
                          payload={
                            props.payload as ReadonlyArray<{
                              payload?: { formattedDate: string; rate: number };
                            }>
                          }
                          baseCurrency={baseCurrency}
                          selectedTarget={selectedTarget}
                        />
                      )}
                    />
                    <Area
                      type="monotone"
                      dataKey="rate"
                      stroke="#2D9BF0"
                      strokeWidth={2.25}
                      fillOpacity={1}
                      fill="url(#fxPerfGradient)"
                      activeDot={{
                        r: 4,
                        fill: "#2D9BF0",
                        stroke: "#ffffff",
                        strokeWidth: 2,
                      }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <span className="text-xs text-muted-foreground">Historical data not available for this pair.</span>
              )}
            </div>

            {/* X-Axis Date Range Label */}
            {perfData && (
              <div className="flex items-center justify-between text-[11px] text-muted-foreground font-mono px-1">
                <span>Start: {perfData.startDate}</span>
                <span>End: {perfData.endDate}</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 4. “Is My Currency Getting Stronger?” Section (1 Col) */}
        <Card className="rounded-sm prava-card-surface flex flex-col justify-between">
          <CardHeader className="p-4 sm:p-5 pb-3 border-b border-border/60">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" />
              <CardTitle className="text-sm font-semibold text-foreground">
                Is My Currency Getting Stronger?
              </CardTitle>
            </div>
            <CardDescription className="text-xs text-muted-foreground">
              Factual rate movement against {selectedTarget} over {range}.
            </CardDescription>
          </CardHeader>

          <CardContent className="p-4 sm:p-5 space-y-4 flex-1">
            {perfData ? (
              <div className="space-y-3.5">
                {/* Status Indicator Pill */}
                <div
                  className={`p-3 rounded-sm border flex items-center gap-3 ${
                    perfData.changePercent > 0
                      ? "bg-primary/10 border-primary/25 text-primary dark:text-sky-300"
                      : perfData.changePercent < 0
                      ? "bg-rose-500/10 border-rose-500/25 text-rose-600 dark:text-rose-400"
                      : "bg-muted dark:bg-card-subtle border-border text-muted-foreground"
                  }`}
                >
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-sm shrink-0 ${
                      perfData.changePercent > 0
                        ? "bg-primary/15 text-primary dark:text-sky-300"
                        : perfData.changePercent < 0
                        ? "bg-rose-500/15 text-rose-600 dark:text-rose-300"
                        : "bg-muted-foreground/20 text-muted-foreground"
                    }`}
                  >
                    {perfData.changePercent > 0 ? (
                      <TrendingUp className="w-4 h-4" />
                    ) : perfData.changePercent < 0 ? (
                      <TrendingDown className="w-4 h-4" />
                    ) : (
                      <Info className="w-4 h-4" />
                    )}
                  </div>

                  <div>
                    <span className="text-xs font-bold block">
                      {perfData.changePercent > 0
                        ? `${baseCurrency} is Strengthening (+${perfData.changePercent}%)`
                        : perfData.changePercent < 0
                        ? `${baseCurrency} is Weakening (${perfData.changePercent}%)`
                        : `${baseCurrency} is Stable (0.00%)`}
                    </span>
                    <span className="text-[11px] opacity-90 block">
                      Over the last {range === "7D" ? "7 days" : range === "1M" ? "1 month" : range === "3M" ? "3 months" : "1 year"}
                    </span>
                  </div>
                </div>

                {/* Clear Factual Explanation */}
                <div className="text-xs text-muted-foreground leading-relaxed space-y-2">
                  <p>
                    {perfData.changePercent > 0 ? (
                      <>
                        Your preferred currency (<strong className="text-foreground">{baseCurrency}</strong>) buys{" "}
                        <strong className="text-foreground">more {selectedTarget}</strong> now than it did at the start of this {range} window. On {perfData.startDate}, 1 {baseCurrency} was worth <strong className="text-foreground">{perfData.initialRate} {selectedTarget}</strong>, compared to <strong className="text-foreground">{perfData.currentRate} {selectedTarget}</strong> today.
                      </>
                    ) : perfData.changePercent < 0 ? (
                      <>
                        Your preferred currency (<strong className="text-foreground">{baseCurrency}</strong>) buys{" "}
                        <strong className="text-foreground">less {selectedTarget}</strong> now than it did at the start of this {range} window. On {perfData.startDate}, 1 {baseCurrency} was worth <strong className="text-foreground">{perfData.initialRate} {selectedTarget}</strong>, compared to <strong className="text-foreground">{perfData.currentRate} {selectedTarget}</strong> today.
                      </>
                    ) : (
                      <>
                        The exchange rate between <strong className="text-foreground">{baseCurrency}</strong> and <strong className="text-foreground">{selectedTarget}</strong> has remained virtually unchanged at <strong className="text-foreground">{perfData.currentRate}</strong> across this {range} period.
                      </>
                    )}
                  </p>
                </div>

                {/* Practical Purchasing Power Example */}
                <div className="p-3 rounded-sm bg-muted/40 dark:bg-card-subtle border border-border/60 space-y-1">
                  <span className="text-[11px] font-semibold text-foreground block">
                    Travel Purchasing Power (100 {baseCurrency})
                  </span>
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="text-muted-foreground">Start of period:</span>
                    <span className="font-semibold text-foreground">
                      {(100 * perfData.initialRate).toFixed(2)} {selectedTarget}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="text-muted-foreground">Today:</span>
                    <span className="font-bold text-primary">
                      {(100 * perfData.currentRate).toFixed(2)} {selectedTarget}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-muted-foreground">
                Select a currency pair to analyze historical strength.
              </div>
            )}

            {/* Non-advisory disclaimer */}
            <div className="pt-2 border-t border-border/50 text-[11px] text-muted-foreground leading-snug">
              Note: Historical exchange rate movements reflect market changes over the selected timeframe and are provided for travel budgeting reference only. Does not constitute financial advice.
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 1. Trip Currency Ratings (Popular & Travel Hubs) */}
      <Card className="rounded-sm prava-card-surface overflow-hidden">
        <CardHeader className="p-4 sm:p-5 pb-3 border-b border-border/50">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" />
                <CardTitle className="text-sm font-semibold text-foreground">
                  Trip Currency Ratings (Relative to 1 {baseCurrency})
                </CardTitle>
              </div>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Compare exchange rates and recent trends for major worldwide travel destinations.
              </CardDescription>
            </div>

            {/* Search Input for currencies */}
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Filter currencies (e.g. Yen, EUR, Peso)..."
                className="pl-8 h-8 text-xs bg-background border-border text-foreground rounded-sm"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-muted/40 border-b border-border text-muted-foreground text-[11px] font-semibold">
              <tr>
                <th className="py-2.5 px-4">Currency</th>
                <th className="py-2.5 px-4 font-sans font-semibold">1 {baseCurrency} Buys / Inverse</th>
                <th className="py-2.5 px-4 font-sans font-semibold">Period Change</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {filteredCurrencies.map((curr) => {
                const rate = rates?.rates?.[curr.code] || 1;
                const inverse = rate > 0 ? (1 / rate).toFixed(4) : "0";
                const change = rates?.changes?.[curr.code] ?? 0;
                const isWatchlisted = watchlist.includes(curr.code);

                return (
                  <tr
                    key={curr.code}
                    className="transition-colors hover:bg-muted/30"
                  >
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="text-base">{curr.flag}</span>
                        <div>
                          <span className="font-bold text-foreground mr-1">{curr.code}</span>
                          <span className="text-muted-foreground text-[11px]">
                            {curr.name} ({curr.symbol})
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="py-2.5 px-4 font-mono text-xs tabular-nums">
                      <span className="font-bold text-foreground">
                        {rate.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 4,
                        })}
                      </span>
                      <span className="text-muted-foreground/60 mx-1.5 font-normal">/</span>
                      <span className="text-muted-foreground font-medium">
                        {inverse}
                      </span>
                    </td>

                    <td className="py-2.5 px-4 font-mono tabular-nums">
                      <span
                        className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-xs text-[11px] font-semibold ${
                          change >= 0
                            ? "bg-primary/10 text-primary dark:text-sky-300"
                            : "bg-rose-500/10 text-rose-500"
                        }`}
                      >
                        {change >= 0 ? (
                          <TrendingUp className="w-3 h-3" />
                        ) : (
                          <TrendingDown className="w-3 h-3" />
                        )}
                        {change >= 0 ? `+${change}%` : `${change}%`}
                      </span>
                    </td>

                    <td className="py-2.5 px-4 text-right">
                      <div className="flex items-center justify-end">
                        <Button
                          variant={isWatchlisted ? "secondary" : "ghost"}
                          size="sm"
                          className="h-7 text-[11px] px-2.5 cursor-pointer rounded-xs"
                          onClick={() =>
                            isWatchlisted
                              ? handleRemoveFromWatchlist(curr.code)
                              : handleAddToWatchlist(curr.code)
                          }
                          title={isWatchlisted ? "Remove from watchlist" : "Pin to watchlist"}
                        >
                          <Star
                            className={`w-3 h-3 mr-1 ${
                              isWatchlisted ? "fill-primary text-primary" : "text-muted-foreground"
                            }`}
                          />
                          {isWatchlisted ? "Pinned" : "Pin"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

