import { ArrowRight, Printer } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonClassName } from "@/components/ui/button";

export interface FooterLabels {
  brandName: string;
  description: string;
  quickLinks: string;
  home: string;
  services: string;
  offers: string;
  events: string;
  contact: string;
  location: string;
  getDirections: string;
  copyright: string;
}

export function Footer({ labels }: { labels: FooterLabels }) {
  return (
    <footer className="border-t border-border bg-surface mt-auto">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Printer className="size-4" aria-hidden="true" />
              </span>
              <span className="text-base font-bold text-foreground">{labels.brandName}</span>
            </div>
            <p className="text-sm text-foreground-secondary max-w-xs">{labels.description}</p>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-foreground-muted">
              {labels.quickLinks}
            </h2>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/" className="text-foreground-secondary hover:text-primary">
                  {labels.home}
                </Link>
              </li>
              <li>
                <Link href="/services" className="text-foreground-secondary hover:text-primary">
                  {labels.services}
                </Link>
              </li>
              <li>
                <Link href="/offers" className="text-foreground-secondary hover:text-primary">
                  {labels.offers}
                </Link>
              </li>
              <li>
                <Link href="/events" className="text-foreground-secondary hover:text-primary">
                  {labels.events}
                </Link>
              </li>
              <li>
                <Link href="/contact" className="text-foreground-secondary hover:text-primary">
                  {labels.contact}
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-foreground-muted">
              {labels.contact}
            </h2>
            <Link href="/contact" className={buttonClassName({ variant: "outline", size: "sm" })}>
              <span>{labels.contact}</span>
              <ArrowRight className="size-3.5 opacity-75" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="mt-8 border-t border-border pt-6 text-xs text-foreground-muted">
          {labels.copyright}
        </div>
      </div>
    </footer>
  );
}
