"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useTheme } from "next-themes";

import { ThemeToggle } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";

import { cn } from "@/lib/utils";

import { GithubStarLink } from "./github-star-link";

import { LANDING_NAV_ITEMS } from "@/features/landing/constants";

import type { User } from "@supabase/supabase-js";

interface LandingHeaderProps {
  user: User | null;
}

const subscribeMounted = () => () => {};
const easeDecelerate = [0.16, 1, 0.3, 1] as const;

export function LandingHeader({ user }: LandingHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSectionTheme, setActiveSectionTheme] = useState<"light" | "dark">("light");
  const [activeSectionAlwaysDark, setActiveSectionAlwaysDark] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const { resolvedTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribeMounted, () => true, () => false);

  // Detect which section is currently positioned beneath the sticky navbar
  const evaluateNavbarTheme = useCallback(() => {
    const sections = Array.from(
      document.querySelectorAll<HTMLElement>("main > section, [data-nav-theme]")
    );
    if (!sections.length) return;

    // Viewport position just beneath the 64px navbar
    const navTriggerY = 56;
    let detectedTheme: "light" | "dark" = "light";
    let detectedAlwaysDark = false;

    for (const section of sections) {
      const rect = section.getBoundingClientRect();
      if (rect.top <= navTriggerY && rect.bottom > navTriggerY) {
        const navThemeAttr = section.getAttribute("data-nav-theme");
        const alwaysDarkAttr = section.getAttribute("data-always-dark") === "true";

        if (navThemeAttr === "dark") {
          detectedTheme = "dark";
        } else if (navThemeAttr === "light") {
          detectedTheme = "light";
        } else {
          detectedTheme = section.className.includes("dark:bg") ? "dark" : "light";
        }

        detectedAlwaysDark = alwaysDarkAttr;
        break;
      }
    }

    setActiveSectionTheme(detectedTheme);
    setActiveSectionAlwaysDark(detectedAlwaysDark);
  }, []);

  useEffect(() => {
    let ticking = false;
    let frameId = 0;

    const onScroll = () => {
      if (!ticking) {
        frameId = window.requestAnimationFrame(() => {
          evaluateNavbarTheme();
          ticking = false;
        });
        ticking = true;
      }
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", evaluateNavbarTheme, { passive: true });

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", evaluateNavbarTheme);
    };
  }, [evaluateNavbarTheme]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setMobileMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileMenuOpen]);

  // The navbar turns dark text->light text when the section is dark AND the page is in dark mode,
  // OR if the section itself has an inherently dark surface (such as the photographic LandscapeBanner).
  const isNavDark = mounted && (
    activeSectionAlwaysDark || (resolvedTheme === "dark" && activeSectionTheme === "dark")
  );

  // Smooth scroll to top when clicking the brand logo
  const handleLogoClick = (e: React.MouseEvent) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
    if (window.location.hash) {
      window.history.pushState(null, "", window.location.pathname);
    }
  };

  // Smooth scroll to specific landing sections with sticky offset
  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, targetId: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    const element = document.getElementById(targetId);
    if (element) {
      const headerOffset = 64;
      const elementPosition = element.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.pageYOffset - headerOffset;
      window.scrollTo({
        top: Math.max(0, offsetPosition),
        behavior: "smooth",
      });
      window.history.pushState(null, "", `#${targetId}`);
    }
  };

  return (
    <header
      ref={headerRef}
      className={cn(
        "sticky top-0 z-50 w-full backdrop-blur-md backdrop-saturate-150 transition-all duration-300",
        isNavDark
          ? "border-b border-zinc-800/80 bg-zinc-950/75 shadow-md shadow-black/20"
          : "border-b border-zinc-200/60 bg-white/80 shadow-2xs"
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 sm:px-10 lg:px-16">
        {/* Brand with Smooth Scroll to Top */}
        <Link
          href="/"
          onClick={handleLogoClick}
          className="group flex items-center gap-3 cursor-pointer"
          aria-label="Scroll to top"
        >
          <Image
            src="/logo.png"
            alt="Prava"
            width={26}
            height={26}
            className="w-6.5 h-6.5 object-contain transition-transform duration-300 group-hover:scale-105"
            priority
          />
          <span
            className={cn(
              "font-brand font-medium tracking-[0.26em] text-base sm:text-lg uppercase transition-colors duration-300",
              isNavDark ? "text-zinc-50" : "text-zinc-950"
            )}
          >
            Prava
          </span>
        </Link>

        {/* Center Editorial Links with Dynamic Theme Color Transition */}
        <nav className="hidden md:flex items-center gap-8 text-xs font-medium tracking-normal">
          {LANDING_NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => handleNavClick(e, item.id)}
              className={cn(
                "transition-colors duration-300 cursor-pointer",
                isNavDark
                  ? "text-zinc-400 hover:text-white"
                  : "text-zinc-600 hover:text-zinc-950"
              )}
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Right CTA Group */}
        <div className="flex items-center gap-3 sm:gap-4">
          <GithubStarLink isNavDark={isNavDark} className="hidden md:inline-flex" />
          <ThemeToggle />

          {user ? (
            <Link href="/dashboard" className="hidden sm:inline-flex">
              <Button
                size="sm"
                className={cn(
                  "text-xs font-medium px-4 h-8 rounded-sm gap-1.5 cursor-pointer shadow-none transition-all duration-300 border-transparent",
                  isNavDark
                    ? "bg-zinc-100 text-zinc-950 hover:bg-white dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                    : "bg-zinc-950 text-white hover:bg-black dark:bg-zinc-950 dark:text-white dark:hover:bg-black"
                )}
              >
                <span>Dashboard</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          ) : (
            <ButtonGroup className="hidden sm:inline-flex items-center">
              <Button
                asChild
                variant="ghost"
                size="sm"
                className={cn(
                  "text-xs font-medium px-3.5 h-8 rounded-sm cursor-pointer shadow-none transition-all duration-300",
                  isNavDark
                    ? "text-zinc-300 hover:text-white hover:bg-white/30"
                    : "text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100"
                )}
              >
                <Link href="/auth">Sign In</Link>
              </Button>
              <Button
                asChild
                size="sm"
                className={cn(
                  "text-xs font-medium px-4 h-8 rounded-sm gap-1.5 cursor-pointer shadow-none transition-all duration-300 border-transparent",
                  isNavDark
                    ? "bg-zinc-100 text-zinc-950 hover:bg-white dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                    : "bg-zinc-950 text-white hover:bg-black dark:bg-zinc-950 dark:text-white dark:hover:bg-black"
                )}
              >
                <Link href="/auth?tab=signup">
                  <span>Start Planning</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </Button>
            </ButtonGroup>
          )}

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className={cn(
              "md:hidden p-1.5 rounded-sm transition-colors duration-300 cursor-pointer flex items-center justify-center",
              isNavDark
                ? "text-zinc-300 hover:bg-zinc-800"
                : "text-zinc-600 hover:bg-zinc-100"
            )}
            aria-label="Toggle Navigation Menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="landing-mobile-menu"
          >
            <AnimatePresence mode="wait" initial={false}>
              {mobileMenuOpen ? (
                <motion.span
                  key="close-icon"
                  initial={{ opacity: 0, rotate: -90, scale: 0.75 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 90, scale: 0.75 }}
                  transition={{ duration: 0.16, ease: easeDecelerate }}
                  className="inline-flex"
                >
                  <X className="h-5 w-5" />
                </motion.span>
              ) : (
                <motion.span
                  key="menu-icon"
                  initial={{ opacity: 0, rotate: 90, scale: 0.75 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: -90, scale: 0.75 }}
                  transition={{ duration: 0.16, ease: easeDecelerate }}
                  className="inline-flex"
                >
                  <Menu className="h-5 w-5" />
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu (overlaid below sticky header so page content never shifts) */}
      <AnimatePresence initial={false}>
        {mobileMenuOpen && (
          <motion.div
            id="landing-mobile-menu"
            key="landing-mobile-menu"
            initial={{ height: 0, opacity: 0 }}
            animate={{
              height: "auto",
              opacity: 1,
              transition: {
                height: { duration: 0.28, ease: easeDecelerate },
                opacity: { duration: 0.2, ease: "easeOut" },
              },
            }}
            exit={{
              height: 0,
              opacity: 0,
              transition: {
                height: { duration: 0.22, ease: easeDecelerate },
                opacity: { duration: 0.14, ease: "easeIn" },
              },
            }}
            className={cn(
              "md:hidden absolute inset-x-0 top-full z-40 overflow-hidden border-b shadow-lg backdrop-blur-lg transition-colors duration-300",
              isNavDark
                ? "border-zinc-800/80 bg-zinc-950/95 text-zinc-200 shadow-black/40"
                : "border-zinc-200/80 bg-white/95 text-zinc-800 shadow-zinc-950/10"
            )}
          >
            <div className="px-6 py-5 space-y-4">
              <motion.nav
                initial="closed"
                animate="open"
                exit="closed"
                variants={{
                  closed: { opacity: 0 },
                  open: {
                    opacity: 1,
                    transition: { staggerChildren: 0.04, delayChildren: 0.04 },
                  },
                }}
                className="flex flex-col space-y-3 text-sm font-medium"
              >
                {LANDING_NAV_ITEMS.map((item) => (
                  <motion.a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={(e) => handleNavClick(e, item.id)}
                    variants={{
                      closed: { opacity: 0, y: -6 },
                      open: {
                        opacity: 1,
                        y: 0,
                        transition: { duration: 0.22, ease: easeDecelerate },
                      },
                    }}
                    className={cn(
                      "py-1 cursor-pointer transition-colors duration-200",
                      isNavDark ? "hover:text-white" : "hover:text-zinc-950"
                    )}
                  >
                    {item.label}
                  </motion.a>
                ))}
              </motion.nav>
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  transition: { duration: 0.22, delay: 0.14, ease: easeDecelerate },
                }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                className={cn(
                  "pt-2 border-t flex flex-col gap-2",
                  isNavDark ? "border-zinc-800" : "border-zinc-200"
                )}
              >
                {user ? (
                  <Button
                    asChild
                    className={cn(
                      "w-full rounded-sm text-xs border-transparent shadow-none",
                      isNavDark
                        ? "bg-zinc-100 text-zinc-950 hover:bg-white dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                        : "bg-zinc-950 text-white hover:bg-black dark:bg-zinc-950 dark:text-white dark:hover:bg-black"
                    )}
                  >
                    <Link href="/dashboard" onClick={() => setMobileMenuOpen(false)}>
                      Go to Dashboard
                    </Link>
                  </Button>
                ) : (
                  <>
                    <Button
                      variant="outline"
                      asChild
                      className={cn(
                        "w-full rounded-sm text-xs shadow-none",
                        isNavDark
                          ? "bg-transparent border-zinc-700 text-zinc-100 hover:bg-zinc-800 hover:text-white"
                          : "bg-white border-zinc-300 text-zinc-900 hover:bg-zinc-100 hover:text-zinc-950"
                      )}
                    >
                      <Link href="/auth" onClick={() => setMobileMenuOpen(false)}>
                        Sign In
                      </Link>
                    </Button>
                    <Button
                      asChild
                      className={cn(
                        "w-full rounded-sm text-xs border-transparent shadow-none",
                        isNavDark
                          ? "bg-zinc-100 text-zinc-950 hover:bg-white dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                          : "bg-zinc-950 text-white hover:bg-black dark:bg-zinc-950 dark:text-white dark:hover:bg-black"
                      )}
                    >
                      <Link href="/auth?tab=signup" onClick={() => setMobileMenuOpen(false)}>
                        Start Planning
                      </Link>
                    </Button>
                  </>
                )}
                <GithubStarLink
                  variant="mobile-row"
                  isNavDark={isNavDark}
                  onNavigate={() => setMobileMenuOpen(false)}
                />
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
