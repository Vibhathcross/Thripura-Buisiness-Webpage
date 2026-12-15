import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ToastProvider } from "@/components/ui/toast";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { DesignSystemShowcase } from "@/components/foundation/design-system-showcase";
import en from "@/messages/en.json";
import ml from "@/messages/ml.json";

describe("Phase 1 Foundation UI & i18n Dictionaries", () => {
  it("has matching top-level and leaf keys across en.json and ml.json", () => {
    const enKeys = Object.keys(en);
    const mlKeys = Object.keys(ml);
    expect(enKeys).toEqual(mlKeys);

    for (const section of enKeys) {
      const enSection = en[section as keyof typeof en] as Record<string, string>;
      const mlSection = ml[section as keyof typeof ml] as Record<string, string>;
      expect(Object.keys(enSection)).toEqual(Object.keys(mlSection));
    }
  });

  it("validates sample form and triggers toast in DesignSystemShowcase", () => {
    render(
      <ToastProvider closeLabel="Close">
        <DesignSystemShowcase
          labels={{
            modalTitle: "Enquiry Preview",
            modalBody: "Modal dialog works cleanly.",
            modalTrigger: "Open Sample Modal",
            toastTrigger: "Show Sample Toast",
            toastSuccess: "Saved successfully!",
            sampleFormTitle: "Sample Form Controls",
            sampleNameLabel: "Your Name",
            sampleNamePlaceholder: "Enter name",
            sampleNotesLabel: "Notes",
            sampleNotesPlaceholder: "Optional notes",
            sampleSubmit: "Validate Form",
            sampleValidMessage: "Valid submission!",
            sampleRequiredError: "Please enter your name.",
            skeletonHeading: "Skeleton Loaders",
            cardsHeading: "Card Surface Hierarchy",
            emptyTitle: en.Common.emptyTitle,
            emptyDescription: en.Common.emptyDescription,
            close: en.Common.close,
            confirm: en.Common.confirm,
            getDirections: en.Footer.getDirections,
            locationLabel: en.Footer.location,
          }}
        />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Validate Form" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Please enter your name.");

    fireEvent.change(screen.getByLabelText("Your Name"), {
      target: { value: "രാഹുൽ" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Validate Form" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Show Sample Toast" }));
    const notifications = screen.getByRole("region", { name: "Notifications" });
    expect(notifications).toHaveTextContent("Saved successfully!");
  });

  it("toggles day and night modes via html.dark, meta[name=color-scheme], and localStorage", () => {
    document.documentElement.classList.remove("dark");
    localStorage.removeItem("thripura-color-scheme");
    const meta = document.createElement("meta");
    meta.setAttribute("name", "color-scheme");
    meta.setAttribute("content", "light");
    document.head.appendChild(meta);

    render(<ThemeToggle switchToDarkLabel="Switch to dark" switchToLightLabel="Switch to light" />);
    const btn = screen.getByRole("button", { name: "Switch to dark" });
    fireEvent.click(btn);

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(meta.getAttribute("content")).toBe("dark");
    expect(localStorage.getItem("thripura-color-scheme")).toBe("dark");

    fireEvent.click(screen.getByRole("button", { name: "Switch to light" }));
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(meta.getAttribute("content")).toBe("light");
    expect(localStorage.getItem("thripura-color-scheme")).toBeNull();
    meta.remove();
  });
});
