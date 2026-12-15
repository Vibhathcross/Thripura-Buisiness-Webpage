"use client";

import { AlertTriangle, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";

export function DeleteConfirmModal({
  open,
  deleting,
  title,
  description,
  cancelLabel,
  confirmLabel,
  closeLabel,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  deleting: boolean;
  title: string;
  description: string;
  cancelLabel: string;
  confirmLabel: string;
  closeLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={() => {
        if (!deleting) onCancel();
      }}
      title={title}
      closeLabel={closeLabel}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" disabled={deleting} onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button type="button" variant="danger" size="sm" loading={deleting} onClick={onConfirm}>
            <Trash2 className="size-4" aria-hidden="true" />
            <span>{confirmLabel}</span>
          </Button>
        </div>
      }
    >
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-danger/10 text-danger">
          <AlertTriangle className="size-5" aria-hidden="true" />
        </span>
        <p className="text-sm text-foreground-secondary leading-relaxed">{description}</p>
      </div>
    </Modal>
  );
}
