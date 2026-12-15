"use client";

import { useState } from "react";
import { Calendar, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import type { AdminEventDto, AdminOfferDto, AdminServiceDto } from "@/lib/admin/serializers";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Textarea } from "@/components/ui/form-field";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { isValidCalendarYearDate } from "@/lib/validation/rules";
import type { AdminLabels, FormLangTab } from "./admin-types";
import { BilingualFormLangSwitch, MalayalamStatusBadge } from "./bilingual-field-tabs";
import { DeleteConfirmModal } from "./delete-confirm-modal";
import { ImageUploader } from "./image-uploader";

export type CatalogKind = "services" | "offers" | "events";

type CatalogItem = AdminServiceDto | AdminOfferDto | AdminEventDto;

interface CatalogFormState {
  titleEn: string;
  titleMl: string;
  descEn: string;
  descMl: string;
  venueEn: string;
  venueMl: string;
  imageUrl: string;
  cloudinaryPublicId: string;
  startDate: string;
  endDate: string;
  eventDate: string;
  order: string;
  active: boolean;
}

const EMPTY_FORM: CatalogFormState = {
  titleEn: "",
  titleMl: "",
  descEn: "",
  descMl: "",
  venueEn: "",
  venueMl: "",
  imageUrl: "",
  cloudinaryPublicId: "",
  startDate: "",
  endDate: "",
  eventDate: "",
  order: "0",
  active: true,
};

function itemMissingMalayalam(item: CatalogItem, kind: CatalogKind): boolean {
  if (!item.title.ml.trim()) return true;
  if (item.description.en.trim() && !item.description.ml.trim()) return true;
  if (kind === "events") {
    const ev = item as AdminEventDto;
    if (ev.venue.en.trim() && !ev.venue.ml.trim()) return true;
  }
  return false;
}

export function CatalogManager({
  kind,
  initialItems,
  cloudinaryConfigured,
  labels,
}: {
  kind: CatalogKind;
  initialItems: CatalogItem[];
  cloudinaryConfigured: boolean;
  labels: AdminLabels;
}) {
  const { showToast } = useToast();
  const [items, setItems] = useState<CatalogItem[]>(initialItems);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formLang, setFormLang] = useState<FormLangTab>("en");
  const [form, setForm] = useState<CatalogFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CatalogItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const apiBase = `/api/admin/${kind}`;

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, order: String(items.length) });
    setFormLang("en");
    setModalOpen(true);
  };

  const openEdit = (item: CatalogItem) => {
    setEditingId(item.id);
    const offer = item as AdminOfferDto;
    const ev = item as AdminEventDto;
    setForm({
      titleEn: item.title.en,
      titleMl: item.title.ml,
      descEn: item.description.en,
      descMl: item.description.ml,
      venueEn: ev.venue?.en ?? "",
      venueMl: ev.venue?.ml ?? "",
      imageUrl: item.imageUrl,
      cloudinaryPublicId: item.cloudinaryPublicId,
      startDate: offer.startDate ?? "",
      endDate: offer.endDate ?? "",
      eventDate: ev.eventDate ?? "",
      order: String(item.order ?? 0),
      active: item.active,
    });
    setFormLang("en");
    setModalOpen(true);
  };

  const formMissingMalayalam =
    !form.titleMl.trim() ||
    (Boolean(form.descEn.trim()) && !form.descMl.trim()) ||
    (kind === "events" && Boolean(form.venueEn.trim()) && !form.venueMl.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.imageUrl || !form.cloudinaryPublicId) {
      showToast(labels.imageRequiredError, "error");
      return;
    }
    if (!form.titleEn.trim() || form.titleEn.trim().length > 180) {
      showToast("English title is required (1–180 characters).", "error");
      return;
    }
    const orderNum = form.order.trim() === "" ? 0 : Number.parseInt(form.order.trim(), 10);
    if (
      (form.order.trim() !== "" && !/^\d+$/.test(form.order.trim())) ||
      !Number.isInteger(orderNum) ||
      orderNum < 0 ||
      orderNum > 10000
    ) {
      showToast("Display order must be a whole number between 0 and 10,000.", "error");
      return;
    }
    if (kind === "offers") {
      if (
        !isValidCalendarYearDate(form.startDate, { minYear: 1900, maxYear: 2100 }) ||
        !isValidCalendarYearDate(form.endDate, { minYear: 1900, maxYear: 2100 })
      ) {
        showToast("Offer dates must be valid calendar dates (1900–2100).", "error");
        return;
      }
      if (form.startDate && form.endDate && Date.parse(form.endDate) < Date.parse(form.startDate)) {
        showToast("Offer end date must be on or after start date.", "error");
        return;
      }
    } else if (kind === "events") {
      if (!isValidCalendarYearDate(form.eventDate, { minYear: 1900, maxYear: 2100 })) {
        showToast("Event date must be a valid calendar date (1900–2100).", "error");
        return;
      }
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        title: { en: form.titleEn.trim(), ml: form.titleMl.trim() },
        description: { en: form.descEn.trim(), ml: form.descMl.trim() },
        imageUrl: form.imageUrl,
        cloudinaryPublicId: form.cloudinaryPublicId,
        order: orderNum,
        active: form.active,
      };

      if (kind === "offers") {
        payload.startDate = form.startDate || null;
        payload.endDate = form.endDate || null;
      } else if (kind === "events") {
        payload.venue = { en: form.venueEn.trim(), ml: form.venueMl.trim() };
        payload.eventDate = form.eventDate || null;
      }

      const res = await fetch(editingId ? `${apiBase}/${editingId}` : apiBase, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { item?: CatalogItem; error?: string };
      if (!res.ok || !data.item) {
        throw new Error(data.error ?? "Save failed");
      }

      if (editingId) {
        setItems((prev) => prev.map((it) => (it.id === editingId ? data.item! : it)));
      } else {
        setItems((prev) => [...prev, data.item!]);
      }

      setModalOpen(false);
      showToast(labels.savedToast, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Save failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`${apiBase}/${deleteTarget.id}`, { method: "DELETE" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Delete failed");
      }
      setItems((prev) => prev.filter((it) => it.id !== deleteTarget.id));
      setDeleteTarget(null);
      showToast(labels.deletedToast, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Delete failed", "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button type="button" variant="primary" size="md" onClick={openCreate}>
          <Plus className="size-4" aria-hidden="true" />
          <span>{labels.addNew}</span>
        </Button>
      </div>

      {items.length === 0 ? (
        <EmptyState title={labels.noItemsYet} description={labels.noItemsDesc} />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const offer = item as AdminOfferDto;
            const ev = item as AdminEventDto;
            return (
              <Card key={item.id} className="overflow-hidden flex flex-col p-0">
                <div className="aspect-[16/10] w-full bg-surface-muted overflow-hidden relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.imageUrl}
                    alt={item.title.en}
                    className="h-full w-full object-cover"
                  />
                  <span
                    className={cn(
                      "absolute top-2 right-2 rounded-full px-2.5 py-0.5 text-xs font-medium",
                      item.active ? "bg-emerald-600 text-white" : "bg-slate-700 text-slate-200",
                    )}
                  >
                    {item.active ? labels.activeBadge : labels.inactiveBadge}
                  </span>
                </div>

                <CardContent className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-foreground line-clamp-1">
                        {item.title.en}
                      </h3>
                      <MalayalamStatusBadge
                        missing={itemMissingMalayalam(item, kind)}
                        missingLabel={labels.malayalamMissing}
                        readyLabel={labels.malayalamComplete}
                      />
                    </div>
                    {item.title.ml ? (
                      <p className="text-xs text-foreground-secondary line-clamp-1">
                        {item.title.ml}
                      </p>
                    ) : null}
                    {item.description.en ? (
                      <p className="text-xs text-foreground-muted line-clamp-2">
                        {item.description.en}
                      </p>
                    ) : null}

                    {kind === "offers" && (offer.startDate || offer.endDate) ? (
                      <p className="inline-flex items-center gap-1.5 text-xs text-accent">
                        <Calendar className="size-3.5" aria-hidden="true" />
                        <span>
                          {offer.startDate ?? "—"} → {offer.endDate ?? "—"}
                        </span>
                      </p>
                    ) : null}

                    {kind === "events" && (ev.eventDate || ev.venue?.en) ? (
                      <div className="space-y-1 text-xs text-foreground-secondary">
                        {ev.eventDate ? (
                          <p className="inline-flex items-center gap-1.5">
                            <Calendar className="size-3.5 text-accent" aria-hidden="true" />
                            <span>{ev.eventDate}</span>
                          </p>
                        ) : null}
                        {ev.venue?.en ? (
                          <p className="inline-flex items-center gap-1.5">
                            <MapPin className="size-3.5 text-accent" aria-hidden="true" />
                            <span>{ev.venue.en}</span>
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEdit(item)}
                    >
                      <Pencil className="size-3.5" aria-hidden="true" />
                      <span>{labels.editItem}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => setDeleteTarget(item)}
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      <span>{labels.deleteItem}</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => {
          if (!saving) setModalOpen(false);
        }}
        title={editingId ? labels.editItem : labels.addNew}
        closeLabel={labels.close}
        className="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <ImageUploader
            folder={kind}
            imageUrl={form.imageUrl}
            cloudinaryConfigured={cloudinaryConfigured}
            onUploaded={({ imageUrl, cloudinaryPublicId }) =>
              setForm((prev) => ({ ...prev, imageUrl, cloudinaryPublicId }))
            }
            labels={labels}
          />

          <BilingualFormLangSwitch
            activeLang={formLang}
            onChange={setFormLang}
            enLabel={labels.langTabEn}
            mlLabel={labels.langTabMl}
            tabsLabel={labels.langTabsLabel}
            malayalamMissing={formMissingMalayalam}
            missingLabel={labels.malayalamMissing}
            readyLabel={labels.malayalamComplete}
          />

          <div hidden={formLang !== "en"} className="space-y-3">
            <Input
              id={`${kind}-title-en`}
              label={`${labels.titleLabel} (EN)`}
              maxLength={180}
              required
              value={form.titleEn}
              onChange={(e) => setForm((p) => ({ ...p, titleEn: e.target.value }))}
            />
            <Textarea
              id={`${kind}-desc-en`}
              label={`${labels.descriptionLabel} (EN)`}
              maxLength={2000}
              rows={3}
              value={form.descEn}
              onChange={(e) => setForm((p) => ({ ...p, descEn: e.target.value }))}
            />
            {kind === "events" ? (
              <Input
                id="events-venue-en"
                label={`${labels.venueLabel} (EN)`}
                maxLength={300}
                value={form.venueEn}
                onChange={(e) => setForm((p) => ({ ...p, venueEn: e.target.value }))}
              />
            ) : null}
          </div>

          <div hidden={formLang !== "ml"} className="space-y-3">
            <Input
              id={`${kind}-title-ml`}
              label={`${labels.titleLabel} (ML)`}
              maxLength={180}
              value={form.titleMl}
              onChange={(e) => setForm((p) => ({ ...p, titleMl: e.target.value }))}
            />
            <Textarea
              id={`${kind}-desc-ml`}
              label={`${labels.descriptionLabel} (ML)`}
              maxLength={2000}
              rows={3}
              value={form.descMl}
              onChange={(e) => setForm((p) => ({ ...p, descMl: e.target.value }))}
            />
            {kind === "events" ? (
              <Input
                id="events-venue-ml"
                label={`${labels.venueLabel} (ML)`}
                maxLength={300}
                value={form.venueMl}
                onChange={(e) => setForm((p) => ({ ...p, venueMl: e.target.value }))}
              />
            ) : null}
          </div>

          {kind === "offers" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                id="offer-start-date"
                type="date"
                min="1900-01-01"
                max="2099-12-31"
                label={labels.startDateLabel}
                value={form.startDate}
                onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
              />
              <Input
                id="offer-end-date"
                type="date"
                min="1900-01-01"
                max="2099-12-31"
                label={labels.endDateLabel}
                value={form.endDate}
                onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))}
              />
            </div>
          ) : null}

          {kind === "events" ? (
            <Input
              id="event-date"
              type="date"
              min="1900-01-01"
              max="2099-12-31"
              label={labels.eventDateLabel}
              value={form.eventDate}
              onChange={(e) => setForm((p) => ({ ...p, eventDate: e.target.value }))}
            />
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2 items-center">
            <Input
              id={`${kind}-order`}
              type="number"
              inputMode="numeric"
              min={0}
              max={10000}
              step={1}
              label={labels.orderLabel}
              value={form.order}
              onChange={(e) => setForm((p) => ({ ...p, order: e.target.value }))}
            />
            <div className="flex items-center gap-2.5 pt-5">
              <input
                id={`${kind}-active`}
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm((p) => ({ ...p, active: e.target.checked }))}
                className="size-4 accent-primary"
              />
              <label htmlFor={`${kind}-active`} className="text-sm font-medium text-foreground">
                {labels.activeLabel}
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setModalOpen(false)}
            >
              {labels.cancel}
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {saving ? labels.saving : editingId ? labels.saveChanges : labels.createItem}
            </Button>
          </div>
        </form>
      </Modal>

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        deleting={deleting}
        title={labels.deleteConfirmTitle}
        description={labels.deleteConfirmDesc}
        cancelLabel={labels.cancel}
        confirmLabel={labels.deleteItem}
        closeLabel={labels.close}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDeleteConfirm()}
      />
    </div>
  );
}
