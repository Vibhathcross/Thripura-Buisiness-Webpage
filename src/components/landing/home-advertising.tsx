"use client";

import { useState } from "react";
import { ArrowRight, Pause, Play, Sparkles } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export interface ShowcaseCardData {
  id: string;
  imageUrl: string;
  title: string;
  description: string;
  href: string;
  badge?: string;
}

export function PromotionalMarquee({
  phrases,
  regionLabel,
  pauseLabel,
  playLabel,
}: {
  phrases: string[];
  regionLabel: string;
  pauseLabel: string;
  playLabel: string;
}) {
  const [paused, setPaused] = useState(false);

  if (phrases.length === 0) return null;

  return (
    <section
      aria-label={regionLabel}
      className="border-b border-border bg-primary text-primary-foreground overflow-hidden"
    >
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 flex items-center gap-3 py-2.5">
        <div className="flex-1 overflow-hidden">
          <div className="thripura-marquee-track" data-paused={paused ? "true" : "false"}>
            {[0, 1].map((dupIdx) => (
              <div
                key={dupIdx}
                aria-hidden={dupIdx === 1 ? true : undefined}
                className="flex shrink-0 items-center gap-8 pr-8"
              >
                {phrases.map((text, idx) => (
                  <span
                    key={`${dupIdx}-${idx}`}
                    className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium whitespace-nowrap"
                  >
                    <Sparkles className="size-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                    <span>{text}</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? playLabel : pauseLabel}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-white/25 bg-white/10 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/20 cursor-pointer"
        >
          {paused ? (
            <>
              <Play className="size-3" aria-hidden="true" />
              <span className="hidden sm:inline">{playLabel}</span>
            </>
          ) : (
            <>
              <Pause className="size-3" aria-hidden="true" />
              <span className="hidden sm:inline">{pauseLabel}</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}

export function HomeAdvertisingGallery({
  title,
  subtitle,
  cards,
  learnMoreLabel,
}: {
  title: string;
  subtitle: string;
  cards: ShowcaseCardData[];
  learnMoreLabel: string;
}) {
  if (cards.length === 0) return null;

  return (
    <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-14 lg:px-8 space-y-6">
      <div className="space-y-1.5 thripura-reveal">
        <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{title}</h2>
        <p className="text-sm text-foreground-secondary sm:text-base max-w-2xl">{subtitle}</p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card, index) => (
          <Link key={card.id} href={card.href} className="group block focus:outline-none">
            <Card
              className="overflow-hidden h-full flex flex-col p-0 transition-transform duration-300 group-hover:-translate-y-1 group-focus-visible:ring-2 group-focus-visible:ring-accent"
              style={{ animationDelay: `${index * 90}ms` }}
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={card.imageUrl}
                  alt={card.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                {card.badge ? (
                  <span className="absolute top-3 left-3 rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground shadow-sm">
                    {card.badge}
                  </span>
                ) : null}
              </div>
              <CardHeader className="flex-1 justify-between space-y-2 p-5 sm:p-6">
                <div className="space-y-1.5">
                  <CardTitle className="group-hover:text-primary transition-colors">
                    {card.title}
                  </CardTitle>
                  <CardDescription className="line-clamp-2">{card.description}</CardDescription>
                </div>
                <span className="inline-flex items-center gap-1.5 pt-2 text-xs font-semibold text-primary">
                  <span>{learnMoreLabel}</span>
                  <ArrowRight
                    className="size-3.5 transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </span>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </section>
  );
}
