"use client";

import { Star } from "lucide-react";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { cn } from "@/lib/utils";

import { PRAVA_GITHUB_REPO_URL } from "@/features/landing/constants";

interface GithubStarLinkProps {
  isNavDark?: boolean;
  variant?: "icon" | "mobile-row";
  className?: string;
  onNavigate?: () => void;
}

export function GithubStarLink({
  isNavDark = false,
  variant = "icon",
  className,
  onNavigate,
}: GithubStarLinkProps) {
  if (variant === "mobile-row") {
    return (
      <a
        href={PRAVA_GITHUB_REPO_URL}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onNavigate}
        className={cn(
          "w-full flex items-center justify-between px-3.5 py-2 rounded-sm border text-xs font-medium transition-colors duration-200 cursor-pointer",
          isNavDark
            ? "border-zinc-800 bg-zinc-900/60 text-zinc-200 hover:bg-zinc-800 hover:text-white"
            : "border-zinc-200 bg-zinc-50/90 text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950",
          className
        )}
      >
        <span className="inline-flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/github.svg"
            alt=""
            aria-hidden="true"
            className={cn("h-3.5 w-3.5 shrink-0", isNavDark && "invert")}
          />
          <span>Give a star on GitHub</span>
        </span>
        <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-400 shrink-0" />
      </a>
    );
  }

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <a
            href={PRAVA_GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onNavigate}
            aria-label="Give a star on GitHub"
            className={cn(
              "group relative inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-sm transition-colors duration-300 cursor-pointer",
              isNavDark
                ? "text-zinc-300 hover:bg-zinc-800 hover:text-white"
                : "text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950",
              className
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/github.svg"
              alt=""
              aria-hidden="true"
              className={cn(
                "h-4 w-4 transition-transform duration-200 group-hover:scale-105",
                isNavDark && "invert"
              )}
            />
            <Star className="absolute top-1 right-1 h-2.5 w-2.5 text-amber-500 fill-amber-400 transition-transform duration-200 group-hover:scale-110" />
          </a>
        </TooltipTrigger>
        <TooltipContent side="bottom" align="center">
          <p className="text-xs">Give a star on GitHub</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
