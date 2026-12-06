"use client";

import { useState } from "react";

import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, Compass, MapPin, RotateCcw, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";

import { cn } from "@/lib/utils";

import { AI_ASSISTANT_SCENARIOS } from "@/features/landing/ai-assistance-data";

const easeDecelerate = [0.16, 1, 0.3, 1] as const;

const DEFAULT_SELECTED_STOPS: Record<number, boolean> = {
  0: true,
  1: true,
  2: true,
  3: true,
};

export function AiAssistanceSection() {
  const [applied, setApplied] = useState(false);
  const [showReasoning, setShowReasoning] = useState(true);
  const [activeScenarioIndex, setActiveScenarioIndex] = useState(0);
  const [acceptedStops, setAcceptedStops] = useState<Record<number, boolean>>(
    DEFAULT_SELECTED_STOPS
  );

  const scenario = AI_ASSISTANT_SCENARIOS[activeScenarioIndex];

  const toggleStop = (index: number, value: boolean) => {
    setAcceptedStops((prev) => ({ ...prev, [index]: value }));
    setApplied(false);
  };

  const handleSelectScenario = (index: number) => {
    if (index === activeScenarioIndex) return;
    setActiveScenarioIndex(index);
    setAcceptedStops(DEFAULT_SELECTED_STOPS);
    setApplied(false);
  };

  const handleReset = () => {
    setAcceptedStops(DEFAULT_SELECTED_STOPS);
    setApplied(false);
  };

  const selectedCount = scenario.stops.filter(
    (_, index) => acceptedStops[index] !== false
  ).length;

  return (
    <section
      data-nav-theme="dark"
      className="py-16 sm:py-24 lg:py-28 border-t border-zinc-200/80 dark:border-zinc-800/80 bg-canvas dark:bg-zinc-950 transition-colors overflow-hidden"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-10 lg:px-16 space-y-10 sm:space-y-12">
        {/* Editorial Split Header with Responsive Typography */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-end">
          <div className="lg:col-span-6 space-y-3">
            <motion.span
              className="inline-block text-[11px] font-semibold tracking-widest text-primary uppercase font-sans"
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.5, ease: easeDecelerate }}
            >
              Intelligent Accelerant
            </motion.span>

            <motion.h2
              className="text-3xl sm:text-4xl lg:text-5xl font-light tracking-tight text-zinc-950 dark:text-zinc-50 leading-[1.15] wrap-break-word text-balance"
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-60px" }}
              variants={{
                hidden: { opacity: 0 },
                visible: {
                  opacity: 1,
                  transition: {
                    staggerChildren: 0.08,
                    delayChildren: 0.05,
                  },
                },
              }}
            >
              <span className="block">
                {["When", "you", "need"].map((word) => (
                  <motion.span
                    key={word}
                    variants={{
                      hidden: { opacity: 0, y: 16, filter: "blur(6px)" },
                      visible: {
                        opacity: 1,
                        y: 0,
                        filter: "blur(0px)",
                        transition: { duration: 0.65, ease: easeDecelerate },
                      },
                    }}
                    className="inline-block mr-[0.28em]"
                  >
                    {word}
                  </motion.span>
                ))}
              </span>
              <span className="block font-serif italic font-normal text-zinc-800 dark:text-zinc-200 mt-1 sm:mt-2">
                {["a", "little", "help."].map((word) => (
                  <motion.span
                    key={word}
                    variants={{
                      hidden: { opacity: 0, y: 16, filter: "blur(6px)" },
                      visible: {
                        opacity: 1,
                        y: 0,
                        filter: "blur(0px)",
                        transition: { duration: 0.7, ease: easeDecelerate },
                      },
                    }}
                    className="inline-block mr-[0.28em]"
                  >
                    {word}
                  </motion.span>
                ))}
              </span>
            </motion.h2>
          </div>

          <motion.div
            className="hidden lg:block lg:col-span-6"
            initial={{ opacity: 0, y: 12, filter: "blur(4px)" }}
            whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.7, delay: 0.25, ease: easeDecelerate }}
          >
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 font-normal leading-relaxed wrap-break-word text-balance">
              Prava Assist is not an autonomous bot taking over your plans—it is an
              intelligent thinking partner grounded directly in your trip&apos;s real
              constraints. AI drafts proposals. You stay in full control.
            </p>
          </motion.div>
        </div>

        {/* Option A: Refined Unified Workspace Proposal Frame */}
        <motion.div
          className="rounded-lg border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm dark:shadow-black/40 overflow-hidden max-w-full"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.75, delay: 0.1, ease: easeDecelerate }}
        >
          {/* Workspace Context Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-50/90 dark:bg-zinc-950/80 px-4 sm:px-6 py-3 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
              <span className="font-semibold text-zinc-950 dark:text-zinc-100 tracking-tight shrink-0">
                Prava Assist
              </span>
              <span className="text-zinc-300 dark:text-zinc-700 shrink-0">/</span>
              <span className="truncate text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 font-normal">
                {scenario.tripContext}
              </span>
            </div>

            <span
              className={cn(
                "inline-flex items-center gap-1.5 self-start sm:self-auto px-2 py-0.5 rounded-xs border text-[10px] font-semibold uppercase tracking-wider shrink-0 transition-colors",
                applied
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  : "border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400"
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  applied ? "bg-emerald-500" : "bg-primary"
                )}
              />
              {applied ? "Applied to Workspace" : "Structured Proposal"}
            </span>
          </div>

          <div className="p-4 sm:p-6 lg:p-8 space-y-5 sm:space-y-6">
            {/* Editorial Prompt Command Bar */}
            <div className="rounded-sm border border-zinc-200/90 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/60 px-3.5 sm:px-5 py-3 sm:py-3.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 min-w-0">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-primary shrink-0">
                <Sparkles className="h-3 w-3" />
                Prompt
              </span>
              <div className="hidden sm:block h-3.5 w-px bg-zinc-200 dark:bg-zinc-800 shrink-0" />
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={scenario.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2, ease: easeDecelerate }}
                  className="text-sm sm:text-base font-serif italic text-zinc-900 dark:text-zinc-100 leading-snug wrap-break-word min-w-0 flex-1"
                >
                  &ldquo;{scenario.prompt}&rdquo;
                </motion.p>
              </AnimatePresence>
            </div>

            {/* Scenario Content Area */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={scenario.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.24, ease: easeDecelerate }}
                className="space-y-4 sm:space-y-5 min-w-0"
              >
                {/* Collapsible Reasoning Accordion */}
                <div className="hidden sm:block rounded-sm border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 min-w-0 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowReasoning((prev) => !prev)}
                    aria-expanded={showReasoning}
                    className="w-full flex items-center justify-between px-4 py-3 text-[11px] uppercase tracking-widest text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-200 cursor-pointer font-semibold gap-2 transition-colors"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Compass className="h-3.5 w-3.5 text-primary shrink-0" />
                      <span className="truncate">{scenario.reasoningTitle}</span>
                    </span>
                    <ChevronDown
                      className={cn(
                        "h-3.5 w-3.5 shrink-0 transition-transform duration-200",
                        showReasoning && "rotate-180"
                      )}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {showReasoning && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{
                          height: "auto",
                          opacity: 1,
                          transition: {
                            height: { duration: 0.24, ease: easeDecelerate },
                            opacity: { duration: 0.18, ease: "easeOut" },
                          },
                        }}
                        exit={{
                          height: 0,
                          opacity: 0,
                          transition: {
                            height: { duration: 0.2, ease: easeDecelerate },
                            opacity: { duration: 0.12, ease: "easeIn" },
                          },
                        }}
                        className="overflow-hidden"
                      >
                        <div className="px-4 pb-3.5 pt-2 border-t border-zinc-200/70 dark:border-zinc-800/80">
                          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed font-sans wrap-break-word">
                            {scenario.reasoningBody}
                          </p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Editorial Summary */}
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed wrap-break-word">
                  {scenario.summary}
                </p>

                {/* Structured Travel Proposal Schedule */}
                <div className="rounded-sm border border-zinc-200/90 dark:border-zinc-800 overflow-hidden bg-white dark:bg-zinc-950/40 text-[11px] sm:text-xs min-w-0">
                  <div className="flex items-center justify-between px-3.5 sm:px-5 py-2.5 sm:py-3 bg-zinc-50/90 dark:bg-zinc-950/80 text-[10px] sm:text-[11px] text-zinc-600 dark:text-zinc-400 uppercase tracking-widest border-b border-zinc-200/80 dark:border-zinc-800/80 font-semibold">
                    <span className="flex items-center gap-2 truncate">
                      <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                      <span className="truncate">{scenario.proposalHeading}</span>
                    </span>
                    <span className="tabular-nums shrink-0 ml-2 font-medium text-zinc-500 dark:text-zinc-400">
                      {selectedCount} of {scenario.stops.length} Included
                    </span>
                  </div>

                  <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                    {scenario.stops.map((item, index) => {
                      const isChosen = acceptedStops[index] !== false;
                      return (
                        <div
                          key={item.title}
                          className={cn(
                            "p-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 transition-colors",
                            index >= 2 && "hidden sm:flex",
                            isChosen
                              ? "hover:bg-zinc-50/80 dark:hover:bg-zinc-900/60"
                              : "opacity-50 bg-zinc-50/50 dark:bg-zinc-950/40"
                          )}
                        >
                          {/* Left: Time + Title + Context Details */}
                          <div className="flex items-start gap-3 sm:gap-4 min-w-0 flex-1">
                            <span className="text-xs font-semibold text-primary w-11 sm:w-12 shrink-0 tabular-nums pt-0.5">
                              {item.time}
                            </span>
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                <span
                                  className={cn(
                                    "font-medium text-xs sm:text-sm text-zinc-950 dark:text-zinc-50 wrap-break-word",
                                    !isChosen && "line-through text-zinc-400 dark:text-zinc-500"
                                  )}
                                >
                                  {item.title}
                                </span>
                                <span className="text-[9px] sm:text-[10px] text-zinc-600 dark:text-zinc-400 bg-zinc-100/90 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 px-1.5 sm:px-2 py-0.5 rounded-xs font-medium shrink-0">
                                  {item.tag}
                                </span>
                              </div>
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 wrap-break-word leading-snug">
                                {item.loc} ·{" "}
                                <span className="text-zinc-400 dark:text-zinc-500 whitespace-nowrap tabular-nums">
                                  {item.duration}
                                </span>
                              </p>
                            </div>
                          </div>

                          {/* Right: Interactive Yes / No Selection Control */}
                          <div className="flex items-center justify-between sm:justify-end gap-2.5 pt-2 sm:pt-0 border-t sm:border-t-0 border-zinc-200/60 dark:border-zinc-800/60 shrink-0">
                            <span className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase tracking-widest font-semibold">
                              Include
                            </span>
                            <div className="inline-flex items-center rounded-sm p-0.5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800">
                              <button
                                type="button"
                                onClick={() => toggleStop(index, true)}
                                className={cn(
                                  "px-2.5 py-1 text-[11px] rounded-xs font-medium transition-all cursor-pointer",
                                  isChosen
                                    ? "bg-white dark:bg-zinc-800 text-primary shadow-2xs font-semibold"
                                    : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
                                )}
                              >
                                Yes
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleStop(index, false)}
                                className={cn(
                                  "px-2.5 py-1 text-[11px] rounded-xs font-medium transition-all cursor-pointer",
                                  !isChosen
                                    ? "bg-white dark:bg-zinc-800 text-destructive shadow-2xs font-semibold"
                                    : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
                                )}
                              >
                                No
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Accept Proposal Action Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-tight">
                    Atomic transaction: {selectedCount} of {scenario.stops.length} stops
                    selected to update in your workspace
                  </span>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    {applied && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleReset}
                        className="h-9 px-3 rounded-sm text-xs gap-1.5 border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 shadow-none shrink-0"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Reset</span>
                      </Button>
                    )}

                    <Button
                      size="sm"
                      onClick={() => setApplied(true)}
                      disabled={applied || selectedCount === 0}
                      className={cn(
                        "w-full sm:w-auto text-xs h-9 px-4 rounded-sm gap-1.5 transition-all cursor-pointer font-medium shadow-none border-transparent",
                        applied
                          ? "bg-emerald-600 text-white hover:bg-emerald-600 dark:bg-emerald-600 dark:text-white dark:hover:bg-emerald-600 opacity-100"
                          : "bg-zinc-950 text-white hover:bg-black dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                      )}
                    >
                      {applied ? (
                        <>
                          <Check className="h-3.5 w-3.5 shrink-0" />
                          <span>Applied {selectedCount} Stops to Itinerary</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5 shrink-0" />
                          <span>Accept {selectedCount} Stops</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Interactive Prompt Scenarios */}
            <div className="pt-4 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-2.5">
              <span className="block text-[10px] uppercase text-zinc-500 dark:text-zinc-400 font-semibold tracking-widest">
                Try other contextual prompts
              </span>
              <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
                {AI_ASSISTANT_SCENARIOS.map((item, index) => {
                  const isActive = index === activeScenarioIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectScenario(index)}
                      aria-pressed={isActive}
                      className={cn(
                        "text-[11px] px-3 py-1.5 rounded-sm border transition-colors cursor-pointer text-left wrap-break-word max-w-full",
                        index >= 2 && "hidden sm:inline-flex",
                        isActive
                          ? "border-primary/40 bg-primary/10 text-zinc-950 dark:text-zinc-50 font-medium"
                          : "border-zinc-200/90 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 text-zinc-600 dark:text-zinc-400 hover:border-zinc-300 dark:hover:border-zinc-700 hover:text-zinc-950 dark:hover:text-zinc-200"
                      )}
                    >
                      &ldquo;{item.prompt}&rdquo;
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

