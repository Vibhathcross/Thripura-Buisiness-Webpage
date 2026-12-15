import { render, screen, fireEvent } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { ENGLISH_GREETINGS, MALAYALAM_GREETINGS, pickRandomGreeting } from "@/lib/greetings";
import {
  buildMailtoHref,
  buildTelHref,
  buildWhatsappUrl,
  sanitizeExternalUrl,
} from "@/lib/security/urls";
import { pickLocalized, type PublicPortalData } from "@/lib/content/public-data";
import { HeroCarousel } from "@/components/landing/hero-carousel";
import { HomeAdvertisingGallery, PromotionalMarquee } from "@/components/landing/home-advertising";
import {
  BusinessDetailsSection,
  EventsGrid,
  OffersGrid,
  PortalOverviewCards,
  ServicesGrid,
} from "@/components/landing/portal-sections";
import { EnquireCta } from "@/components/dashboard/enquire-cta";
import { BUSINESS_MAPS_DIRECTIONS_URL, BUSINESS_MAPS_EMBED_URL } from "@/lib/utils";

vi.mock("@/lib/auth/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(),
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const EMPTY_DATA: PublicPortalData = {
  settings: {
    businessName: { en: "Thripura Offsets", ml: "ത്രിപുര ഓഫ്‌സെറ്റ്സ്" },
    tagline: { en: "Precision Printing", ml: "മികച്ച പ്രിന്റിംഗ്" },
    about: { en: "", ml: "" },
    address: { en: "", ml: "" },
    hours: { en: "", ml: "" },
    marqueeTexts: { en: [], ml: [] },
    phone: "",
    email: "",
    socialLinks: { facebook: "", instagram: "", whatsapp: "", youtube: "" },
    mapLink: BUSINESS_MAPS_DIRECTIONS_URL,
    mapEmbedUrl: BUSINESS_MAPS_EMBED_URL,
  },
  banners: [],
  services: [],
  offers: [],
  events: [],
};

const SECTION_LABELS = {
  servicesTitle: "Our Services",
  servicesSubtitle: "Services sub",
  serviceEnquireCta: "Give Work / Write or Record Note",
  servicesEmptyTitle: "Services coming soon",
  servicesEmptyDesc: "No services yet",
  offersTitle: "Special Offers",
  offersSubtitle: "Offers sub",
  offersEmptyTitle: "No active offers right now",
  offersEmptyDesc: "No offers yet",
  offerValidFrom: "Valid from {date}",
  offerValidUntil: "Valid until {date}",
  offerValidRange: "{start} - {end}",
  eventsTitle: "Events & Updates",
  eventsSubtitle: "Events sub",
  eventsEmptyTitle: "No upcoming events",
  eventsEmptyDesc: "No events yet",
  businessDetailsTitle: "About & Business Details",
  aboutHeading: "About Us",
  addressHeading: "Address",
  hoursHeading: "Hours",
  phoneHeading: "Phone",
  emailHeading: "Email",
  socialHeading: "Social",
  notConfigured: "Details pending",
  getDirections: "Get Directions",
  whatsappCta: "Chat on WhatsApp",
  whatsappPrefill: "Hi",
};

describe("Phase 3: Greetings, URL Sanitization, Localization & Separated Pages", () => {
  beforeAll(() => {
    if (!HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = function showModal() {
        this.setAttribute("open", "");
      };
    }
    if (!HTMLDialogElement.prototype.close) {
      HTMLDialogElement.prototype.close = function close() {
        this.removeAttribute("open");
      };
    }
  });

  it("provides at least 15 unique natural greetings per language and formats with user name", () => {
    expect(ENGLISH_GREETINGS.length).toBeGreaterThanOrEqual(15);
    expect(MALAYALAM_GREETINGS.length).toBeGreaterThanOrEqual(15);
    expect(new Set(ENGLISH_GREETINGS).size).toBe(ENGLISH_GREETINGS.length);
    expect(new Set(MALAYALAM_GREETINGS).size).toBe(MALAYALAM_GREETINGS.length);

    expect(pickRandomGreeting("en", "Vibhath T K", () => 0)).toBe(
      `${ENGLISH_GREETINGS[0]}, Vibhath T K!`,
    );
    expect(pickRandomGreeting("ml", "രാഹുൽ", () => 0)).toBe(`${MALAYALAM_GREETINGS[0]}, രാഹുൽ!`);
  });

  it("blocks dangerous URL schemes and builds safe WhatsApp/tel/mailto hrefs", () => {
    expect(sanitizeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeExternalUrl("data:text/html,<script>")).toBeNull();
    expect(sanitizeExternalUrl("http://insecure.example.com")).toBeNull();
    expect(sanitizeExternalUrl("https://maps.app.goo.gl/uMpNqUezoNW6jrnH6?g_st=ac")).toBe(
      "https://maps.app.goo.gl/uMpNqUezoNW6jrnH6?g_st=ac",
    );

    expect(buildWhatsappUrl("9876543210", "Hello")).toBe("https://wa.me/919876543210?text=Hello");
    expect(buildWhatsappUrl("javascript:alert(1)")).toBeNull();
    expect(buildTelHref("+91 98765 43210")).toBe("tel:+919876543210");
    expect(buildMailtoHref("press@example.com")).toBe("mailto:press@example.com");
    expect(buildMailtoHref("invalid-email")).toBeNull();
  });

  it("falls back cleanly from Malayalam to English in pickLocalized", () => {
    expect(pickLocalized({ en: "Offset Printing", ml: "" }, "ml")).toBe("Offset Printing");
    expect(pickLocalized({ en: "Offset Printing", ml: "ഓഫ്‌സെറ്റ് പ്രിന്റിംഗ്" }, "ml")).toBe(
      "ഓഫ്‌സെറ്റ് പ്രിന്റിംഗ്",
    );
  });

  it("keeps Home overview free of Google Map/Business Details while separate pages render their content", () => {
    const { container } = render(
      <>
        <HeroCarousel
          banners={[]}
          locale="en"
          labels={{
            carouselLabel: "Featured highlights",
            slidesLabel: "Highlight banners",
            previousSlide: "Previous",
            nextSlide: "Next",
            goToSlide: "Go to slide {index}",
            slidePosition: "{index} of {total}",
            badgeText: "Thripura Offsets",
            businessName: "Thripura Offsets",
            tagline: "Precision Printing",
            emptySubtitle: "Your trusted print partner.",
            primaryActionLabel: "Register to Chat",
            primaryActionHref: "/register",
            secondaryActionLabel: "Explore Services",
            secondaryActionHref: "/services",
          }}
        />
        <PortalOverviewCards
          items={[
            {
              href: "/services",
              title: "Our Services",
              subtitle: "Offset & Digital",
              ctaLabel: "Learn more",
              icon: "services",
            },
            {
              href: "/offers",
              title: "Special Offers",
              subtitle: "Deals",
              ctaLabel: "Learn more",
              icon: "offers",
            },
            {
              href: "/events",
              title: "Events & Updates",
              subtitle: "Showcase",
              ctaLabel: "Learn more",
              icon: "events",
            },
            {
              href: "/contact",
              title: "Contact",
              subtitle: "Reach us",
              ctaLabel: "Learn more",
              icon: "contact",
            },
          ]}
        />
      </>,
    );

    expect(screen.getByRole("heading", { name: "Thripura Offsets" })).toBeInTheDocument();
    expect(container.querySelector("iframe")).toBeNull();

    render(
      <>
        <ServicesGrid services={EMPTY_DATA.services} locale="en" labels={SECTION_LABELS} />
        <OffersGrid offers={EMPTY_DATA.offers} locale="en" labels={SECTION_LABELS} />
        <EventsGrid events={EMPTY_DATA.events} locale="en" labels={SECTION_LABELS} />
        <BusinessDetailsSection data={EMPTY_DATA} locale="en" labels={SECTION_LABELS} />
      </>,
    );

    expect(screen.getByText("Services coming soon")).toBeInTheDocument();
    expect(screen.getByText("No active offers right now")).toBeInTheDocument();
    expect(screen.getByText("No upcoming events")).toBeInTheDocument();
    expect(screen.getByTitle(/Google Map/i)).toBeInTheDocument();
  });

  it("renders banner carousel with high/low fetchpriority and dispatches chat event from EnquireCta", () => {
    const spy = vi.fn();
    window.addEventListener("thripura:open-chat", spy);

    render(
      <>
        <HeroCarousel
          banners={[
            {
              id: "b1",
              imageUrl: "https://res.cloudinary.com/demo/image/upload/v1/one.jpg",
              title: { en: "Festival Print Sale", ml: "ഉത്സവ ഓഫർ" },
              subtitle: { en: "Fast offset runs", ml: "വേഗത്തിലുള്ള പ്രിന്റിംഗ്" },
              ctaLabel: { en: "View Offers", ml: "ഓഫറുകൾ കാണുക" },
              ctaLink: "/offers",
              alt: { en: "Banner One", ml: "ബാനർ ഒന്ന്" },
              order: 1,
            },
            {
              id: "b2",
              imageUrl: "https://res.cloudinary.com/demo/image/upload/v1/two.jpg",
              title: { en: "", ml: "" },
              subtitle: { en: "", ml: "" },
              ctaLabel: { en: "", ml: "" },
              ctaLink: "",
              alt: { en: "Banner Two", ml: "ബാനർ രണ്ട്" },
              order: 2,
            },
          ]}
          locale="en"
          labels={{
            carouselLabel: "Featured highlights",
            slidesLabel: "Highlight banners",
            previousSlide: "Previous",
            nextSlide: "Next",
            goToSlide: "Go to slide {index}",
            slidePosition: "{index} of {total}",
            badgeText: "Thripura Offsets",
            businessName: "Thripura Offsets",
            tagline: "Precision Printing",
            emptySubtitle: "Your trusted print partner.",
            primaryActionLabel: "Register to Chat",
            primaryActionHref: "/register",
            secondaryActionLabel: "Explore Services",
            secondaryActionHref: "/services",
          }}
        />
        <EnquireCta ctaLabel="Enquire / Give us your work" />
      </>,
    );

    const imgOne = screen.getByAltText("Banner One");
    const imgTwo = screen.getByAltText("Banner Two");
    expect(imgOne).toHaveAttribute("fetchpriority", "high");
    expect(imgTwo).toHaveAttribute("fetchpriority", "low");
    expect(imgTwo).toHaveAttribute("loading", "lazy");

    fireEvent.click(screen.getByTestId("dashboard-enquire-btn"));
    expect(spy).toHaveBeenCalledTimes(1);
    window.removeEventListener("thripura:open-chat", spy);
  });

  it("renders promotional marquee with pause/play control and studio advertising showcase", () => {
    render(
      <>
        <PromotionalMarquee
          phrases={["Offset Printing", "Wedding Cards"]}
          regionLabel="Promotional highlights"
          pauseLabel="Pause"
          playLabel="Play"
        />
        <HomeAdvertisingGallery
          title="Print Craft Highlights"
          subtitle="Studio printing"
          learnMoreLabel="Learn more"
          cards={[
            {
              id: "c1",
              imageUrl: "/images/showcase-offset.jpg",
              title: "Precision Offset",
              description: "CMYK calibrated print.",
              href: "/services",
              badge: "Services",
            },
          ]}
        />
      </>,
    );

    const toggleBtn = screen.getByRole("button", { name: "Pause" });
    fireEvent.click(toggleBtn);
    expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
    expect(screen.getByText("Precision Offset")).toBeInTheDocument();
  });

  it("sets registered marker cookie helper cleanly on registration/verification responses", async () => {
    const { NextResponse } = await import("next/server");
    const { attachRegisteredCookie, REGISTERED_COOKIE_NAME } = await import("@/lib/auth/guards");

    const res = attachRegisteredCookie(NextResponse.json({ ok: true }));
    const cookie = res.cookies.get(REGISTERED_COOKIE_NAME);
    expect(cookie?.value).toBe("1");
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe("lax");
  });
});
