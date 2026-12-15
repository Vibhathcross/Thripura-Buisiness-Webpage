"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import type { AdminBannerDto } from "@/lib/admin/serializers";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/form-field";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { isSafeRelativeOrHttpsUrl } from "@/lib/validation/rules";
import type { AdminLabels, FormLangTab } from "./admin-types";
import { BilingualFormLangSwitch, MalayalamStatusBadge } from "./bilingual-field-tabs";
import { DeleteConfirmModal } from "./delete-confirm-modal";
import { ImageUploader } from "./image-uploader";

interface BannerFormState {
  imageUrl: string;
  cloudinaryPublicId: string;
  titleEn: string;
  titleMl: string;
  subtitleEn: string;
  subtitleMl: string;
  ctaEn: string;
  ctaMl: string;
  ctaLink: string;
  altEn: string;
  altMl: string;
  active: boolean;
}

const EMPTY_FORM: BannerFormState = {
  imageUrl: "",
  cloudinaryPublicId: "",
  titleEn: "",
  titleMl: "",
  subtitleEn: "",
  subtitleMl: "",
  ctaEn: "",
  ctaMl: "",
  ctaLink: "",
  altEn: "",
  altMl: "",
  active: true,
};

export function BannersManager({
  initialItems,
  cloudinaryConfigured,
  labels,
}: {
  initialItems: AdminBannerDto[];
  cloudinaryConfigured: boolean;
  labels: AdminLabels;
}) {
  const { showToast } = useToast();
  const [items, setItems] = useState<AdminBannerDto[]>(initialItems);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formLang, setFormLang] = useState<FormLangTab>("en");
  const [form, setForm] = useState<BannerFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminBannerDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormLang("en");
    setModalOpen(true);
  };

  const openEdit = (item: AdminBannerDto) => {
    setEditingId(item.id);
    setForm({
      imageUrl: item.imageUrl,
      cloudinaryPublicId: item.cloudinaryPublicId,
      titleEn: item.title.en,
      titleMl: item.title.ml,
      subtitleEn: item.subtitle.en,
      subtitleMl: item.subtitle.ml,
      ctaEn: item.ctaLabel.en,
      ctaMl: item.ctaLabel.ml,
      ctaLink: item.ctaLink,
      altEn: item.alt.en,
      altMl: item.alt.ml,
      active: item.active,
    });
    setFormLang("en");
    setModalOpen(true);
  };

  const persistOrder = async (reordered: AdminBannerDto[]) => {
    const previous = items;
    setItems(reordered);
    try {
      const res = await fetch("/api/admin/banners/reorder", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds: reordered.map((b) => b.id) }),
      });
      if (!res.ok) throw new Error("Reorder failed");
      showToast(labels.reorderedToast, "success");
    } catch {
      setItems(previous);
      showToast("Failed to reorder banners", "error");
    }
  };

  const moveItem = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [removed] = copy.splice(index, 1);
    if (!removed) return;
    copy.splice(target, 0, removed);
    await persistOrder(copy.map((item, idx) => ({ ...item, order: idx })));
  };

  const handleDropOn = async (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      return;
    }
    const fromIdx = items.findIndex((i) => i.id === draggedId);
    const toIdx = items.findIndex((i) => i.id === targetId);
    setDraggedId(null);
    if (fromIdx < 0 || toIdx < 0) return;

    const copy = [...items];
    const [moved] = copy.splice(fromIdx, 1);
    if (!moved) return;
    copy.splice(toIdx, 0, moved);
    await persistOrder(copy.map((item, idx) => ({ ...item, order: idx })));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.imageUrl || !form.cloudinaryPublicId) {
      showToast(labels.imageRequiredError, "error");
      return;
    }
    if (!isSafeRelativeOrHttpsUrl(form.ctaLink)) {
      showToast("Button link must start with / or https://", "error");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        imageUrl: form.imageUrl,
        cloudinaryPublicId: form.cloudinaryPublicId,
        title: { en: form.titleEn.trim(), ml: form.titleMl.trim() },
        subtitle: { en: form.subtitleEn.trim(), ml: form.subtitleMl.trim() },
        ctaLabel: { en: form.ctaEn.trim(), ml: form.ctaMl.trim() },
        ctaLink: form.ctaLink.trim(),
        alt: { en: form.altEn.trim(), ml: form.altMl.trim() },
        active: form.active,
      };

      const res = await fetch(
        editingId ? `/api/admin/banners/${editingId}` : "/api/admin/banners",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = (await res.json()) as { item?: AdminBannerDto; error?: string };
      if (!res.ok || !data.item) {
        throw new Error(data.error ?? "Save failed");
      }

      if (editingId) {
        setItems((prev) => prev.map((b) => (b.id === editingId ? data.item! : b)));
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
      const res = await fetch(`/api/admin/banners/${deleteTarget.id}`, { method: "DELETE" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Delete failed");
      }
      setItems((prev) => prev.filter((b) => b.id !== deleteTarget.id));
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-foreground-secondary">{labels.dragHint}</p>
        <Button type="button" variant="primary" size="md" onClick={openCreate}>
          <Plus className="size-4" aria-hidden="true" />
          <span>{labels.addNew}</span>
        </Button>
      </div>

      {items.length === 0 ? (
        <EmptyState title={labels.noItemsYet} description={labels.noItemsDesc} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {items.map((item, idx) => (
            <Card
              key={item.id}
              draggable
              onDragStart={() => setDraggedId(item.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => void handleDropOn(item.id)}
              className={cn(
                "overflow-hidden p-0 transition-opacity",
                draggedId === item.id && "opacity-50",
              )}
            >
              <div className="aspect-video w-full overflow-hidden bg-surface-muted relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.imageUrl}
                  alt={item.alt.en || item.alt.ml || `Banner ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
                <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-black/70 px-2 py-1 text-xs font-medium text-white">
                  <GripVertical className="size-3.5" aria-hidden="true" />
                  <span>#{idx + 1}</span>
                </span>
                <span
                  className={cn(
                    "absolute top-2 right-2 rounded-full px-2.5 py-0.5 text-xs font-medium",
                    item.active ? "bg-emerald-600 text-white" : "bg-slate-700 text-slate-200",
                  )}
                >
                  {item.active ? labels.activeBadge : labels.inactiveBadge}
                </span>
              </div>

              <div className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <p className="truncate text-sm font-medium text-foreground">
                      {item.alt.en || "—"}
                    </p>
                    <p className="truncate text-xs text-foreground-secondary">
                      {item.alt.ml || "—"}
                    </p>
                  </div>
                  <MalayalamStatusBadge
                    missing={!item.alt.ml.trim()}
                    missingLabel={labels.malayalamMissing}
                    readyLabel={labels.malayalamComplete}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={idx === 0}
                      aria-label={labels.moveUp}
                      onClick={() => void moveItem(idx, -1)}
                    >
                      <ArrowUp className="size-4" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={idx === items.length - 1}
                      aria-label={labels.moveDown}
                      onClick={() => void moveItem(idx, 1)}
                    >
                      <ArrowDown className="size-4" aria-hidden="true" />
                    </Button>
                  </div>

                  <div className="flex items-center gap-2">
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
                </div>
              </div>
            </Card>
          ))}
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
        <form onSubmit={handleSubmit} className="space-y-5">
          <ImageUploader
            folder="banners"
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
            malayalamMissing={
              !form.altMl.trim() || (Boolean(form.titleEn.trim()) && !form.titleMl.trim())
            }
            missingLabel={labels.malayalamMissing}
            readyLabel={labels.malayalamComplete}
          />

          <div hidden={formLang !== "en"} className="space-y-3">
            <Input
              id="banner-title-en"
              maxLength={180}
              label={`${labels.bannerTitleLabel} (EN)`}
              value={form.titleEn}
              onChange={(e) => setForm((p) => ({ ...p, titleEn: e.target.value }))}
            />
            <Input
              id="banner-subtitle-en"
              maxLength={400}
              label={`${labels.bannerSubtitleLabel} (EN)`}
              value={form.subtitleEn}
              onChange={(e) => setForm((p) => ({ ...p, subtitleEn: e.target.value }))}
            />
            <Input
              id="banner-cta-en"
              maxLength={80}
              label={`${labels.bannerCtaLabel} (EN)`}
              value={form.ctaEn}
              onChange={(e) => setForm((p) => ({ ...p, ctaEn: e.target.value }))}
            />
            <Input
              id="banner-alt-en"
              maxLength={300}
              label={`${labels.altTextLabel} (EN)`}
              value={form.altEn}
              onChange={(e) => setForm((p) => ({ ...p, altEn: e.target.value }))}
            />
          </div>

          <div hidden={formLang !== "ml"} className="space-y-3">
            <Input
              id="banner-title-ml"
              maxLength={180}
              label={`${labels.bannerTitleLabel} (ML)`}
              value={form.titleMl}
              onChange={(e) => setForm((p) => ({ ...p, titleMl: e.target.value }))}
            />
            <Input
              id="banner-subtitle-ml"
              maxLength={400}
              label={`${labels.bannerSubtitleLabel} (ML)`}
              value={form.subtitleMl}
              onChange={(e) => setForm((p) => ({ ...p, subtitleMl: e.target.value }))}
            />
            <Input
              id="banner-cta-ml"
              maxLength={80}
              label={`${labels.bannerCtaLabel} (ML)`}
              value={form.ctaMl}
              onChange={(e) => setForm((p) => ({ ...p, ctaMl: e.target.value }))}
            />
            <Input
              id="banner-alt-ml"
              maxLength={300}
              label={`${labels.altTextLabel} (ML)`}
              value={form.altMl}
              onChange={(e) => setForm((p) => ({ ...p, altMl: e.target.value }))}
            />
          </div>

          <Input
            id="banner-cta-link"
            type="text"
            maxLength={400}
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            label={labels.bannerCtaLinkLabel}
            value={form.ctaLink}
            onChange={(e) => setForm((p) => ({ ...p, ctaLink: e.target.value }))}
          />

          <div className="flex items-center gap-2.5">
            <input
              id="banner-active"
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm((p) => ({ ...p, active: e.target.checked }))}
              className="size-4 accent-primary"
            />
            <label htmlFor="banner-active" className="text-sm font-medium text-foreground">
              {labels.activeLabel}
            </label>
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
