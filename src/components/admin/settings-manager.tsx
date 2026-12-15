"use client";

import { useState } from "react";
import { Save } from "lucide-react";
import type { PublicSiteSettings } from "@/lib/content/public-data";
import { sanitizeExternalUrl } from "@/lib/security/urls";
import {
  isValidEmailAddress,
  validatePhoneNumber,
  validateWhatsappInput,
} from "@/lib/validation/rules";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/form-field";
import { useToast } from "@/components/ui/toast";
import type { AdminLabels, FormLangTab } from "./admin-types";
import { BilingualFormLangSwitch } from "./bilingual-field-tabs";

export function SettingsManager({
  initialSettings,
  labels,
}: {
  initialSettings: PublicSiteSettings;
  labels: AdminLabels;
}) {
  const { showToast } = useToast();
  const [formLang, setFormLang] = useState<FormLangTab>("en");
  const [settings, setSettings] = useState<PublicSiteSettings>(initialSettings);
  const [saving, setSaving] = useState(false);

  const missingMalayalam =
    !settings.businessName.ml.trim() ||
    !settings.tagline.ml.trim() ||
    !settings.about.ml.trim() ||
    !settings.address.ml.trim() ||
    !settings.hours.ml.trim();

  const updateBilingual = (
    field: "businessName" | "tagline" | "about" | "address" | "hours",
    lang: "en" | "ml",
    value: string,
  ) => {
    setSettings((prev) => ({
      ...prev,
      [field]: {
        ...prev[field],
        [lang]: value,
      },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (settings.phone.trim()) {
      const phoneCheck = validatePhoneNumber(settings.phone);
      if (!phoneCheck.ok) {
        showToast(phoneCheck.error, "error");
        return;
      }
    }
    if (settings.email.trim() && !isValidEmailAddress(settings.email)) {
      showToast("Please enter a valid business email address.", "error");
      return;
    }
    if (
      settings.socialLinks.whatsapp.trim() &&
      !validateWhatsappInput(settings.socialLinks.whatsapp)
    ) {
      showToast("WhatsApp must be a 7–15 digit phone number or https://wa.me/... link.", "error");
      return;
    }
    const httpsFields: Array<[string, string]> = [
      ["Instagram URL", settings.socialLinks.instagram],
      ["Facebook URL", settings.socialLinks.facebook],
      ["YouTube URL", settings.socialLinks.youtube],
      ["Map Link", settings.mapLink],
      ["Map Embed URL", settings.mapEmbedUrl],
    ];
    for (const [label, rawUrl] of httpsFields) {
      if (rawUrl.trim() && sanitizeExternalUrl(rawUrl) === null) {
        showToast(`${label} must start with https://`, "error");
        return;
      }
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Save failed");
      }
      showToast(labels.savedToast, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Save failed", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardContent className="p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <BilingualFormLangSwitch
            activeLang={formLang}
            onChange={setFormLang}
            enLabel={labels.langTabEn}
            mlLabel={labels.langTabMl}
            tabsLabel={labels.langTabsLabel}
            malayalamMissing={missingMalayalam}
            missingLabel={labels.malayalamMissing}
            readyLabel={labels.malayalamComplete}
          />

          <div hidden={formLang !== "en"} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="settings-name-en"
                label={`${labels.businessNameLabel} (EN)`}
                value={settings.businessName.en}
                onChange={(e) => updateBilingual("businessName", "en", e.target.value)}
              />
              <Input
                id="settings-tagline-en"
                label={`${labels.taglineLabel} (EN)`}
                value={settings.tagline.en}
                onChange={(e) => updateBilingual("tagline", "en", e.target.value)}
              />
            </div>
            <Textarea
              id="settings-about-en"
              label={`${labels.aboutLabel} (EN)`}
              rows={3}
              value={settings.about.en}
              onChange={(e) => updateBilingual("about", "en", e.target.value)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Textarea
                id="settings-address-en"
                label={`${labels.addressLabel} (EN)`}
                rows={3}
                value={settings.address.en}
                onChange={(e) => updateBilingual("address", "en", e.target.value)}
              />
              <Textarea
                id="settings-hours-en"
                label={`${labels.hoursLabel} (EN)`}
                rows={3}
                value={settings.hours.en}
                onChange={(e) => updateBilingual("hours", "en", e.target.value)}
              />
            </div>
            <Textarea
              id="settings-marquee-en"
              label={`${labels.marqueeTextsLabel} (EN)`}
              helperText={labels.marqueeTextsHelp}
              rows={3}
              value={settings.marqueeTexts.en.join("\n")}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  marqueeTexts: {
                    ...prev.marqueeTexts,
                    en: e.target.value
                      .split(/\r?\n/)
                      .map((line) => line.trim())
                      .filter(Boolean),
                  },
                }))
              }
            />
          </div>

          <div hidden={formLang !== "ml"} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="settings-name-ml"
                label={`${labels.businessNameLabel} (ML)`}
                value={settings.businessName.ml}
                onChange={(e) => updateBilingual("businessName", "ml", e.target.value)}
              />
              <Input
                id="settings-tagline-ml"
                label={`${labels.taglineLabel} (ML)`}
                value={settings.tagline.ml}
                onChange={(e) => updateBilingual("tagline", "ml", e.target.value)}
              />
            </div>
            <Textarea
              id="settings-about-ml"
              label={`${labels.aboutLabel} (ML)`}
              rows={3}
              value={settings.about.ml}
              onChange={(e) => updateBilingual("about", "ml", e.target.value)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Textarea
                id="settings-address-ml"
                label={`${labels.addressLabel} (ML)`}
                rows={3}
                value={settings.address.ml}
                onChange={(e) => updateBilingual("address", "ml", e.target.value)}
              />
              <Textarea
                id="settings-hours-ml"
                label={`${labels.hoursLabel} (ML)`}
                rows={3}
                value={settings.hours.ml}
                onChange={(e) => updateBilingual("hours", "ml", e.target.value)}
              />
            </div>
            <Textarea
              id="settings-marquee-ml"
              label={`${labels.marqueeTextsLabel} (ML)`}
              helperText={labels.marqueeTextsHelp}
              rows={3}
              value={settings.marqueeTexts.ml.join("\n")}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  marqueeTexts: {
                    ...prev.marqueeTexts,
                    ml: e.target.value
                      .split(/\r?\n/)
                      .map((line) => line.trim())
                      .filter(Boolean),
                  },
                }))
              }
            />
          </div>

          <div className="border-t border-border pt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Input
              id="settings-phone"
              type="tel"
              inputMode="tel"
              maxLength={30}
              autoComplete="tel"
              label={labels.phoneLabel}
              value={settings.phone}
              onChange={(e) => setSettings((p) => ({ ...p, phone: e.target.value }))}
            />
            <Input
              id="settings-email"
              type="email"
              maxLength={254}
              autoComplete="email"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              label={labels.emailLabel}
              value={settings.email}
              onChange={(e) => setSettings((p) => ({ ...p, email: e.target.value }))}
            />
            <Input
              id="settings-whatsapp"
              maxLength={300}
              label={labels.whatsappLabel}
              value={settings.socialLinks.whatsapp}
              onChange={(e) =>
                setSettings((p) => ({
                  ...p,
                  socialLinks: { ...p.socialLinks, whatsapp: e.target.value },
                }))
              }
            />
            <Input
              id="settings-instagram"
              type="url"
              maxLength={600}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              label={labels.instagramLabel}
              value={settings.socialLinks.instagram}
              onChange={(e) =>
                setSettings((p) => ({
                  ...p,
                  socialLinks: { ...p.socialLinks, instagram: e.target.value },
                }))
              }
            />
            <Input
              id="settings-facebook"
              type="url"
              maxLength={600}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              label={labels.facebookLabel}
              value={settings.socialLinks.facebook}
              onChange={(e) =>
                setSettings((p) => ({
                  ...p,
                  socialLinks: { ...p.socialLinks, facebook: e.target.value },
                }))
              }
            />
            <Input
              id="settings-youtube"
              type="url"
              maxLength={600}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              label={labels.youtubeLabel}
              value={settings.socialLinks.youtube}
              onChange={(e) =>
                setSettings((p) => ({
                  ...p,
                  socialLinks: { ...p.socialLinks, youtube: e.target.value },
                }))
              }
            />
            <Input
              id="settings-map-link"
              type="url"
              maxLength={600}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              label={labels.mapLinkLabel}
              value={settings.mapLink}
              onChange={(e) => setSettings((p) => ({ ...p, mapLink: e.target.value }))}
            />
            <Input
              id="settings-map-embed"
              type="url"
              maxLength={600}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              label={labels.mapEmbedLabel}
              value={settings.mapEmbedUrl}
              onChange={(e) => setSettings((p) => ({ ...p, mapEmbedUrl: e.target.value }))}
            />
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="lg" loading={saving}>
              <Save className="size-4" aria-hidden="true" />
              <span>{saving ? labels.saving : labels.saveSettings}</span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
