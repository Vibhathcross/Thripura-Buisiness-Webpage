"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Loader2,
  MessageSquare,
  Mic,
  Paperclip,
  RotateCcw,
  Send,
  Square,
  Trash2,
} from "lucide-react";
import type { AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import type { ChatAttachmentDto } from "@/lib/chat/serializers";
import { CLIENT_MAX_IMAGE_BYTES, compressAndStripImage } from "@/lib/media/client-image";
import {
  hasUnsafeControlChars,
  isValidCalendarYearDate,
  validatePhoneNumber,
} from "@/lib/validation/rules";
import { Button, buttonClassName } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/form-field";
import { useToast } from "@/components/ui/toast";

export interface ServiceWorkOrderLabels {
  formTitle: string;
  formSubtitle: string;
  customTitleLabel?: string;
  customTitlePlaceholder?: string;
  noteLabel: string;
  notePlaceholder: string;
  mobileLabel: string;
  mobilePlaceholder: string;
  mobileRequiredError: string;
  copiesLabel: string;
  copiesPlaceholder: string;
  dueDateLabel: string;
  paperSpecsLabel: string;
  paperSpecsPlaceholder: string;
  voiceSectionLabel: string;
  voiceSectionHelp: string;
  startRecording: string;
  stopRecording: string;
  recordingLive: string;
  reRecord: string;
  removeRecording: string;
  micUnsupported: string;
  micDenied: string;
  attachLabel: string;
  submitButton: string;
  submittingButton: string;
  needInputError: string;
  sentTitle: string;
  sentDesc: string;
  viewDashboardButton: string;
  openChatButton: string;
  sendAnotherButton: string;
  authNotice: string;
  signInToOrder: string;
  registerToOrder: string;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function pickRecorderMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/ogg",
    "audio/mp4",
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return undefined;
}

function extensionForAudioMime(mimeType: string): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes("ogg")) return "ogg";
  if (lower.includes("mp4")) return "m4a";
  if (lower.includes("wav")) return "wav";
  if (lower.includes("mpeg") || lower.includes("mp3")) return "mp3";
  return "webm";
}

export function ServiceWorkOrderForm({
  serviceId,
  isAuthenticated,
  hasRegistered,
  labels,
}: {
  serviceId?: string | null;
  serviceTitle: string;
  locale: AppLocale;
  isAuthenticated: boolean;
  hasRegistered: boolean;
  labels: ServiceWorkOrderLabels;
}) {
  const { showToast } = useToast();
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const [customServiceTitle, setCustomServiceTitle] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [workNote, setWorkNote] = useState("");
  const [copies, setCopies] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [paperOrFinish, setPaperOrFinish] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string>("");
  const [micError, setMicError] = useState<string>("");
  const [attachedFiles, setAttachedFiles] = useState<ChatAttachmentDto[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);

  const clearAudio = () => {
    setAudioBlob(null);
    setRecordingSeconds(0);
    setAudioPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return "";
    });
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      if (mediaStreamRef.current) {
        for (const track of mediaStreamRef.current.getTracks()) {
          track.stop();
        }
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (audioPreviewUrl) {
        URL.revokeObjectURL(audioPreviewUrl);
      }
    };
  }, [audioPreviewUrl]);

  const stopStreamTracks = () => {
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
  };

  const handleStartRecording = async () => {
    setMicError("");
    if (
      typeof window === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setMicError(labels.micUnsupported);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      chunksRef.current = [];
      clearAudio();

      const preferredMime = pickRecorderMimeType();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) {
          chunksRef.current.push(evt.data);
        }
      };

      recorder.onstop = () => {
        if (timerRef.current) clearInterval(timerRef.current);
        stopStreamTracks();
        const rawMime = (recorder.mimeType || preferredMime || "audio/webm").split(";")[0]!.trim();
        const recorded = new Blob(chunksRef.current, { type: rawMime || "audio/webm" });
        if (recorded.size > 0) {
          setAudioBlob(recorded);
          setAudioPreviewUrl(URL.createObjectURL(recorded));
        }
        setRecording(false);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
      setRecordingSeconds(0);
      timerRef.current = setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      stopStreamTracks();
      setRecording(false);
      setMicError(labels.micDenied);
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  };

  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;

    const allowed = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
    if (!allowed.has(picked.type)) {
      showToast("Only JPG, PNG, WebP, or PDF files are supported.", "error");
      return;
    }

    setUploadingFile(true);
    try {
      let uploadBlob: Blob = picked;
      if (picked.type !== "application/pdf") {
        uploadBlob = await compressAndStripImage(picked);
      }
      if (uploadBlob.size > CLIENT_MAX_IMAGE_BYTES) {
        throw new Error("Attachment exceeds 5 MB limit.");
      }

      const fd = new FormData();
      fd.append("file", uploadBlob, picked.name);
      const res = await fetch("/api/chat/upload", { method: "POST", body: fd });
      const data = (await res.json()) as { attachment?: ChatAttachmentDto; error?: string };
      if (!res.ok || !data.attachment) {
        throw new Error(data.error ?? "Upload failed");
      }
      setAttachedFiles((prev) => [...prev.slice(0, 1), data.attachment!]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Upload failed", "error");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
      setUploadingFile(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return;

    const phoneResult = validatePhoneNumber(mobileNumber);
    if (!phoneResult.ok) {
      showToast(labels.mobileRequiredError || phoneResult.error, "error");
      return;
    }

    const trimmedNote = workNote.trim();
    if (trimmedNote.length < 5 || trimmedNote.length > 3000) {
      showToast(labels.needInputError, "error");
      return;
    }
    if (hasUnsafeControlChars(trimmedNote, { allowNewlines: true })) {
      showToast("Work description contains unsupported control characters.", "error");
      return;
    }

    const trimmedCopies = copies.trim();
    let parsedCopies: number | null = null;
    if (trimmedCopies) {
      if (!/^\d+$/.test(trimmedCopies)) {
        showToast("Number of copies must be a whole number (1–1,000,000).", "error");
        return;
      }
      const val = Number.parseInt(trimmedCopies, 10);
      if (!Number.isInteger(val) || val < 1 || val > 1_000_000) {
        showToast("Number of copies must be between 1 and 1,000,000.", "error");
        return;
      }
      parsedCopies = val;
    }

    const trimmedDueDate = dueDate.trim();
    if (
      trimmedDueDate &&
      !isValidCalendarYearDate(trimmedDueDate, { minYear: 2024, maxYear: 2100 })
    ) {
      showToast("Please select a valid due date (year 2024–2100).", "error");
      return;
    }

    const trimmedSpecs = paperOrFinish.trim();
    if (
      trimmedSpecs.length > 200 ||
      hasUnsafeControlChars(trimmedSpecs, { allowNewlines: false })
    ) {
      showToast("Paper/finish specs must be under 200 single-line characters.", "error");
      return;
    }

    const trimmedCustomTitle = customServiceTitle.trim();
    if (
      trimmedCustomTitle.length > 180 ||
      hasUnsafeControlChars(trimmedCustomTitle, { allowNewlines: false })
    ) {
      showToast("Custom job title must be under 180 single-line characters.", "error");
      return;
    }

    const cleanPhone = phoneResult.normalized;

    setSubmitting(true);
    try {
      const attachmentsToSend: ChatAttachmentDto[] = [...attachedFiles];

      if (audioBlob) {
        if (audioBlob.size > CLIENT_MAX_IMAGE_BYTES) {
          throw new Error("Recorded voice note exceeds 5 MB limit.");
        }
        const ext = extensionForAudioMime(audioBlob.type);
        const audioFd = new FormData();
        audioFd.append("file", audioBlob, `voice-note-${Date.now()}.${ext}`);
        const uploadRes = await fetch("/api/chat/upload", {
          method: "POST",
          body: audioFd,
        });
        const uploadData = (await uploadRes.json()) as {
          attachment?: ChatAttachmentDto;
          error?: string;
        };
        if (!uploadRes.ok || !uploadData.attachment) {
          throw new Error(uploadData.error ?? "Failed to upload voice recording");
        }
        attachmentsToSend.unshift(uploadData.attachment);
      }

      const res = await fetch("/api/work-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(serviceId
            ? { serviceId }
            : { serviceId: null, customServiceTitle: trimmedCustomTitle }),
          mobileNumber: cleanPhone,
          workNote: trimmedNote,
          copies: parsedCopies,
          dueDate: dueDate.trim() || null,
          paperOrFinish: paperOrFinish.trim(),
          attachments: attachmentsToSend.slice(0, 3),
        }),
      });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(body.error ?? "Failed to book service");
      }

      setSentSuccess(true);
      setCustomServiceTitle("");
      setWorkNote("");
      setCopies("");
      setDueDate("");
      setPaperOrFinish("");
      clearAudio();
      setAttachedFiles([]);
      showToast(labels.sentTitle, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to submit booking", "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (sentSuccess) {
    return (
      <Card className="p-6 sm:p-8 space-y-5 border-success/40 bg-emerald-500/5">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="size-6 shrink-0 text-success mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-foreground">{labels.sentTitle}</h2>
            <p className="text-sm text-foreground-secondary leading-relaxed">{labels.sentDesc}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link href="/dashboard" className={buttonClassName({ variant: "accent", size: "md" })}>
            <ClipboardList className="size-4" aria-hidden="true" />
            <span>{labels.viewDashboardButton}</span>
          </Link>
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={() => window.dispatchEvent(new CustomEvent("thripura:open-chat"))}
          >
            <MessageSquare className="size-4" aria-hidden="true" />
            <span>{labels.openChatButton}</span>
          </Button>
          <Button type="button" variant="ghost" size="md" onClick={() => setSentSuccess(false)}>
            <span>{labels.sendAnotherButton}</span>
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-5 sm:p-7 space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-foreground">{labels.formTitle}</h2>
        <p className="text-sm text-foreground-secondary leading-relaxed">{labels.formSubtitle}</p>
      </div>

      {!isAuthenticated ? (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3">
          <p className="text-sm text-foreground">{labels.authNotice}</p>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href={`/login?callbackUrl=${encodeURIComponent(serviceId ? `/services/${serviceId}` : "/services#request-work")}`}
              className={buttonClassName({ variant: "accent", size: "md" })}
            >
              {labels.signInToOrder}
            </Link>
            {!hasRegistered ? (
              <Link
                href="/register"
                className={buttonClassName({ variant: "outline", size: "md" })}
              >
                {labels.registerToOrder}
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-5">
        {!serviceId && labels.customTitleLabel ? (
          <Input
            type="text"
            label={labels.customTitleLabel}
            value={customServiceTitle}
            onChange={(e) => setCustomServiceTitle(e.target.value)}
            placeholder={labels.customTitlePlaceholder}
            maxLength={180}
            disabled={!isAuthenticated || submitting}
          />
        ) : null}

        <Input
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          label={labels.mobileLabel}
          value={mobileNumber}
          onChange={(e) => setMobileNumber(e.target.value)}
          placeholder={labels.mobilePlaceholder}
          minLength={7}
          maxLength={25}
          pattern="[+\d\s()-]{7,25}"
          required
          disabled={!isAuthenticated || submitting}
        />

        <div className="space-y-1">
          <Textarea
            label={labels.noteLabel}
            value={workNote}
            onChange={(e) => setWorkNote(e.target.value)}
            placeholder={labels.notePlaceholder}
            rows={5}
            minLength={5}
            maxLength={3000}
            required
            disabled={!isAuthenticated || submitting}
          />
          <p className="text-right text-[11px] text-foreground-muted">{workNote.length} / 3000</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={1000000}
            step={1}
            label={labels.copiesLabel}
            value={copies}
            onChange={(e) => setCopies(e.target.value)}
            placeholder={labels.copiesPlaceholder}
            disabled={!isAuthenticated || submitting}
          />
          <Input
            type="date"
            min="2024-01-01"
            max="2099-12-31"
            label={labels.dueDateLabel}
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            disabled={!isAuthenticated || submitting}
          />
        </div>

        <Input
          type="text"
          label={labels.paperSpecsLabel}
          value={paperOrFinish}
          onChange={(e) => setPaperOrFinish(e.target.value)}
          placeholder={labels.paperSpecsPlaceholder}
          maxLength={200}
          disabled={!isAuthenticated || submitting}
        />

        <div className="rounded-xl border border-border bg-surface-subtle p-4 space-y-3">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-foreground">{labels.voiceSectionLabel}</p>
            <p className="text-xs text-foreground-secondary">{labels.voiceSectionHelp}</p>
          </div>

          {micError ? (
            <p role="alert" className="text-xs font-medium text-danger">
              {micError}
            </p>
          ) : null}

          {!audioBlob ? (
            <div className="flex flex-wrap items-center gap-3">
              {!recording ? (
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  disabled={!isAuthenticated || submitting}
                  onClick={() => void handleStartRecording()}
                >
                  <Mic className="size-4 text-danger" aria-hidden="true" />
                  <span>{labels.startRecording}</span>
                </Button>
              ) : (
                <Button type="button" variant="danger" size="md" onClick={handleStopRecording}>
                  <Square className="size-4 fill-current" aria-hidden="true" />
                  <span>{labels.stopRecording}</span>
                </Button>
              )}

              {recording ? (
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-danger">
                  <span className="size-2.5 rounded-full bg-danger animate-pulse" />
                  <span>
                    {labels.recordingLive.replace("{duration}", formatDuration(recordingSeconds))}
                  </span>
                </span>
              ) : null}
            </div>
          ) : (
            <div className="space-y-3">
              <audio controls src={audioPreviewUrl} className="w-full h-10" />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={submitting}
                  onClick={() => void handleStartRecording()}
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  <span>{labels.reRecord}</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={submitting}
                  onClick={clearAudio}
                  className="text-danger"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  <span>{labels.removeRecording}</span>
                </Button>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor={fileInputId}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground hover:bg-surface-muted cursor-pointer"
          >
            {uploadingFile ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Paperclip className="size-4 text-primary" aria-hidden="true" />
            )}
            <span>{labels.attachLabel}</span>
          </label>
          <input
            ref={fileInputRef}
            id={fileInputId}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            disabled={!isAuthenticated || uploadingFile || submitting}
            onChange={handleAttachFile}
            className="sr-only"
          />

          {attachedFiles.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-1">
              {attachedFiles.map((att, idx) => (
                <span
                  key={`${att.cloudinaryPublicId}-${idx}`}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-muted px-3 py-1 text-xs text-foreground"
                >
                  <span className="truncate max-w-44">{att.originalName}</span>
                  <button
                    type="button"
                    aria-label="Remove attachment"
                    onClick={() =>
                      setAttachedFiles((prev) => prev.filter((_, itemIdx) => itemIdx !== idx))
                    }
                    className="text-foreground-muted hover:text-danger cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex justify-end pt-2 border-t border-border">
          <Button
            type="submit"
            variant="accent"
            size="lg"
            disabled={!isAuthenticated || submitting || recording || uploadingFile}
          >
            {submitting ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="size-4" aria-hidden="true" />
            )}
            <span>{submitting ? labels.submittingButton : labels.submitButton}</span>
          </Button>
        </div>
      </form>
    </Card>
  );
}
