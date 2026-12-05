"use client";

import { useState, useSyncExternalStore } from "react";

import { Moon, Sun } from "lucide";
import { MorphIcon } from "morphicons/react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { cn } from "@/lib/utils";

interface ThemeToggleProps {
  className?: string;
  iconSize?: number;
}

const subscribeMounted = () => () => {};

export function ThemeToggle({ className, iconSize = 19 }: ThemeToggleProps) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribeMounted, () => true, () => false);
  const [displayDark, setDisplayDark] = useState<boolean | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const isCurrentDark = mounted && (resolvedTheme === "dark" || theme === "dark");
  const activeDark = displayDark !== null ? displayDark : isCurrentDark;

  const toggleTheme = () => {
    if (isTransitioning) return;
    setIsTransitioning(true);

    const nextIsDark = !activeDark;
    const nextTheme = nextIsDark ? "dark" : "light";

    // Start morph animation first
    setDisplayDark(nextIsDark);

    // Delay the actual application theme switch so the morph plays smoothly
    setTimeout(() => {
      setTheme(nextTheme);
      setTimeout(() => {
        setIsTransitioning(false);
      }, 150);
    }, 240);
  };

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            disabled={isTransitioning}
            className={cn(
              "h-8 w-8 rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-primary dark:bg-black dark:text-white dark:hover:bg-black dark:hover:text-white sm:h-9 sm:w-9",
              className
            )}
            aria-label="Toggle theme"
          >
            {mounted ? (
              <MorphIcon
                icon={activeDark ? Sun : Moon}
                size={iconSize}
                strokeWidth={2.2}
                className="text-foreground transition-colors duration-300 dark:text-white"
                spring="snappy"
              />
            ) : (
              <div className="h-5 w-5" />
            )}
            <span className="sr-only">Toggle theme</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom" align="center">
          <p className="text-xs">
            {activeDark ? "Switch to Light mode" : "Switch to Dark mode"}
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export default ThemeToggle;
