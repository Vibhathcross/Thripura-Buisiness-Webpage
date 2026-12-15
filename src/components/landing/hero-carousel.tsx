"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Printer } from "lucide-react";
import type { AppLocale } from "@/i18n/routing";
import type { PublicBanner } from "@/lib/content/public-data";
import { buttonClassName } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export interface HeroCarouselLabels {
  carouselLabel: string;
  slidesLabel: string;
  previousSlide: string;
  nextSlide: string;
  goToSlide: string;
  slidePosition: string;
  badgeText: string;
  businessName: string;
  tagline: string;
  emptySubtitle: string;
  primaryActionLabel: string;
  primaryActionHref: string;
  secondaryActionLabel: string;
  secondaryActionHref: string;
}

export function HeroCarousel({
  banners,
  locale,
  labels,
}: {
  banners: PublicBanner[];
  locale: AppLocale;
  labels: HeroCarouselLabels;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [statusText, setStatusText] = useState("");
  const lastSettledRef = useRef(0);

  const pickAlt = (banner: PublicBanner, index: number) => {
    const localized = banner.alt[locale]?.trim() || banner.alt.en?.trim();
    return localized || `${labels.businessName} banner ${index + 1}`;
  };

  const scrollToSlide = useCallback(
    (index: number) => {
      const track = trackRef.current;
      if (!track || banners.length === 0) return;
      const bounded = ((index % banners.length) + banners.length) % banners.length;
      const slide = track.children[bounded] as HTMLElement | undefined;
      if (!slide) return;

      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      track.scrollTo({
        left: slide.offsetLeft,
        behavior: prefersReduced ? "auto" : "smooth",
      });
      setActiveIndex(bounded);
    },
    [banners.length],
  );

  useEffect(() => {
    const track = trackRef.current;
    if (!track || banners.length <= 1) return;

    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    const syncNearest = () => {
      const width = track.clientWidth || 1;
      const nearest = Math.round(track.scrollLeft / width);
      const bounded = Math.max(0, Math.min(banners.length - 1, nearest));
      setActiveIndex(bounded);
      return bounded;
    };

    const handleSettle = () => {
      const settled = syncNearest();
      if (settled !== lastSettledRef.current) {
        lastSettledRef.current = settled;
        setStatusText(
          labels.slidePosition
            .replace("{index}", String(settled + 1))
            .replace("{total}", String(banners.length)),
        );
      }
    };

    const supportsScrollEnd = "onscrollend" in globalThis;

    const handleScroll = () => {
      syncNearest();
      if (!supportsScrollEnd) {
        globalThis.clearTimeout(settleTimer);
        settleTimer = globalThis.setTimeout(handleSettle, 150);
      }
    };

    track.addEventListener("scroll", handleScroll, { passive: true });
    if (supportsScrollEnd) {
      track.addEventListener("scrollend", handleSettle);
    }

    return () => {
      track.removeEventListener("scroll", handleScroll);
      if (supportsScrollEnd) {
        track.removeEventListener("scrollend", handleSettle);
      }
      globalThis.clearTimeout(settleTimer);
    };
  }, [banners.length, labels.slidePosition]);

  if (banners.length === 0) {
    return (
      <section className="relative overflow-hidden border-b border-border bg-gradient-to-br from-[#0f2942] via-[#163a5f] to-[#081523] text-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 grid gap-8 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6 space-y-5 thripura-reveal">
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-200">
              <Printer className="size-3.5" aria-hidden="true" />
              <span>{labels.badgeText}</span>
            </span>
            <h1 className="text-3xl font-bold tracking-tight sm:text-5xl leading-tight">
              {labels.businessName}
            </h1>
            <p className="text-lg font-medium text-amber-300">{labels.tagline}</p>
            <p className="text-base text-slate-200 leading-relaxed">{labels.emptySubtitle}</p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href={labels.primaryActionHref}
                className={buttonClassName({ variant: "accent", size: "lg" })}
              >
                {labels.primaryActionLabel}
              </Link>
              <Link
                href={labels.secondaryActionHref}
                className={buttonClassName({
                  variant: "outline",
                  size: "lg",
                  className: "border-white/30 text-white hover:bg-white/10",
                })}
              >
                <span>{labels.secondaryActionLabel}</span>
                <ArrowRight className="size-4 opacity-80" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-black/25 shadow-2xl aspect-video">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/showcase-offset.jpg"
                alt={labels.businessName}
                fetchPriority="high"
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#081523]/40 via-transparent to-amber-500/10" />
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label={labels.carouselLabel}
      className="relative border-b border-border bg-[#081523] text-white"
    >
      <div className="relative mx-auto max-w-7xl">
        {banners.length > 1 ? (
          <div className="pointer-events-none absolute inset-x-2 top-16 z-20 flex items-center justify-between sm:inset-y-0 sm:top-auto">
            <button
              type="button"
              onClick={() => scrollToSlide(activeIndex - 1)}
              aria-label={labels.previousSlide}
              className="pointer-events-auto inline-flex size-8 sm:size-10 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm hover:bg-black/75 cursor-pointer touch-manipulation"
            >
              <ChevronLeft className="size-4 sm:size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollToSlide(activeIndex + 1)}
              aria-label={labels.nextSlide}
              className="pointer-events-auto inline-flex size-8 sm:size-10 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm hover:bg-black/75 cursor-pointer touch-manipulation"
            >
              <ChevronRight className="size-4 sm:size-5" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        <div
          ref={trackRef}
          tabIndex={0}
          role="group"
          aria-label={labels.slidesLabel}
          className="carousel-track flex overflow-x-auto snap-x snap-mandatory touch-manipulation"
          style={{ overscrollBehaviorX: "contain" }}
        >
          {banners.map((banner, index) => {
            const headline =
              banner.title?.[locale]?.trim() || banner.title?.en?.trim() || labels.businessName;
            const subcopy =
              banner.subtitle?.[locale]?.trim() || banner.subtitle?.en?.trim() || labels.tagline;
            const ctaText = banner.ctaLabel?.[locale]?.trim() || banner.ctaLabel?.en?.trim();
            const ctaHref = banner.ctaLink?.trim();

            return (
              <div
                key={banner.id}
                role="group"
                aria-roledescription="slide"
                aria-label={labels.slidePosition
                  .replace("{index}", String(index + 1))
                  .replace("{total}", String(banners.length))}
                className="relative min-w-full shrink-0 snap-center min-h-[21rem] sm:min-h-0 sm:aspect-[16/9] max-h-[28rem] overflow-hidden bg-[#0f2942]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={banner.imageUrl}
                  alt={pickAlt(banner, index)}
                  fetchPriority={index === 0 ? "high" : "low"}
                  loading={index === 0 ? undefined : "lazy"}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#081523]/92 via-[#081523]/45 to-transparent" />
                <div className="absolute bottom-5 left-4 right-4 sm:bottom-8 sm:left-8 sm:right-8 max-w-2xl space-y-2 sm:space-y-2.5 thripura-reveal">
                  <h2 className="text-xl font-bold tracking-tight sm:text-4xl">{headline}</h2>
                  <p className="text-sm sm:text-base text-amber-300 font-medium">{subcopy}</p>
                  {ctaText && ctaHref ? (
                    <div className="pt-1">
                      {ctaHref.startsWith("/") ? (
                        <Link
                          href={ctaHref}
                          className={buttonClassName({ variant: "accent", size: "sm" })}
                        >
                          <span>{ctaText}</span>
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      ) : (
                        <a
                          href={ctaHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={buttonClassName({ variant: "accent", size: "sm" })}
                        >
                          <span>{ctaText}</span>
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        <p className="inclusively-hidden" role="status" aria-live="polite">
          {statusText}
        </p>

        {banners.length > 1 ? (
          <nav
            aria-label={labels.carouselLabel}
            className="flex items-center justify-center gap-2 py-3 bg-[#081523]"
          >
            {banners.map((banner, idx) => {
              const isCurrent = idx === activeIndex;
              return (
                <button
                  key={banner.id}
                  type="button"
                  aria-label={labels.goToSlide.replace("{index}", String(idx + 1))}
                  aria-current={isCurrent ? "true" : undefined}
                  onClick={() => scrollToSlide(idx)}
                  className={cn(
                    "min-h-6 min-w-6 flex items-center justify-center rounded-full cursor-pointer touch-manipulation p-1.5",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "block rounded-full transition-all",
                      isCurrent
                        ? "h-2.5 w-6 bg-amber-400"
                        : "size-2.5 bg-white/40 hover:bg-white/70",
                    )}
                  />
                </button>
              );
            })}
          </nav>
        ) : null}
      </div>
    </section>
  );
}
