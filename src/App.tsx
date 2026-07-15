import {
  Archive,
  ArrowLeftRight,
  BadgeCheck,
  CheckCircle2,
  ChevronDown,
  Download,
  FileArchive,
  FileImage,
  FileText,
  Image as ImageIcon,
  Images,
  Layers,
  Loader2,
  Maximize2,
  PauseCircle,
  Play,
  RotateCcw,
  Save,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  WandSparkles,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ElementType, type KeyboardEvent, type ReactNode } from "react";
import { useDropzone } from "react-dropzone";
import { Toaster, toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { renderPdfPages } from "@/lib/pdf-renderer";
import {
  EXPORT_PROFILES,
  MAX_DIMENSION,
  MAX_FILES,
  MAX_PDF_PAGES,
  PDF_RENDER_QUALITIES,
  RENAME_TEMPLATES,
  RESIZE_PRESETS,
  TARGET_SIZE_PRESETS,
  applyExportProfile,
  applyResizePreset,
  calculateProcessingSummary,
  createDownloadBlob,
  deletePreset,
  formatBytes,
  getLastSettings,
  getRecentSummaries,
  isAbortError,
  listPresets,
  loadPreset,
  makeOutputName,
  processBatch,
  saveLastSettings,
  savePreset,
  saveProcessingSummary,
} from "@/lib/processing.js";

type QueueStatus = "queued" | "busy" | "done" | "error";
type ResizeMode = "fit" | "fill" | "stretch";
type OutputType = "zip" | "pdf" | "both";
type OutputFormat = "original" | "image/jpeg" | "image/png" | "image/webp";
type EnhancePreset = "auto" | "document" | "photo" | "denoise";
type TargetSizeUnit = "KB" | "MB";
type PdfPageMode = "all" | "first" | "custom";
type PdfRenderQuality = "low" | "balanced" | "high";

type QueueEntry = {
  id: string;
  file: File;
  previewUrl: string;
  outputUrl?: string;
  original: string;
  output: string;
  status: QueueStatus;
  message: string;
  bytes?: number;
  mime?: string;
  sourceKind: "image" | "pdf-page";
  sourceLabel?: string;
  sourceWidth?: number;
  sourceHeight?: number;
  outWidth?: number;
  outHeight?: number;
  outputBytes?: number;
  qualityUsed?: number;
  warnings?: string[];
};

type DownloadState = { url: string; name: string; label: string; size: number };

type ProcessingOptions = {
  width: number | null;
  height: number | null;
  mode: ResizeMode;
  format: OutputFormat;
  background: string;
  outputType: OutputType;
  enhanceEnabled: boolean;
  enhancePreset: EnhancePreset;
  quality: number;
  suffix: string;
  allowUpscale: boolean;
  targetSize: { enabled: boolean; value: number; unit: TargetSizeUnit };
  nameTemplate: string;
  customNameTemplate: string;
  namePrefix: string;
  startNumber: number;
};

type PdfOptions = { pageMode: PdfPageMode; pageRange: string; quality: PdfRenderQuality };
type SavedPreset = { id: string; name: string; settings: ProcessingOptions; createdAt: string };
type ProcessingSummary = ReturnType<typeof calculateProcessingSummary>;
type SummaryItem = { status: QueueStatus; originalBytes: number; outputBytes?: number; warnings?: string[] };

const presetLabels: Record<EnhancePreset, string> = {
  auto: "Auto Enhance",
  document: "Document Clean",
  photo: "Photo Sharpen",
  denoise: "Soft Denoise",
};

const resizeModeOptions: Array<{ value: ResizeMode; label: string; help: string }> = [
  { value: "fit", label: "Fit", help: "Keep full image visible" },
  { value: "fill", label: "Fill", help: "Crop to fill the size" },
  { value: "stretch", label: "Exact Size", help: "Force exact width and height" },
];

const initialOptions: ProcessingOptions = {
  width: 1200,
  height: 1200,
  mode: "fit",
  format: "original",
  background: "#ffffff",
  outputType: "zip",
  enhanceEnabled: false,
  enhancePreset: "auto",
  quality: 0.82,
  suffix: "resized",
  allowUpscale: false,
  targetSize: { enabled: false, value: 500, unit: "KB" },
  nameTemplate: "{original}-{suffix}",
  customNameTemplate: "{original}-{width}x{height}",
  namePrefix: "profile-",
  startNumber: 1,
};

const initialPdfOptions: PdfOptions = {
  pageMode: "all",
  pageRange: "1-5",
  quality: "balanced",
};

const outputTypeLabels: Record<OutputType, string> = {
  zip: "ZIP",
  pdf: "PDF",
  both: "ZIP + PDF",
};

const workflowSteps = ["Upload", "Choose Preset", "Adjust Settings", "Preview", "Export", "Summary"];
const workflowTargets = ["upload", "presets", "settings", "preview", "export", "summary"];
const popularPresetIds = ["instagram-square", "website-hero", "profile-photo", "document-upload", "youtube-thumbnail", "blog-og"];
const presetUseCases: Record<string, string> = {
  "instagram-square": "Social post",
  "instagram-portrait": "Vertical social",
  "youtube-thumbnail": "Video thumbnail",
  "website-hero": "Banner image",
  "blog-og": "Link preview",
  "profile-photo": "Avatar/profile",
  "lawyer-website-photo": "Professional portrait",
  "document-upload": "Forms/job portals",
  custom: "Manual dimensions",
};

function normalizeOptions(value: unknown): ProcessingOptions {
  const saved = value && typeof value === "object" ? (value as Partial<ProcessingOptions>) : {};
  return {
    ...initialOptions,
    ...saved,
    targetSize: { ...initialOptions.targetSize, ...(saved.targetSize || {}) },
    nameTemplate: saved.nameTemplate || initialOptions.nameTemplate,
    customNameTemplate: saved.customNameTemplate || initialOptions.customNameTemplate,
    namePrefix: saved.namePrefix ?? initialOptions.namePrefix,
    suffix: saved.suffix ?? initialOptions.suffix,
    startNumber: Number(saved.startNumber) || initialOptions.startNumber,
  };
}

export default function App() {
  const [entries, setEntries] = useState<QueueEntry[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [options, setOptions] = useState<ProcessingOptions>(() => normalizeOptions(getLastSettings()));
  const [pdfOptions, setPdfOptions] = useState<PdfOptions>(initialPdfOptions);
  const [selectedPresetId, setSelectedPresetId] = useState("custom");
  const [selectedProfileId, setSelectedProfileId] = useState("custom");
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("Processing");
  const [progress, setProgress] = useState(0);
  const [progressText, setProgressText] = useState("");
  const [download, setDownload] = useState<DownloadState | null>(null);
  const [summary, setSummary] = useState<ProcessingSummary | null>(null);
  const [recentSummaries, setRecentSummaries] = useState<ProcessingSummary[]>(() => getRecentSummaries() as ProcessingSummary[]);
  const [savedPresets, setSavedPresets] = useState<SavedPreset[]>(() => listPresets() as SavedPreset[]);
  const [presetName, setPresetName] = useState("");
  const [selectedSavedPreset, setSelectedSavedPreset] = useState("");
  const abortControllerRef = useRef<AbortController | null>(null);
  const entriesRef = useRef(entries);
  const downloadRef = useRef(download);

  useEffect(() => {
    entriesRef.current = entries;
  }, [entries]);

  useEffect(() => {
    downloadRef.current = download;
  }, [download]);

  useEffect(() => {
    saveLastSettings(options);
  }, [options]);

  useEffect(() => {
    return () => {
      entriesRef.current.forEach((entry) => {
        URL.revokeObjectURL(entry.previewUrl);
        if (entry.outputUrl) URL.revokeObjectURL(entry.outputUrl);
      });
      if (downloadRef.current?.url) URL.revokeObjectURL(downloadRef.current.url);
    };
  }, []);

  const selectedEntry = entries.find((entry) => entry.id === selectedId) ?? entries[0] ?? null;
  const totalInputSize = useMemo(() => entries.reduce((total, entry) => total + entry.file.size, 0), [entries]);
  const totalOutputSize = useMemo(() => entries.reduce((total, entry) => total + (entry.outputBytes || 0), 0), [entries]);
  const completedCount = entries.filter((entry) => entry.status === "done").length;
  const failedCount = entries.filter((entry) => entry.status === "error").length;
  const enhanceWarningVisible = options.enhanceEnabled && entries.length >= 10;
  const selectedPreset = RESIZE_PRESETS.find((item) => item.id === selectedPresetId) || RESIZE_PRESETS.at(-1);
  const selectedProfile = EXPORT_PROFILES.find((item) => item.id === selectedProfileId) || null;
  const popularPresets = useMemo(() => popularPresetIds.map((id) => RESIZE_PRESETS.find((preset) => preset.id === id)).filter(Boolean), []);
  const morePresets = useMemo(() => RESIZE_PRESETS.filter((preset) => !popularPresetIds.includes(preset.id)), []);
  const activeStepIndex = summary ? 5 : download ? 4 : entries.some((entry) => entry.outputUrl) ? 3 : entries.length ? 2 : 0;

  const revokeDownload = useCallback(() => {
    setDownload((current) => {
      if (current?.url) URL.revokeObjectURL(current.url);
      return null;
    });
  }, []);

  const resetDownload = useCallback(() => {
    revokeDownload();
    setSummary(null);
    setProgress(0);
    setProgressText("");
  }, [revokeDownload]);

  const makeEntry = useCallback((file: File, sourceKind: QueueEntry["sourceKind"], sourceLabel?: string): QueueEntry => ({
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
    file,
    previewUrl: URL.createObjectURL(file),
    original: sourceKind === "pdf-page" ? "Rendered PDF page" : "Reading dimensions",
    output: "-",
    status: "queued",
    message: "Queued",
    sourceKind,
    sourceLabel,
  }), []);

  const hydrateImageDimensions = useCallback((rows: QueueEntry[]) => {
    rows.forEach((entry) => {
      if (entry.sourceKind !== "image") return;
      void readImageDimensions(entry.file).then(({ width, height }) => {
        setEntries((current) => current.map((row) => (row.id === entry.id && !row.sourceWidth ? { ...row, sourceWidth: width, sourceHeight: height, original: `${width}x${height}` } : row)));
      }).catch(() => {
        setEntries((current) => current.map((row) => (row.id === entry.id && row.original === "Reading dimensions" ? { ...row, original: "Ready" } : row)));
      });
    });
  }, []);
  const addFiles = useCallback(
    async (files: File[]) => {
      if (busy) return;
      const imageFiles = files.filter((file) => file.type.startsWith("image/"));
      const pdfFiles = files.filter((file) => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"));
      const room = MAX_FILES - entries.length;
      let added = 0;
      let skipped = files.length - imageFiles.length - pdfFiles.length;

      if (room <= 0) {
        toast.error("Queue is full");
        return;
      }

      const acceptedImages = imageFiles.slice(0, room).map((file) => makeEntry(file, "image"));
      if (acceptedImages.length) {
        added += acceptedImages.length;
        setEntries((current) => [...current, ...acceptedImages]);
        setSelectedId((current) => current ?? acceptedImages[0]?.id ?? null);
        hydrateImageDimensions(acceptedImages);
        resetDownload();
      }

      const remainingRoom = room - acceptedImages.length;
      if (pdfFiles.length && remainingRoom > 0) {
        const controller = new AbortController();
        abortControllerRef.current = controller;
        setBusy(true);
        setBusyLabel("PDF render");
        setProgress(0);
        setProgressText("Preparing PDF pages");
        const renderedEntries: QueueEntry[] = [];
        const warnings: string[] = [];

        try {
          for (const pdfFile of pdfFiles) {
            const result = await renderPdfPages(pdfFile, {
              ...pdfOptions,
              signal: controller.signal,
              onProgress(event) {
                setProgress(Math.round(((event.pageIndex + 1) / Math.max(1, event.total)) * 100));
                setProgressText(`Rendering ${event.fileName}: page ${event.pageNumber} of ${event.pageCount}`);
              },
            });
            warnings.push(...result.warnings);
            for (const page of result.pages) {
              if (renderedEntries.length >= remainingRoom) break;
              const entry = makeEntry(page.file, "pdf-page", `${page.sourcePdfName} page ${page.pageNumber}`);
              entry.original = `${page.width}x${page.height}`;
              entry.sourceWidth = page.width;
              entry.sourceHeight = page.height;
              renderedEntries.push(entry);
            }
          }

          if (renderedEntries.length) {
            added += renderedEntries.length;
            setEntries((current) => [...current, ...renderedEntries]);
            setSelectedId((current) => current ?? acceptedImages[0]?.id ?? renderedEntries[0]?.id ?? null);
            resetDownload();
          }
          if (warnings.length) toast.warning(warnings[0]);
        } catch (error: any) {
          if (isAbortError(error)) toast.message("PDF rendering canceled");
          else toast.error(error?.message || "Could not render PDF");
        } finally {
          abortControllerRef.current = null;
          setBusy(false);
          setBusyLabel("Processing");
          setProgress(0);
          setProgressText("");
        }
      } else if (pdfFiles.length) {
        skipped += pdfFiles.length;
      }

      if (!added) {
        toast.error(files.length ? "No supported images or PDFs could be added" : "No files selected");
        return;
      }

      toast.success(`Added ${added} file${added === 1 ? "" : "s"}${skipped ? `, skipped ${skipped}` : ""}`);
    },
    [busy, entries.length, hydrateImageDimensions, makeEntry, pdfOptions, resetDownload]
  );

  const onDrop = useCallback((acceptedFiles: File[]) => void addFiles(acceptedFiles), [addFiles]);
  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    accept: { "image/*": [], "application/pdf": [".pdf"] },
    noClick: true,
    noKeyboard: true,
    multiple: true,
    disabled: busy,
  });

  const clearQueue = useCallback(() => {
    if (busy) return;
    entries.forEach((entry) => {
      URL.revokeObjectURL(entry.previewUrl);
      if (entry.outputUrl) URL.revokeObjectURL(entry.outputUrl);
    });
    setEntries([]);
    setSelectedId(null);
    resetDownload();
    toast.message("Queue cleared");
  }, [busy, entries, resetDownload]);

  const removeEntry = useCallback(
    (id: string) => {
      if (busy) return;
      const entry = entries.find((item) => item.id === id);
      if (!entry) return;
      URL.revokeObjectURL(entry.previewUrl);
      if (entry.outputUrl) URL.revokeObjectURL(entry.outputUrl);
      const next = entries.filter((item) => item.id !== id);
      setEntries(next);
      setSelectedId((current) => (current === id ? next[0]?.id ?? null : current));
      resetDownload();
    },
    [busy, entries, resetDownload]
  );

  function updateOption<K extends keyof ProcessingOptions>(key: K, value: ProcessingOptions[K]) {
    setOptions((current) => ({ ...current, [key]: value }));
    setSelectedPresetId("custom");
    setSelectedProfileId("custom");
    resetDownload();
  }

  function updateTargetSize(patch: Partial<ProcessingOptions["targetSize"]>) {
    setOptions((current) => ({ ...current, targetSize: { ...current.targetSize, ...patch } }));
    setSelectedProfileId("custom");
    resetDownload();
  }

  function applyPreset(id: string) {
    setOptions((current) => normalizeOptions(applyResizePreset(current, id)));
    setSelectedPresetId(id);
    resetDownload();
    const preset = RESIZE_PRESETS.find((item) => item.id === id);
    if (preset && id !== "custom") toast.message(`${preset.label} settings applied`);
  }

  function applyProfile(id: string) {
    setOptions((current) => normalizeOptions(applyExportProfile(current, id)));
    setSelectedProfileId(id);
    resetDownload();
    const profile = EXPORT_PROFILES.find((item) => item.id === id);
    if (profile) toast.message(`${profile.label} profile applied`);
  }

  function handleSavePreset() {
    const preset = savePreset(presetName, options) as SavedPreset | null;
    if (!preset) {
      toast.error("Could not save preset in this browser");
      return;
    }
    setSavedPresets(listPresets() as SavedPreset[]);
    setSelectedSavedPreset(preset.id);
    setPresetName("");
    toast.success("Preset saved locally");
  }

  function handleLoadPreset() {
    const settings = loadPreset(selectedSavedPreset);
    if (!settings) return;
    setOptions(normalizeOptions(settings));
    setSelectedPresetId("custom");
    setSelectedProfileId("custom");
    resetDownload();
    toast.message("Saved preset loaded");
  }

  function handleDeletePreset() {
    if (!selectedSavedPreset) return;
    deletePreset(selectedSavedPreset);
    setSavedPresets(listPresets() as SavedPreset[]);
    setSelectedSavedPreset("");
    toast.message("Saved preset deleted");
  }

  function resetDefaults() {
    setOptions(initialOptions);
    setSelectedPresetId("custom");
    setSelectedProfileId("custom");
    resetDownload();
    toast.message("Settings reset");
  }

  async function runBatch() {
    if (busy) return;
    if (!entries.length) {
      toast.error("Add images or PDF pages before exporting.");
      return;
    }
    if (!options.width && !options.height) {
      toast.error("Set width, height, or both.");
      return;
    }
    if (options.targetSize.enabled && options.format === "image/png") {
      toast.warning("PNG does not support normal lossy target-size compression. Use JPG or WebP for target size.");
    }
    if (options.enhanceEnabled && entries.length > 50) {
      const confirmed = window.confirm("Enhancement may slow down large batches. Continue processing this batch in Enhance Mode?");
      if (!confirmed) return;
    }

    const controller = new AbortController();
    const startedAt = Date.now();
    const results: Array<{ name: string; bytes: Uint8Array; lastModified: number }> = [];
    const pdfResults: Array<{ bytes: Uint8Array; width: number; height: number }> = [];
    const summaryItems: SummaryItem[] = [];
    abortControllerRef.current = controller;
    setBusy(true);
    setBusyLabel("Processing");
    setProgress(0);
    setProgressText(`Processing 0 / ${entries.length} files`);
    revokeDownload();
    setSummary(null);
    setEntries((current) =>
      current.map((entry) => {
        if (entry.outputUrl) URL.revokeObjectURL(entry.outputUrl);
        return {
          ...entry,
          outputUrl: undefined,
          original: entry.sourceWidth && entry.sourceHeight ? `${entry.sourceWidth}x${entry.sourceHeight}` : "Ready",
          output: "-",
          status: "queued",
          message: "Queued",
          bytes: undefined,
          mime: undefined,
          outWidth: undefined,
          outHeight: undefined,
          outputBytes: undefined,
          qualityUsed: undefined,
          warnings: undefined,
        };
      })
    );

    const activeToast = toast.loading(options.enhanceEnabled ? "Enhancing batch..." : "Exporting batch...");

    try {
      await processBatch(entries, {
        ...options,
        signal: controller.signal,
        onProgress(event: any) {
          const { stage, index, total, item: entry, result, error, completed } = event;
          if (stage === "processing") {
            setEntries((current) => current.map((row) => (row.id === entry.id ? { ...row, status: "busy", message: options.enhanceEnabled ? "Enhancing" : "Resizing" } : row)));
            setProgressText(`Processing ${index + 1} / ${total} files`);
            return;
          }
          if (stage === "done") {
            const name = makeOutputName(entry.file.name, result.mime, options, results, {
              index: results.length,
              width: result.outWidth,
              height: result.outHeight,
              date: new Date(startedAt),
            });
            const outputBlob = new Blob([result.bytes], { type: result.mime });
            const outputUrl = URL.createObjectURL(outputBlob);
            const outputBytes = result.bytes.byteLength;
            const warnings = result.warnings || [];
            results.push({ name, bytes: result.bytes, lastModified: entry.file.lastModified });
            if (options.outputType !== "zip" && result.pdfBytes) pdfResults.push({ bytes: result.pdfBytes, width: result.outWidth, height: result.outHeight });
            summaryItems.push({ status: "done", originalBytes: entry.file.size, outputBytes, warnings });
            setEntries((current) =>
              current.map((row) => {
                if (row.id !== entry.id) return row;
                if (row.outputUrl) URL.revokeObjectURL(row.outputUrl);
                const savedBytes = Math.max(0, row.file.size - outputBytes);
                return {
                  ...row,
                  outputUrl,
                  original: `${result.sourceWidth}x${result.sourceHeight}`,
                  output: `${result.outWidth}x${result.outHeight}`,
                  status: "done",
                  message: `${formatBytes(outputBytes)}${savedBytes ? ` saved ${formatBytes(savedBytes)}` : ""}`,
                  bytes: outputBytes,
                  mime: result.mime,
                  sourceWidth: result.sourceWidth,
                  sourceHeight: result.sourceHeight,
                  outWidth: result.outWidth,
                  outHeight: result.outHeight,
                  outputBytes,
                  qualityUsed: result.quality,
                  warnings,
                };
              })
            );
          } else if (stage === "error") {
            summaryItems.push({ status: "error", originalBytes: entry.file.size, warnings: [error?.message || "Failed"] });
            setEntries((current) => current.map((row) => (row.id === entry.id ? { ...row, status: "error", message: error?.message || "Failed" } : row)));
          }
          setProgress((completed / total) * 100);
          setProgressText(`Processing ${completed} / ${total} files`);
        },
      });

      if (!results.length) throw new Error("No files were exported.");
      const output = await createDownloadBlob(results, pdfResults, options.outputType, options.suffix);
      const url = URL.createObjectURL(output.blob);
      const finishedSummary = calculateProcessingSummary({
        items: summaryItems,
        outputType: options.outputType,
        presetLabel: selectedPreset?.label || "Custom",
        profileLabel: selectedProfile?.label || "Custom",
        startedAt,
        endedAt: Date.now(),
        packageBytes: output.blob.size,
      }) as ProcessingSummary;
      saveProcessingSummary(finishedSummary);
      setRecentSummaries(getRecentSummaries() as ProcessingSummary[]);
      setSummary(finishedSummary);
      setDownload({ url, name: output.name, label: output.label, size: output.blob.size });
      setProgress(100);
      setProgressText(`Processing ${entries.length} / ${entries.length} files`);
      if (finishedSummary.warnings.length) toast.warning(finishedSummary.warnings[0], { id: activeToast });
      else toast.success(`Ready: ${results.length} file${results.length === 1 ? "" : "s"}`, { id: activeToast });
    } catch (error: any) {
      if (isAbortError(error)) {
        setProgressText("Canceled");
        toast.message("Processing canceled", { id: activeToast });
      } else {
        toast.error(error?.message || "Export failed", { id: activeToast });
      }
    } finally {
      abortControllerRef.current = null;
      setBusy(false);
    }
  }

  function cancelBatch() {
    abortControllerRef.current?.abort();
  }

  return (
    <div className="min-h-screen text-neutral-950">
      <Toaster richColors position="top-right" />
      <div className="mx-auto w-full max-w-[1440px] px-3 py-4 sm:px-5 lg:px-6">
        <Header entries={entries.length} busy={busy} />
        <WorkflowSteps activeIndex={activeStepIndex} />
        <div className="grid gap-5 lg:grid-cols-[440px_minmax(0,1fr)] xl:grid-cols-[460px_minmax(0,1fr)]">
          <div className="grid gap-4 self-start lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto lg:pr-1">
            <UploadPanel getRootProps={getRootProps} getInputProps={getInputProps} isDragActive={isDragActive} open={open} busy={busy} pdfOptions={pdfOptions} setPdfOptions={setPdfOptions} />
            <PresetPanel presets={popularPresets} morePresets={morePresets} selectedPresetId={selectedPresetId} onApplyPreset={applyPreset} />
            <ResizePanel options={options} updateOption={updateOption} />
            <AdvancedSettings
              options={options}
              updateOption={updateOption}
              updateTargetSize={updateTargetSize}
              enhanceWarningVisible={enhanceWarningVisible}
              savedPresets={savedPresets}
              presetName={presetName}
              selectedSavedPreset={selectedSavedPreset}
              selectedProfileId={selectedProfileId}
              setPresetName={setPresetName}
              setSelectedSavedPreset={setSelectedSavedPreset}
              onSavePreset={handleSavePreset}
              onLoadPreset={handleLoadPreset}
              onDeletePreset={handleDeletePreset}
              onApplyProfile={applyProfile}
            />
            <ExportPanel options={options} updateOption={updateOption} busy={busy} busyLabel={busyLabel} progress={progress} progressText={progressText} entriesCount={entries.length} download={download} onRun={runBatch} onCancel={cancelBatch} onResetDefaults={resetDefaults} />
          </div>
          <div className="grid min-w-0 content-start gap-4">
            <PreviewPanel entry={selectedEntry} options={options} presetLabel={selectedPreset?.label || "Custom"} profileLabel={selectedProfile?.label || "Custom"} busy={busy} />
            <QueuePanel entries={entries} selectedId={selectedEntry?.id ?? null} inputSize={totalInputSize} outputSize={totalOutputSize || download?.size || 0} completed={completedCount} failed={failedCount} onSelect={setSelectedId} onRemove={removeEntry} onClear={clearQueue} busy={busy} />
            <SummaryPanel summary={summary} recentSummaries={recentSummaries} />
          </div>
        </div>
      </div>
    </div>
  );
}
function Header({ entries, busy }: { entries: number; busy: boolean }) {
  return (
    <header className="mb-4 flex flex-col gap-3 rounded-2xl border border-neutral-200/80 bg-white/85 px-4 py-4 shadow-sm backdrop-blur sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <div className="grid size-9 place-items-center rounded-xl bg-neutral-950 text-white"><Sparkles className="size-4" /></div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-neutral-950">Bulk Image Studio</h1>
            <p className="text-sm text-neutral-500">Resize, compress, enhance, and export images privately in your browser.</p>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="success" className="gap-1"><ShieldCheck className="size-3" />Local-first</Badge>
        <Badge variant="secondary" className="gap-1"><UploadCloud className="size-3" />No upload</Badge>
        <Badge variant="secondary" className="gap-1"><Archive className="size-3" />Batch export</Badge>
        <Badge variant={busy ? "warning" : "outline"}>{busy ? "Processing" : `${entries} queued`}</Badge>
      </div>
    </header>
  );
}

function WorkflowSteps({ activeIndex }: { activeIndex: number }) {
  return (
    <nav className="mb-5 overflow-x-auto" aria-label="Workflow">
      <ol className="grid min-w-[760px] grid-cols-6 gap-2 lg:min-w-0">
        {workflowSteps.map((step, index) => {
          const active = index === activeIndex;
          const complete = index < activeIndex;
          return (
            <li key={step}>
              <a href={`#${workflowTargets[index]}`} className={cn("flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors", active ? "border-neutral-950 bg-white text-neutral-950 shadow-sm" : complete ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-neutral-200 bg-white/70 text-neutral-500 hover:bg-white")}>
                <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold", active ? "bg-neutral-950 text-white" : complete ? "bg-emerald-600 text-white" : "bg-neutral-100 text-neutral-500")}>{complete ? <CheckCircle2 className="size-3.5" /> : index + 1}</span>
                <span className="truncate">{step}</span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function UploadPanel({ getRootProps, getInputProps, isDragActive, open, busy, pdfOptions, setPdfOptions }: any) {
  return (
    <Card id="upload" className="overflow-hidden">
      <CardHeader className="pb-3">
        <SectionTitle step="1" icon={UploadCloud} title="Upload" description="Drag in a batch or choose files from this device." />
      </CardHeader>
      <CardContent className="grid gap-3">
        <div
          {...getRootProps({
            className: cn("group grid min-h-44 place-items-center rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-5 text-center transition-colors", isDragActive && "border-neutral-950 bg-white", busy && "pointer-events-none opacity-60"),
            role: "button",
            tabIndex: 0,
            "aria-label": "Upload images or PDFs by dropping files or choosing files",
          })}
          onKeyDown={(event: KeyboardEvent) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              open();
            }
          }}
        >
          <input {...getInputProps()} />
          <div className="max-w-sm">
            <div className="mx-auto grid size-12 place-items-center rounded-xl bg-neutral-950 text-white"><FileImage className="size-5" /></div>
            <h2 className="mt-4 text-base font-semibold text-neutral-950">Drop files here</h2>
            <p className="mt-1 text-sm text-neutral-500">JPG, PNG, WebP, browser-readable images, and PDFs. Your files stay on your device.</p>
            <Button type="button" variant="secondary" onClick={open} className="mt-4"><UploadCloud />Choose files</Button>
          </div>
        </div>
        <Disclosure title="PDF import options" icon={FileText}>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="PDF pages">
              <Select value={pdfOptions.pageMode} onValueChange={(value) => setPdfOptions((current: PdfOptions) => ({ ...current, pageMode: value as PdfPageMode }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="all">All pages</SelectItem><SelectItem value="first">First page only</SelectItem><SelectItem value="custom">Custom range</SelectItem></SelectContent>
              </Select>
            </Field>
            <Field label={`Range (max ${MAX_PDF_PAGES})`}>
              <Input value={pdfOptions.pageRange} onChange={(event) => setPdfOptions((current: PdfOptions) => ({ ...current, pageRange: event.target.value }))} disabled={pdfOptions.pageMode !== "custom"} placeholder="1-5, 8, 10-12" />
            </Field>
            <Field label="Render quality">
              <Select value={pdfOptions.quality} onValueChange={(value) => setPdfOptions((current: PdfOptions) => ({ ...current, quality: value as PdfRenderQuality }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PDF_RENDER_QUALITIES.map((quality) => <SelectItem key={quality.id} value={quality.id}>{quality.label}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
          </div>
        </Disclosure>
      </CardContent>
    </Card>
  );
}

function PresetPanel({ presets, morePresets, selectedPresetId, onApplyPreset }: { presets: any[]; morePresets: any[]; selectedPresetId: string; onApplyPreset: (id: string) => void }) {
  return (
    <Card id="presets" className="overflow-hidden">
      <CardHeader className="pb-3">
        <SectionTitle step="2" icon={Layers} title="Choose Preset" description="Start with a common output, then adjust it." />
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="grid gap-2 sm:grid-cols-2">
          {presets.map((preset) => <PresetCard key={preset.id} preset={preset} selected={selectedPresetId === preset.id} onClick={() => onApplyPreset(preset.id)} />)}
        </div>
        <Disclosure title="More presets" icon={ChevronDown}>
          <div className="grid gap-2 sm:grid-cols-2">
            {morePresets.map((preset) => <PresetCard key={preset.id} preset={preset} selected={selectedPresetId === preset.id} onClick={() => onApplyPreset(preset.id)} />)}
          </div>
        </Disclosure>
      </CardContent>
    </Card>
  );
}

function PresetCard({ preset, selected, onClick }: { preset: any; selected: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={cn("rounded-xl border p-3 text-left transition-colors hover:bg-neutral-50", selected ? "border-neutral-950 bg-white shadow-sm" : "border-neutral-200 bg-white")}>
      <span className="flex items-start justify-between gap-2">
        <span className="text-sm font-semibold text-neutral-950">{preset.label}</span>
        {selected ? <CheckCircle2 className="size-4 shrink-0" /> : null}
      </span>
      <span className="mt-2 block text-sm font-medium text-neutral-700">{presetSizeLabel(preset)}</span>
      <span className="mt-1 block text-xs text-neutral-500">{presetUseCases[preset.id] || preset.description}</span>
    </button>
  );
}

function ResizePanel({ options, updateOption }: { options: ProcessingOptions; updateOption: <K extends keyof ProcessingOptions>(key: K, value: ProcessingOptions[K]) => void }) {
  const swapDimensions = () => {
    updateOption("width", options.height);
    updateOption("height", options.width);
  };
  return (
    <Card id="settings" className="overflow-hidden">
      <CardHeader className="pb-3">
        <SectionTitle step="3" icon={Maximize2} title="Adjust Settings" description="Set the basic size and how the image should fit." />
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
          <Field label="Width"><Input type="number" min={1} max={MAX_DIMENSION} value={options.width ?? ""} onChange={(event) => updateOption("width", event.target.value ? Number(event.target.value) : null)} /></Field>
          <Button type="button" variant="secondary" size="icon" onClick={swapDimensions} aria-label="Swap width and height"><ArrowLeftRight /></Button>
          <Field label="Height"><Input type="number" min={1} max={MAX_DIMENSION} value={options.height ?? ""} onChange={(event) => updateOption("height", event.target.value ? Number(event.target.value) : null)} /></Field>
        </div>
        <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Resize mode">
          {resizeModeOptions.map((mode) => (
            <button key={mode.value} type="button" role="radio" aria-checked={options.mode === mode.value} onClick={() => updateOption("mode", mode.value)} className={cn("rounded-xl border p-3 text-left transition-colors hover:bg-neutral-50", options.mode === mode.value ? "border-neutral-950 bg-white shadow-sm" : "border-neutral-200 bg-white")}>
              <span className="text-sm font-semibold text-neutral-950">{mode.label}</span>
              <span className="mt-1 block text-xs leading-5 text-neutral-500">{mode.help}</span>
            </button>
          ))}
        </div>
        <ToggleRow icon={Maximize2} label="Allow upscale" description="Permit output larger than the source image." checked={options.allowUpscale} onCheckedChange={(checked) => updateOption("allowUpscale", checked)} />
      </CardContent>
    </Card>
  );
}
function AdvancedSettings(props: {
  options: ProcessingOptions;
  updateOption: <K extends keyof ProcessingOptions>(key: K, value: ProcessingOptions[K]) => void;
  updateTargetSize: (patch: Partial<ProcessingOptions["targetSize"]>) => void;
  enhanceWarningVisible: boolean;
  savedPresets: SavedPreset[];
  presetName: string;
  selectedSavedPreset: string;
  selectedProfileId: string;
  setPresetName: (value: string) => void;
  setSelectedSavedPreset: (value: string) => void;
  onSavePreset: () => void;
  onLoadPreset: () => void;
  onDeletePreset: () => void;
  onApplyProfile: (id: string) => void;
}) {
  const { options, updateOption, updateTargetSize, enhanceWarningVisible, savedPresets, presetName, selectedSavedPreset, selectedProfileId, setPresetName, setSelectedSavedPreset, onSavePreset, onLoadPreset, onDeletePreset, onApplyProfile } = props;
  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3">
        <SectionTitle step="" icon={Settings2} title="Advanced Settings" description="Open only what this batch needs." />
      </CardHeader>
      <CardContent className="grid gap-2">
        <Disclosure title="Enhancement" icon={WandSparkles}>
          <div className="grid gap-3">
            <ToggleRow icon={WandSparkles} label="Enhance images" description="Run lightweight Canvas enhancement before export." checked={options.enhanceEnabled} onCheckedChange={(checked) => updateOption("enhanceEnabled", checked)} />
            <Field label="Enhancement preset">
              <Select value={options.enhancePreset} onValueChange={(value) => updateOption("enhancePreset", value as EnhancePreset)} disabled={!options.enhanceEnabled}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(presetLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            {enhanceWarningVisible ? <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Enhancement may slow down large batches.</div> : null}
          </div>
        </Disclosure>
        <Disclosure title="Target compression" icon={Archive}>
          <TargetSizeControls options={options} updateTargetSize={updateTargetSize} />
        </Disclosure>
        <Disclosure title="Filename options" icon={FileText}>
          <RenameControls options={options} updateOption={updateOption} />
        </Disclosure>
        <Disclosure title="Background color" icon={FileImage}>
          <div className="grid gap-3 sm:grid-cols-[1fr_84px]">
            <Field label="Filename suffix"><Input value={options.suffix} maxLength={32} onChange={(event) => updateOption("suffix", event.target.value.replace(/[\\/:*?"<>|]+/g, "-"))} /></Field>
            <Field label="Color"><Input type="color" value={options.background} onChange={(event) => updateOption("background", event.target.value)} className="p-1" /></Field>
          </div>
        </Disclosure>
        <Disclosure title="Advanced export options" icon={Download}>
          <div className="grid gap-3">
            <Field label="Output format">
              <Select value={options.format} onValueChange={(value) => updateOption("format", value as OutputFormat)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="original">Original</SelectItem><SelectItem value="image/jpeg">JPG</SelectItem><SelectItem value="image/png">PNG</SelectItem><SelectItem value="image/webp">WebP</SelectItem></SelectContent>
              </Select>
            </Field>
            <Field label={`Quality ${Math.round(options.quality * 100)}%`}><Slider value={[Math.round(options.quality * 100)]} min={45} max={100} step={1} onValueChange={([value]) => updateOption("quality", value / 100)} /></Field>
            <Field label="Export profile">
              <Select value={selectedProfileId} onValueChange={onApplyProfile}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="custom">Custom</SelectItem>{EXPORT_PROFILES.map((profile) => <SelectItem key={profile.id} value={profile.id}>{profile.label}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
          </div>
        </Disclosure>
        <Disclosure title="Saved presets" icon={Save}>
          <div className="grid gap-3">
            <Field label="Save current settings as preset"><Input value={presetName} onChange={(event) => setPresetName(event.target.value)} placeholder="Client website hero" maxLength={48} /></Field>
            <Button type="button" variant="secondary" onClick={onSavePreset} disabled={!presetName.trim()}><Save />Save preset</Button>
            <Field label="Load saved preset">
              <Select value={selectedSavedPreset || "none"} onValueChange={(value) => setSelectedSavedPreset(value === "none" ? "" : value)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="none">No preset selected</SelectItem>{savedPresets.map((preset) => <SelectItem key={preset.id} value={preset.id}>{preset.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-2"><Button type="button" variant="secondary" onClick={onLoadPreset} disabled={!selectedSavedPreset}>Load</Button><Button type="button" variant="secondary" onClick={onDeletePreset} disabled={!selectedSavedPreset}><Trash2 />Delete</Button></div>
          </div>
        </Disclosure>
      </CardContent>
    </Card>
  );
}

function ExportPanel(props: {
  options: ProcessingOptions;
  updateOption: <K extends keyof ProcessingOptions>(key: K, value: ProcessingOptions[K]) => void;
  busy: boolean;
  busyLabel: string;
  progress: number;
  progressText: string;
  entriesCount: number;
  download: DownloadState | null;
  onRun: () => void;
  onCancel: () => void;
  onResetDefaults: () => void;
}) {
  const { options, updateOption, busy, busyLabel, progress, progressText, entriesCount, download, onRun, onCancel, onResetDefaults } = props;
  return (
    <Card id="export" className="sticky bottom-3 z-10 overflow-hidden bg-white/95 backdrop-blur">
      <CardHeader className="pb-3">
        <SectionTitle step="5" icon={Download} title="Export" description="Choose the package and run the batch." />
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid grid-cols-3 rounded-xl border border-neutral-200 bg-neutral-50 p-1" role="radiogroup" aria-label="Export type">
          {(["zip", "pdf", "both"] as OutputType[]).map((type) => (
            <button key={type} type="button" role="radio" aria-checked={options.outputType === type} onClick={() => updateOption("outputType", type)} className={cn("h-9 rounded-lg text-sm font-semibold transition-colors", options.outputType === type ? "bg-white text-neutral-950 shadow-sm" : "text-neutral-500 hover:text-neutral-950")}>
              {outputTypeLabels[type]}
            </button>
          ))}
        </div>
        <div className="grid gap-2">
          <div className="flex items-center justify-between gap-3 text-xs text-neutral-500"><span className="truncate">{progressText || `${entriesCount} file${entriesCount === 1 ? "" : "s"} queued`}</span><span>{Math.round(progress)}%</span></div>
          <Progress value={progress} />
        </div>
        <div className="grid gap-2">
          {busy ? <Button variant="destructive" size="lg" onClick={onCancel}><PauseCircle />Cancel {busyLabel}</Button> : <Button variant="premium" size="lg" onClick={onRun} disabled={!entriesCount}><Play />Process & Export</Button>}
          {download ? <Button asChild variant="secondary" size="lg"><a href={download.url} download={download.name}><Download />{download.label} · {formatBytes(download.size)}</a></Button> : <p className="rounded-xl bg-neutral-50 px-3 py-2 text-center text-xs text-neutral-500">Download appears when processing is done.</p>}
          <Button type="button" variant="ghost" onClick={onResetDefaults}><RotateCcw />Reset Settings</Button>
        </div>
      </CardContent>
    </Card>
  );
}
function PreviewPanel({ entry, options, presetLabel, profileLabel, busy }: { entry: QueueEntry | null; options: ProcessingOptions; presetLabel: string; profileLabel: string; busy: boolean }) {
  const savedBytes = entry?.outputBytes ? Math.max(0, entry.file.size - entry.outputBytes) : 0;
  const savedPercent = entry?.outputBytes && entry.file.size ? Math.round((savedBytes / entry.file.size) * 1000) / 10 : 0;
  return (
    <Card id="preview" className="overflow-hidden">
      <CardHeader className="flex-row items-start justify-between gap-4 pb-3">
        <SectionTitle step="4" icon={ImageIcon} title="Preview" description={entry ? entry.file.name : "Select an image to preview output."} />
        {entry?.status === "done" ? <Badge variant="success">Done</Badge> : busy ? <Badge variant="warning">Processing</Badge> : <Badge variant="secondary">Waiting</Badge>}
      </CardHeader>
      <CardContent className="grid gap-4">
        {!entry ? (
          <EmptyState icon={ImageIcon} title="Select an image to preview output" description="Upload files and choose a queue item to see details here." />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            <PreviewFrame title="Original image" src={entry.previewUrl} alt={`Original preview of ${entry.file.name}`} />
            {entry.outputUrl ? <PreviewFrame title="Output preview" src={entry.outputUrl} alt={`Output preview of ${entry.file.name}`} /> : <div className="grid min-h-64 place-items-center rounded-xl border border-dashed border-neutral-200 bg-neutral-50 text-center"><div><ImageIcon className="mx-auto size-8 text-neutral-300" /><p className="mt-2 text-sm font-medium text-neutral-600">Output preview</p><p className="mt-1 text-xs text-neutral-400">Run Process & Export to generate it.</p></div></div>}
          </div>
        )}
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <Meta label="Original dimensions" value={entry?.sourceWidth && entry?.sourceHeight ? `${entry.sourceWidth} x ${entry.sourceHeight}` : entry?.original || "-"} />
          <Meta label="Output dimensions" value={entry?.outWidth && entry?.outHeight ? `${entry.outWidth} x ${entry.outHeight}` : entry?.output || "-"} />
          <Meta label="Original size" value={entry ? formatBytes(entry.file.size) : "-"} />
          <Meta label="Output size" value={entry?.outputBytes ? formatBytes(entry.outputBytes) : "After processing"} />
          <Meta label="Saved" value={entry?.outputBytes ? `${formatBytes(savedBytes)} (${savedPercent}%)` : "-"} />
          <Meta label="Preset" value={presetLabel} />
          <Meta label="Profile" value={profileLabel} />
          <Meta label="Mode" value={formatResizeMode(options.mode)} />
          <Meta label="Enhancement" value={options.enhanceEnabled ? presetLabels[options.enhancePreset] : "Off"} />
          <Meta label="Format" value={formatLabel(options.format)} />
          <Meta label="Quality" value={`${Math.round(options.quality * 100)}%`} />
          <Meta label="Package" value={outputTypeLabels[options.outputType]} />
        </div>
        {entry?.warnings?.length ? <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{entry.warnings[0]}</div> : null}
      </CardContent>
    </Card>
  );
}

function QueuePanel(props: { entries: QueueEntry[]; selectedId: string | null; inputSize: number; outputSize: number; completed: number; failed: number; onSelect: (id: string) => void; onRemove: (id: string) => void; onClear: () => void; busy: boolean }) {
  const { entries, selectedId, inputSize, outputSize, completed, failed, onSelect, onRemove, onClear, busy } = props;
  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-row items-start justify-between gap-4 pb-3">
        <div>
          <CardTitle className="flex items-center gap-2"><Images className="size-4" />Queue</CardTitle>
          <CardDescription>{entries.length ? `${entries.length} files · ${formatBytes(inputSize)} input · ${formatBytes(outputSize)} output` : "Add images to build a batch."}</CardDescription>
        </div>
        <Button variant="secondary" size="sm" onClick={onClear} disabled={busy || !entries.length}><Trash2 />Clear Queue</Button>
      </CardHeader>
      <CardContent>
        {!entries.length ? (
          <EmptyState icon={FileArchive} title="Queue is empty" description="Upload images or PDFs to start a local batch." />
        ) : (
          <div className="max-h-[420px] overflow-y-auto pr-1">
            <div className="grid gap-2">
              {entries.map((entry) => (
                <div key={entry.id} className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border p-2 transition-colors", selectedId === entry.id ? "border-neutral-950 bg-white shadow-sm" : "border-neutral-200 bg-white hover:bg-neutral-50")}>
                  <button type="button" onClick={() => onSelect(entry.id)} className="grid min-w-0 grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 text-left">
                    <img src={entry.previewUrl} alt="" className="size-11 rounded-lg object-cover" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-neutral-900">{entry.file.name}</p>
                      <p className="mt-0.5 truncate text-xs text-neutral-500">{queueDetail(entry)}</p>
                    </div>
                    <StatusBadge entry={entry} />
                  </button>
                  <Button type="button" variant="ghost" size="icon" onClick={() => onRemove(entry.id)} disabled={busy} aria-label={`Remove ${entry.file.name}`}><Trash2 /></Button>
                </div>
              ))}
            </div>
          </div>
        )}
        {entries.length ? <div className="mt-3 flex flex-wrap gap-2"><Badge variant="secondary">Ready {entries.length - completed - failed}</Badge><Badge variant="success">Done {completed}</Badge><Badge variant={failed ? "destructive" : "secondary"}>Failed {failed}</Badge></div> : null}
      </CardContent>
    </Card>
  );
}

function StatusBadge({ entry }: { entry: QueueEntry }) {
  if (entry.status === "done") return <Badge variant={entry.warnings?.length ? "warning" : "success"} className="gap-1"><CheckCircle2 className="size-3" />Done</Badge>;
  if (entry.status === "error") return <Badge variant="destructive" className="gap-1"><XCircle className="size-3" />Failed</Badge>;
  if (entry.status === "busy") return <Badge variant="warning" className="gap-1"><Loader2 className="size-3 animate-spin" />Processing</Badge>;
  return <Badge variant="secondary">Ready</Badge>;
}

function SummaryPanel({ summary, recentSummaries }: { summary: ProcessingSummary | null; recentSummaries: ProcessingSummary[] }) {
  const active = summary || recentSummaries[0] || null;
  return (
    <Card id="summary" className="overflow-hidden">
      <CardHeader className="pb-3">
        <SectionTitle step="6" icon={BadgeCheck} title="Summary" description={active ? "Last completed export." : "Summary appears after processing finishes."} />
      </CardHeader>
      <CardContent className="grid gap-4">
        {active ? (
          <>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <Meta label="Processed" value={String(active.processedCount)} />
              <Meta label="Failed" value={String(active.failedCount)} />
              <Meta label="Original size" value={formatBytes(active.totalOriginalBytes)} />
              <Meta label="Output size" value={formatBytes(active.totalOutputBytes)} />
              <Meta label="Saved" value={`${formatBytes(active.totalSavedBytes)} (${active.reductionPercent}%)`} />
              <Meta label="Time" value={formatDuration(active.processingTimeMs)} />
              <Meta label="Package" value={outputTypeLabels[active.outputType as OutputType] || String(active.outputType)} />
              <Meta label="Download size" value={formatBytes(active.packageBytes)} />
            </div>
            {active.warnings.length ? <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{active.warnings.join(" ")}</div> : null}
          </>
        ) : (
          <EmptyState icon={BadgeCheck} title="No completed export yet" description="Process a batch to see file savings, failures, and package size." />
        )}
      </CardContent>
    </Card>
  );
}

function TargetSizeControls({ options, updateTargetSize }: { options: ProcessingOptions; updateTargetSize: (patch: Partial<ProcessingOptions["targetSize"]>) => void }) {
  return (
    <div className="grid gap-3">
      <ToggleRow icon={Archive} label="Compress to target file size" description="JPG/WebP only; tries to keep each file under the selected size." checked={options.targetSize.enabled} onCheckedChange={(checked) => updateTargetSize({ enabled: checked })} />
      <div className="grid grid-cols-[1fr_92px] gap-2">
        <Field label="Target size"><Input type="number" min={1} value={options.targetSize.value} disabled={!options.targetSize.enabled} onChange={(event) => updateTargetSize({ value: Number(event.target.value) || 1 })} /></Field>
        <Field label="Unit"><Select value={options.targetSize.unit} onValueChange={(value) => updateTargetSize({ unit: value as TargetSizeUnit })} disabled={!options.targetSize.enabled}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="KB">KB</SelectItem><SelectItem value="MB">MB</SelectItem></SelectContent></Select></Field>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {TARGET_SIZE_PRESETS.map((preset) => <Button key={preset.label} type="button" variant="secondary" size="sm" onClick={() => updateTargetSize({ enabled: true, value: preset.value, unit: preset.unit as TargetSizeUnit })}>{preset.label}</Button>)}
      </div>
      {options.targetSize.enabled && options.format === "image/png" ? <div className="rounded-xl border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800">Choose JPG or WebP for target-size compression.</div> : null}
    </div>
  );
}

function RenameControls({ options, updateOption }: { options: ProcessingOptions; updateOption: <K extends keyof ProcessingOptions>(key: K, value: ProcessingOptions[K]) => void }) {
  return (
    <div className="grid gap-3">
      <Field label="Filename template">
        <Select value={options.nameTemplate} onValueChange={(value) => updateOption("nameTemplate", value)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{RENAME_TEMPLATES.map((template) => <SelectItem key={template.id} value={template.id}>{template.label}</SelectItem>)}</SelectContent>
        </Select>
      </Field>
      {options.nameTemplate === "custom" ? <Field label="Custom template"><Input value={options.customNameTemplate} onChange={(event) => updateOption("customNameTemplate", event.target.value)} placeholder="{original}-{width}x{height}" /></Field> : null}
      <div className="grid grid-cols-3 gap-2">
        <Field label="Prefix"><Input value={options.namePrefix} onChange={(event) => updateOption("namePrefix", event.target.value.replace(/[\\/:*?"<>|]+/g, "-"))} /></Field>
        <Field label="Start"><Input type="number" min={1} value={options.startNumber} onChange={(event) => updateOption("startNumber", Number(event.target.value) || 1)} /></Field>
        <Field label="Suffix"><Input value={options.suffix} onChange={(event) => updateOption("suffix", event.target.value.replace(/[\\/:*?"<>|]+/g, "-"))} /></Field>
      </div>
    </div>
  );
}
function SectionTitle({ step, icon: Icon, title, description }: { step: string; icon: ElementType; title: string; description: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-neutral-100 text-neutral-700">{step ? <span className="text-xs font-bold">{step}</span> : <Icon className="size-4" />}</div>
      <div className="min-w-0">
        <CardTitle className="flex items-center gap-2"><Icon className="size-4" />{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </div>
    </div>
  );
}

function Disclosure({ title, icon: Icon, children }: { title: string; icon: ElementType; children: ReactNode }) {
  return (
    <details className="group rounded-xl border border-neutral-200 bg-white">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-3 py-3 text-sm font-semibold text-neutral-900 [&::-webkit-details-marker]:hidden">
        <Icon className="size-4 text-neutral-500" />
        <span>{title}</span>
        <ChevronDown className="ml-auto size-4 text-neutral-400 transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-neutral-100 p-3">{children}</div>
    </details>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid gap-2 text-sm font-medium text-neutral-700"><span>{label}</span>{children}</label>;
}

function ToggleRow({ icon: Icon, label, description, checked, onCheckedChange }: { icon: ElementType; label: string; description: string; checked: boolean; onCheckedChange: (checked: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-neutral-200 bg-white p-3">
      <div className="flex min-w-0 items-center gap-3"><div className="grid size-9 shrink-0 place-items-center rounded-lg bg-neutral-100 text-neutral-600"><Icon className="size-4" /></div><div><p className="text-sm font-semibold text-neutral-950">{label}</p><p className="text-xs leading-5 text-neutral-500">{description}</p></div></div>
      <Switch checked={checked} onCheckedChange={onCheckedChange} aria-label={label} />
    </div>
  );
}

function PreviewFrame({ title, src, alt }: { title: string; src: string; alt: string }) {
  return (
    <figure className="overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50">
      <figcaption className="border-b border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-500">{title}</figcaption>
      <div className="grid min-h-64 place-items-center bg-[linear-gradient(45deg,#f4f4f5_25%,transparent_25%),linear-gradient(-45deg,#f4f4f5_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#f4f4f5_75%),linear-gradient(-45deg,transparent_75%,#f4f4f5_75%)] bg-[length:20px_20px] bg-[position:0_0,0_10px,10px_-10px,-10px_0]">
        <img src={src} alt={alt} className="max-h-[360px] w-full object-contain" />
      </div>
    </figure>
  );
}

function EmptyState({ icon: Icon, title, description }: { icon: ElementType; title: string; description: string }) {
  return (
    <div className="grid min-h-36 place-items-center rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-5 text-center">
      <div>
        <Icon className="mx-auto size-9 text-neutral-300" />
        <p className="mt-2 text-sm font-semibold text-neutral-700">{title}</p>
        <p className="mt-1 text-xs text-neutral-500">{description}</p>
      </div>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-neutral-200 bg-white p-3"><p className="text-xs font-medium text-neutral-500">{label}</p><p className="mt-1 truncate text-sm font-semibold text-neutral-950">{value}</p></div>;
}

function queueDetail(entry: QueueEntry) {
  const dimensions = entry.sourceWidth && entry.sourceHeight ? `${entry.sourceWidth} x ${entry.sourceHeight}` : entry.original || "Ready";
  return [dimensions, entry.sourceLabel].filter(Boolean).join(" · ");
}

function presetSizeLabel(preset: any) {
  const settings = preset.settings || {};
  const targetSize = settings.targetSize;
  if (targetSize?.enabled) return `${targetSize.value} ${targetSize.unit} target`;
  const width = Number(settings.width);
  const height = Number(settings.height);
  if (Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0) return `${width} x ${height}`;
  if (Number.isFinite(width) && width > 0) return `${width}px wide`;
  if (Number.isFinite(height) && height > 0) return `${height}px tall`;
  return "Custom";
}

function formatResizeMode(mode: ResizeMode) {
  if (mode === "fill") return "Fill";
  if (mode === "stretch") return "Exact Size";
  return "Fit";
}

function formatLabel(format: OutputFormat) {
  if (format === "image/jpeg") return "JPG";
  if (format === "image/png") return "PNG";
  if (format === "image/webp") return "WebP";
  return "Original";
}

function formatDuration(ms: number) {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(seconds >= 10 ? 0 : 1)} s`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ${Math.round(seconds % 60)}s`;
}

async function readImageDimensions(file: File) {
  if ("createImageBitmap" in window) {
    try {
      const image = await createImageBitmap(file, { imageOrientation: "from-image" });
      const dimensions = { width: image.width, height: image.height };
      image.close();
      return dimensions;
    } catch {
      // Fall back to an HTMLImageElement below.
    }
  }

  return new Promise<{ width: number; height: number }>((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: image.naturalWidth || image.width, height: image.naturalHeight || image.height });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Cannot read image dimensions."));
    };
    image.src = url;
  });
}
