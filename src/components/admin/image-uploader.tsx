"use client";

import { useId, useRef, useState } from "react";
import { ImagePlus, Loader2, RefreshCw } from "lucide-react";
import { compressAndStripImage } from "@/lib/media/client-image";
import { useToast } from "@/components/ui/toast";
import { buttonClassName } from "@/components/ui/button";
import type { AdminLabels } from "./admin-types";

export interface ImageUploaderProps {
  folder: "banners" | "services" | "offers" | "events";
  imageUrl: string;
  cloudinaryConfigured: boolean;
  onUploaded: (result: { imageUrl: string; cloudinaryPublicId: string }) => void;
  labels: Pick<
    AdminLabels,
    | "uploadImage"
    | "replaceImage"
    | "uploadingImage"
    | "imageHelp"
    | "uploadFormatError"
    | "uploadSizeError"
    | "uploadSuccess"
    | "uploadFailed"
  >;
}

export function ImageUploader({
  folder,
  imageUrl,
  cloudinaryConfigured,
  onUploaded,
  labels,
}: ImageUploaderProps) {
  const inputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");

  const activePreview = previewUrl || imageUrl;

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError("");
    setUploading(true);

    let localObjectUrl = "";
    try {
      const processed = await compressAndStripImage(file);
      localObjectUrl = URL.createObjectURL(processed);
      setPreviewUrl(localObjectUrl);

      const formData = new FormData();
      formData.append("file", processed);
      formData.append("folder", folder);

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });

      const body = (await res.json()) as {
        imageUrl?: string;
        cloudinaryPublicId?: string;
        error?: string;
      };

      if (!res.ok || !body.imageUrl || !body.cloudinaryPublicId) {
        throw new Error(body.error ?? labels.uploadFailed);
      }

      onUploaded({
        imageUrl: body.imageUrl,
        cloudinaryPublicId: body.cloudinaryPublicId,
      });
      setPreviewUrl("");
      showToast(labels.uploadSuccess, "success");
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      const msg =
        code === "UNSUPPORTED_FORMAT"
          ? labels.uploadFormatError
          : code === "FILE_TOO_LARGE"
            ? labels.uploadSizeError
            : code || labels.uploadFailed;
      setError(msg);
      setPreviewUrl("");
      showToast(msg, "error");
    } finally {
      if (localObjectUrl) {
        URL.revokeObjectURL(localObjectUrl);
      }
      if (fileRef.current) {
        fileRef.current.value = "";
      }
      setUploading(false);
    }
  };

  return (
    <div className="space-y-3">
      {activePreview ? (
        <div className="relative overflow-hidden rounded-lg border border-border bg-surface-muted aspect-video max-h-56 w-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={activePreview} alt="" className="h-full w-full object-cover" />
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <label
          htmlFor={inputId}
          className={buttonClassName({
            variant: activePreview ? "outline" : "primary",
            size: "md",
            className:
              !cloudinaryConfigured || uploading
                ? "opacity-60 pointer-events-none"
                : "cursor-pointer",
          })}
        >
          {uploading ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : activePreview ? (
            <RefreshCw className="size-4" aria-hidden="true" />
          ) : (
            <ImagePlus className="size-4" aria-hidden="true" />
          )}
          <span>
            {uploading
              ? labels.uploadingImage
              : activePreview
                ? labels.replaceImage
                : labels.uploadImage}
          </span>
        </label>
        <input
          ref={fileRef}
          id={inputId}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={!cloudinaryConfigured || uploading}
          onChange={handleFileChange}
          className="sr-only"
        />
      </div>

      <p className="text-xs text-foreground-muted">{labels.imageHelp}</p>
      {error ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
