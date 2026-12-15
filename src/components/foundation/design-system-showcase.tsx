"use client";

import { useState, type FormEvent } from "react";
import { Sparkles, Bell, Layers, MapPin, ExternalLink } from "lucide-react";
import { Button, buttonClassName } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { Input, Textarea } from "@/components/ui/form-field";
import { SkeletonCard } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { BUSINESS_MAPS_DIRECTIONS_URL, BUSINESS_MAPS_EMBED_URL } from "@/lib/utils";

export interface ShowcaseLabels {
  modalTitle: string;
  modalBody: string;
  modalTrigger: string;
  toastTrigger: string;
  toastSuccess: string;
  sampleFormTitle: string;
  sampleNameLabel: string;
  sampleNamePlaceholder: string;
  sampleNotesLabel: string;
  sampleNotesPlaceholder: string;
  sampleSubmit: string;
  sampleValidMessage: string;
  sampleRequiredError: string;
  skeletonHeading: string;
  cardsHeading: string;
  emptyTitle: string;
  emptyDescription: string;
  close: string;
  confirm: string;
  getDirections: string;
  locationLabel: string;
}

export function DesignSystemShowcase({ labels }: { labels: ShowcaseLabels }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const { showToast } = useToast();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setNameError(labels.sampleRequiredError);
      return;
    }
    setNameError(undefined);
    showToast(labels.sampleValidMessage, "success");
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-10">
      <div className="space-y-2">
        <h2 className="text-2xl font-bold tracking-tight text-foreground">{labels.cardsHeading}</h2>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="size-5 text-accent" aria-hidden="true" />
              <span>{labels.modalTitle}</span>
            </CardTitle>
            <CardDescription>{labels.modalBody}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button variant="primary" onClick={() => setModalOpen(true)}>
              {labels.modalTrigger}
            </Button>
            <Button variant="accent" onClick={() => showToast(labels.toastSuccess, "success")}>
              <Bell className="size-4" aria-hidden="true" />
              {labels.toastTrigger}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="size-5 text-primary" aria-hidden="true" />
              <span>{labels.sampleFormTitle}</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <Input
                label={labels.sampleNameLabel}
                placeholder={labels.sampleNamePlaceholder}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (nameError) setNameError(undefined);
                }}
                error={nameError}
              />
              <Textarea
                label={labels.sampleNotesLabel}
                placeholder={labels.sampleNotesPlaceholder}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
              />
              <Button type="submit" variant="primary">
                {labels.sampleSubmit}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3">
          <h3 className="text-base font-semibold text-foreground">{labels.skeletonHeading}</h3>
          <SkeletonCard />
        </div>

        <div className="space-y-3">
          <h3 className="text-base font-semibold text-foreground">{labels.emptyTitle}</h3>
          <EmptyState title={labels.emptyTitle} description={labels.emptyDescription} />
        </div>
      </div>

      <Card id="contact">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <MapPin className="size-5 text-accent" aria-hidden="true" />
              <span>{labels.locationLabel}</span>
            </CardTitle>
          </div>
          <a
            href={BUSINESS_MAPS_DIRECTIONS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClassName({ variant: "accent", size: "sm" })}
          >
            <span>{labels.getDirections}</span>
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        </CardHeader>
        <CardContent>
          <div className="overflow-hidden rounded-xl border border-border bg-surface-muted aspect-video">
            <iframe
              title="Thripura Offsets Google Map"
              src={BUSINESS_MAPS_EMBED_URL}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-full w-full border-0"
            />
          </div>
        </CardContent>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={labels.modalTitle}
        closeLabel={labels.close}
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setModalOpen(false)}>
              {labels.close}
            </Button>
            <Button
              variant="accent"
              size="sm"
              onClick={() => {
                setModalOpen(false);
                showToast(labels.toastSuccess, "info");
              }}
            >
              {labels.confirm}
            </Button>
          </>
        }
      >
        <p>{labels.modalBody}</p>
      </Modal>
    </section>
  );
}
