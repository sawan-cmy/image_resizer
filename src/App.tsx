import { AnimatePresence, motion } from "framer-motion";
import {
  Archive,
  ArrowDownToLine,
  BadgeCheck,
  Brush,
  CheckCircle2,
  ChevronRight,
  Download,
  Eraser,
  FileArchive,
  FileImage,
  FileText,
  Image as ImageIcon,
  Images,
  Loader2,
  Maximize2,
  Menu,
  MonitorUp,
  PauseCircle,
  Play,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  WandSparkles,
  XCircle,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactCompareImage from "react-compare-image";
import { useDropzone } from "react-dropzone";
import { Toaster, toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  MAX_DIMENSION,
  MAX_FILES,
  createDownloadBlob,
  formatBytes,
  isAbortError,
  makeOutputName,
  processBatch,
} from "@/lib/processing.js";

type QueueStatus = "queued" | "busy" | "done" | "error";
type ResizeMode = "fit" | "fill" | "stretch";
type OutputType = "zip" | "pdf" | "both";
type OutputFormat = "original" | "image/jpeg" | "image/png" | "image/webp";
type EnhancePreset = "auto" | "document" | "photo" | "denoise";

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
};

const presetLabels: Record<EnhancePreset, string> = {
  auto: "Auto Enhance",
  document: "Document Clean",
  photo: "Photo Sharpen",
  denoise: "Soft Denoise",
};

const modeCopy: Record<ResizeMode, string> = {
  fit: "Preserve aspect inside the requested canvas.",
  fill: "Crop to fill the requested canvas.",
  stretch: "Force the exact width and height.",
};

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
};

const navItems = [
  { label: "Queue", icon: Images },
  { label: "Preview", icon: MonitorUp },
  { label: "Settings", icon: Settings2 },
  { label: "Export", icon: Archive },
];

export default function App() {
  const [entries, setEntries] = useState<QueueEntry[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [options, setOptions] = useState<ProcessingOptions>(initialOptions);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressText, setProgressText] = useState("");
  const [download, setDownload] = useState<DownloadState | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const selectedEntry = entries.find((entry) => entry.id === selectedId) ?? entries[0] ?? null;
  const totalInputSize = useMemo(() => entries.reduce((total, entry) => total + entry.file.size, 0), [entries]);
  const completedCount = entries.filter((entry) => entry.status === "done").length;
  const failedCount = entries.filter((entry) => entry.status === "error").length;
  const enhanceWarningVisible = options.enhanceEnabled && entries.length >= 10;

  const revokeDownload = useCallback(() => {
    setDownload((current) => {
      if (current?.url) URL.revokeObjectURL(current.url);
      return null;
    });
  }, []);

  const resetDownload = useCallback(() => {
    revokeDownload();
    setProgress(0);
    setProgressText("");
  }, [revokeDownload]);
  const addFiles = useCallback(
    (files: File[]) => {
      if (busy) return;
      const imageFiles = files.filter((file) => file.type.startsWith("image/"));
      const room = MAX_FILES - entries.length;
      const accepted = imageFiles.slice(0, Math.max(0, room));
      const skipped = files.length - accepted.length;

      if (!accepted.length) {
        toast.error(room <= 0 ? "Queue is full" : "No supported images found");
        return;
      }

      const next = accepted.map((file) => ({
        id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
        file,
        previewUrl: URL.createObjectURL(file),
        original: "Queued",
        output: "-",
        status: "queued" as QueueStatus,
        message: "Queued",
      }));

      setEntries((current) => [...current, ...next]);
      setSelectedId((current) => current ?? next[0]?.id ?? null);
      resetDownload();
      toast.success(`Added ${accepted.length} image${accepted.length === 1 ? "" : "s"}${skipped ? `, skipped ${skipped}` : ""}`);
    },
    [busy, entries.length, resetDownload]
  );

  const onDrop = useCallback((acceptedFiles: File[]) => addFiles(acceptedFiles), [addFiles]);
  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    accept: { "image/*": [] },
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

  useEffect(() => {
    return () => {
      entries.forEach((entry) => {
        URL.revokeObjectURL(entry.previewUrl);
        if (entry.outputUrl) URL.revokeObjectURL(entry.outputUrl);
      });
      if (download?.url) URL.revokeObjectURL(download.url);
    };
  }, [entries, download]);

  function updateOption<K extends keyof ProcessingOptions>(key: K, value: ProcessingOptions[K]) {
    setOptions((current) => ({ ...current, [key]: value }));
    resetDownload();
  }

  async function runBatch() {
    if (busy) return;
    if (!entries.length) {
      toast.error("Add images before exporting.");
      return;
    }
    if (!options.width && !options.height) {
      toast.error("Set width, height, or both.");
      return;
    }
    if (options.enhanceEnabled && entries.length > 50) {
      const confirmed = window.confirm("Enhancement may slow down large batches. Continue processing this batch in Enhance Mode?");
      if (!confirmed) return;
    }

    const controller = new AbortController();
    const results: Array<{ name: string; bytes: Uint8Array; lastModified: number }> = [];
    const pdfResults: Array<{ bytes: Uint8Array; width: number; height: number }> = [];
    abortControllerRef.current = controller;
    setBusy(true);
    setProgress(0);
    setProgressText(`Processing 0 / ${entries.length} images`);
    revokeDownload();
    setEntries((current) =>
      current.map((entry) => {
        if (entry.outputUrl) URL.revokeObjectURL(entry.outputUrl);
        return { ...entry, outputUrl: undefined, original: "Queued", output: "-", status: "queued", message: "Queued", bytes: undefined, mime: undefined };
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
            setProgressText(`Processing ${index + 1} / ${total} images`);
            return;
          }
          if (stage === "done") {
            const name = makeOutputName(entry.file.name, result.mime, options.suffix, results);
            const outputBlob = new Blob([result.bytes], { type: result.mime });
            const outputUrl = URL.createObjectURL(outputBlob);
            results.push({ name, bytes: result.bytes, lastModified: entry.file.lastModified });
            if (options.outputType !== "zip") pdfResults.push({ bytes: result.pdfBytes, width: result.outWidth, height: result.outHeight });
            setEntries((current) =>
              current.map((row) => {
                if (row.id !== entry.id) return row;
                if (row.outputUrl) URL.revokeObjectURL(row.outputUrl);
                return {
                  ...row,
                  outputUrl,
                  original: `${result.sourceWidth}x${result.sourceHeight}`,
                  output: `${result.outWidth}x${result.outHeight}`,
                  status: "done",
                  message: formatBytes(result.bytes.byteLength),
                  bytes: result.bytes.byteLength,
                  mime: result.mime,
                };
              })
            );
          } else if (stage === "error") {
            setEntries((current) => current.map((row) => (row.id === entry.id ? { ...row, status: "error", message: error?.message || "Failed" } : row)));
          }
          setProgress((completed / total) * 100);
          setProgressText(`Processing ${completed} / ${total} images`);
        },
      });

      if (!results.length) throw new Error("No images were resized.");
      const output = await createDownloadBlob(results, pdfResults, options.outputType, options.suffix);
      const url = URL.createObjectURL(output.blob);
      setDownload({ url, name: output.name, label: output.label, size: output.blob.size });
      setProgress(100);
      setProgressText(`Processing ${entries.length} / ${entries.length} images`);
      toast.success(`Ready: ${results.length} image${results.length === 1 ? "" : "s"}`, { id: activeToast });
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

  const sidebar = <Sidebar total={entries.length} completed={completedCount} failed={failedCount} />;
  return (
    <TooltipProvider>
      <div className="min-h-screen text-neutral-950">
        <Toaster richColors position="top-right" />
        <div className="mx-auto flex min-h-screen w-full max-w-[1480px] gap-4 px-3 py-3 sm:px-4 lg:px-6">
          <aside className="hidden w-64 shrink-0 lg:block">{sidebar}</aside>
          <main className="min-w-0 flex-1">
            <Header onMenu={() => setSidebarOpen(true)} entries={entries.length} busy={busy} />
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_390px]">
              <div className="grid min-w-0 gap-4">
                <UploadPanel getRootProps={getRootProps} getInputProps={getInputProps} isDragActive={isDragActive} open={open} busy={busy} />
                <StatsRow entries={entries.length} completed={completedCount} failed={failedCount} inputSize={totalInputSize} outputSize={download?.size ?? 0} />
                <PreviewPanel entry={selectedEntry} busy={busy} />
                <QueuePanel entries={entries} selectedId={selectedEntry?.id ?? null} onSelect={setSelectedId} onClear={clearQueue} busy={busy} />
              </div>
              <SettingsPanel
                options={options}
                updateOption={updateOption}
                enhanceWarningVisible={enhanceWarningVisible}
                busy={busy}
                progress={progress}
                progressText={progressText}
                entriesCount={entries.length}
                download={download}
                onRun={runBatch}
                onCancel={cancelBatch}
              />
            </div>
          </main>
        </div>
        <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
          <SheetContent className="max-w-80 p-0">
            <SheetHeader className="sr-only"><SheetTitle>Navigation</SheetTitle><SheetDescription>Project sections and batch status.</SheetDescription></SheetHeader>
            {sidebar}
          </SheetContent>
        </Sheet>
      </div>
    </TooltipProvider>
  );
}

function Sidebar({ total, completed, failed }: { total: number; completed: number; failed: number }) {
  return (
    <div className="sticky top-3 flex h-[calc(100vh-1.5rem)] flex-col rounded-3xl border border-neutral-200 bg-white/80 p-4 shadow-sm backdrop-blur-xl">
      <div className="flex items-center gap-3 px-2 py-2">
        <div className="grid size-10 place-items-center rounded-2xl bg-neutral-950 text-white shadow-lg shadow-neutral-950/15"><Sparkles className="size-5" /></div>
        <div className="min-w-0"><p className="truncate text-sm font-semibold">Bulk Image Studio</p><p className="text-xs text-neutral-500">Local browser pipeline</p></div>
      </div>
      <nav className="mt-6 grid gap-1" aria-label="Primary">
        {navItems.map((item) => (
          <a key={item.label} href={`#${item.label.toLowerCase()}`} className="group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-950">
            <item.icon className="size-4" /><span>{item.label}</span><ChevronRight className="ml-auto size-4 opacity-0 transition-opacity group-hover:opacity-60" />
          </a>
        ))}
      </nav>
      <div className="mt-auto rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
        <div className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="size-4 text-emerald-600" />Vercel safe</div>
        <p className="mt-2 text-xs leading-5 text-neutral-500">All image operations run in your browser. No GPU models, no server processing, no uploads.</p>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-xl bg-white p-2 shadow-sm"><b className="block text-neutral-950">{total}</b><span className="text-neutral-500">Queued</span></div>
          <div className="rounded-xl bg-white p-2 shadow-sm"><b className="block text-emerald-600">{completed}</b><span className="text-neutral-500">Done</span></div>
          <div className="rounded-xl bg-white p-2 shadow-sm"><b className="block text-red-600">{failed}</b><span className="text-neutral-500">Failed</span></div>
        </div>
      </div>
    </div>
  );
}

function Header({ onMenu, entries, busy }: { onMenu: () => void; entries: number; busy: boolean }) {
  return (
    <header className="mb-4 flex flex-col gap-4 rounded-3xl border border-neutral-200 bg-white/75 p-4 shadow-sm backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" className="lg:hidden" onClick={onMenu} aria-label="Open navigation"><Menu /></Button>
        <div>
          <div className="flex flex-wrap items-center gap-2"><Badge variant="secondary" className="gap-1"><Zap className="size-3" />Fast Mode default</Badge>{busy ? <Badge variant="warning">Processing</Badge> : <Badge variant="success">Ready</Badge>}</div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Resize, enhance, and export images</h1>
          <p className="mt-1 text-sm text-neutral-500">Premium bulk workflow with exact custom dimensions, ZIP/PDF export, and optional browser-side enhancement.</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:w-64"><Metric label="Queue" value={String(entries)} /><Metric label="Mode" value={busy ? "Live" : "Idle"} /></div>
    </header>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-neutral-200 bg-white px-3 py-2 text-right shadow-sm"><p className="text-xs text-neutral-500">{label}</p><p className="text-lg font-semibold text-neutral-950">{value}</p></div>;
}

function UploadPanel({ getRootProps, getInputProps, isDragActive, open, busy }: any) {
  return (
    <motion.section id="queue" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-3xl border border-neutral-200 bg-white/80 p-3 shadow-sm backdrop-blur-xl">
      <div
        {...getRootProps({
          className: cn("group relative grid min-h-52 place-items-center overflow-hidden rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 p-6 text-center transition-all", isDragActive && "border-neutral-950 bg-white shadow-inner", busy && "pointer-events-none opacity-60"),
          role: "button",
          tabIndex: 0,
          "aria-label": "Upload images by dropping files or choosing images",
        })}
        onKeyDown={(event: React.KeyboardEvent) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(); } }}
      >
        <input {...getInputProps()} />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0,rgba(23,23,23,0.08),transparent_22rem)]" />
        <div className="relative mx-auto max-w-lg">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-neutral-950 text-white shadow-xl shadow-neutral-950/20 transition-transform group-hover:scale-105"><UploadCloud className="size-7" /></div>
          <h2 className="mt-5 text-xl font-semibold tracking-tight">Drop images to start a batch</h2>
          <p className="mt-2 text-sm leading-6 text-neutral-500">JPG, PNG, WebP and other browser-readable images. Up to {MAX_FILES} files, processed locally.</p>
          <div className="mt-5 flex flex-col items-center justify-center gap-2 sm:flex-row"><Button type="button" variant="premium" onClick={open}><FileImage />Choose images</Button><Button type="button" variant="secondary" onClick={open}><Images />Add more</Button></div>
        </div>
      </div>
    </motion.section>
  );
}
function StatsRow({ entries, completed, failed, inputSize, outputSize }: { entries: number; completed: number; failed: number; inputSize: number; outputSize: number }) {
  const stats = [
    { label: "Images", value: entries, icon: Images },
    { label: "Completed", value: completed, icon: BadgeCheck },
    { label: "Failed", value: failed, icon: XCircle },
    { label: "Input", value: formatBytes(inputSize), icon: ArrowDownToLine },
    { label: "Output", value: formatBytes(outputSize), icon: Download },
  ];
  return (
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" aria-label="Batch metrics">
      {stats.map((stat) => <Card key={stat.label} className="p-4"><div className="flex items-center justify-between gap-3"><div><p className="text-xs font-medium text-neutral-500">{stat.label}</p><p className="mt-1 truncate text-xl font-semibold text-neutral-950">{stat.value}</p></div><div className="grid size-9 place-items-center rounded-xl bg-neutral-100 text-neutral-600"><stat.icon className="size-4" /></div></div></Card>)}
    </section>
  );
}

function PreviewPanel({ entry, busy }: { entry: QueueEntry | null; busy: boolean }) {
  return (
    <Card id="preview" className="overflow-hidden">
      <CardHeader className="flex-row items-start justify-between gap-4">
        <div><CardTitle className="flex items-center gap-2"><ImageIcon className="size-4" />Preview</CardTitle><CardDescription>{entry ? entry.file.name : "Select or upload an image to preview the result."}</CardDescription></div>
        {entry?.status === "done" ? <Badge variant="success">Processed</Badge> : busy ? <Badge variant="warning">Working</Badge> : <Badge variant="secondary">Waiting</Badge>}
      </CardHeader>
      <CardContent>
        {!entry ? (
          <div className="grid min-h-72 place-items-center rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 text-center"><div><ImageIcon className="mx-auto size-10 text-neutral-300" /><p className="mt-3 text-sm font-medium text-neutral-600">No preview yet</p><p className="mt-1 text-xs text-neutral-400">Drop an image to inspect it here.</p></div></div>
        ) : entry.outputUrl ? (
          <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-[linear-gradient(45deg,#f4f4f5_25%,transparent_25%),linear-gradient(-45deg,#f4f4f5_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#f4f4f5_75%),linear-gradient(-45deg,transparent_75%,#f4f4f5_75%)] bg-[length:20px_20px] bg-[position:0_0,0_10px,10px_-10px,-10px_0]"><ReactCompareImage leftImage={entry.previewUrl} rightImage={entry.outputUrl} sliderLineColor="#171717" handleSize={38} /></div>
        ) : busy ? (
          <div className="grid gap-3"><Skeleton className="h-72" /><Skeleton className="h-4 w-2/3" /></div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50"><img src={entry.previewUrl} alt={`Preview of ${entry.file.name}`} className="max-h-[420px] w-full object-contain" /></div>
        )}
      </CardContent>
    </Card>
  );
}

function QueuePanel({ entries, selectedId, onSelect, onClear, busy }: { entries: QueueEntry[]; selectedId: string | null; onSelect: (id: string) => void; onClear: () => void; busy: boolean }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-row items-center justify-between gap-4">
        <div><CardTitle>Image queue</CardTitle><CardDescription>Track original size, output size, and per-file status.</CardDescription></div>
        <Button variant="secondary" size="sm" onClick={onClear} disabled={busy || !entries.length}><Trash2 />Clear</Button>
      </CardHeader>
      <CardContent>
        {!entries.length ? (
          <div className="grid min-h-40 place-items-center rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 text-center"><div><FileArchive className="mx-auto size-9 text-neutral-300" /><p className="mt-2 text-sm font-medium text-neutral-600">Queue is empty</p><p className="mt-1 text-xs text-neutral-400">Add images to unlock export controls.</p></div></div>
        ) : (
          <ScrollArea className="max-h-[420px] pr-3">
            <div className="grid gap-2">
              <AnimatePresence initial={false}>
                {entries.map((entry) => (
                  <motion.button key={entry.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} type="button" onClick={() => onSelect(entry.id)} className={cn("grid w-full grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border p-2 text-left transition-all hover:bg-neutral-50", selectedId === entry.id ? "border-neutral-950 bg-white shadow-sm" : "border-neutral-200 bg-white")}>
                    <img src={entry.previewUrl} alt="" className="size-11 rounded-xl object-cover" />
                    <div className="min-w-0"><p className="truncate text-sm font-semibold text-neutral-900">{entry.file.name}</p><p className="mt-0.5 truncate text-xs text-neutral-500">{entry.original} ? {entry.output} · {formatBytes(entry.file.size)}</p></div>
                    <StatusBadge entry={entry} />
                  </motion.button>
                ))}
              </AnimatePresence>
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}

function StatusBadge({ entry }: { entry: QueueEntry }) {
  if (entry.status === "done") return <Badge variant="success" className="gap-1"><CheckCircle2 className="size-3" />{entry.message}</Badge>;
  if (entry.status === "error") return <Badge variant="destructive" className="max-w-40 truncate">{entry.message}</Badge>;
  if (entry.status === "busy") return <Badge variant="warning" className="gap-1"><Loader2 className="size-3 animate-spin" />{entry.message}</Badge>;
  return <Badge variant="secondary">Queued</Badge>;
}
function SettingsPanel(props: {
  options: ProcessingOptions;
  updateOption: <K extends keyof ProcessingOptions>(key: K, value: ProcessingOptions[K]) => void;
  enhanceWarningVisible: boolean;
  busy: boolean;
  progress: number;
  progressText: string;
  entriesCount: number;
  download: DownloadState | null;
  onRun: () => void;
  onCancel: () => void;
}) {
  const { options, updateOption, enhanceWarningVisible, busy, progress, progressText, entriesCount, download, onRun, onCancel } = props;
  return (
    <aside id="settings" className="xl:sticky xl:top-3 xl:h-[calc(100vh-1.5rem)]">
      <Card className="flex h-full flex-col overflow-hidden">
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div><CardTitle className="flex items-center gap-2"><Settings2 className="size-4" />Controls</CardTitle><CardDescription>Exact sizing, enhancement, compression, and export.</CardDescription></div>
            <Badge variant={options.enhanceEnabled ? "warning" : "success"}>{options.enhanceEnabled ? "Enhance" : "Fast"}</Badge>
          </div>
        </CardHeader>
        <CardContent className="min-h-0 flex-1 overflow-auto">
          <Tabs defaultValue="resize">
            <TabsList className="grid w-full grid-cols-3"><TabsTrigger value="resize">Resize</TabsTrigger><TabsTrigger value="enhance">Enhance</TabsTrigger><TabsTrigger value="export">Export</TabsTrigger></TabsList>
            <TabsContent value="resize" className="grid gap-5">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Width"><Input type="number" min={1} max={MAX_DIMENSION} value={options.width ?? ""} onChange={(event) => updateOption("width", event.target.value ? Number(event.target.value) : null)} /></Field>
                <Field label="Height"><Input type="number" min={1} max={MAX_DIMENSION} value={options.height ?? ""} onChange={(event) => updateOption("height", event.target.value ? Number(event.target.value) : null)} /></Field>
              </div>
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-2">
                {(["fit", "fill", "stretch"] as ResizeMode[]).map((mode) => (
                  <button key={mode} type="button" onClick={() => updateOption("mode", mode)} className={cn("mb-1 flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition-colors last:mb-0", options.mode === mode ? "bg-white text-neutral-950 shadow-sm" : "text-neutral-600 hover:bg-white/70")}>
                    <span><b className="capitalize">{mode}</b><span className="mt-0.5 block text-xs text-neutral-500">{modeCopy[mode]}</span></span>
                    {options.mode === mode && <CheckCircle2 className="size-4" />}
                  </button>
                ))}
              </div>
              <ToggleRow icon={Maximize2} label="Allow upscale" description="Permit output larger than the source image." checked={options.allowUpscale} onCheckedChange={(checked) => updateOption("allowUpscale", checked)} />
            </TabsContent>

            <TabsContent value="enhance" className="grid gap-5">
              <ToggleRow icon={WandSparkles} label="Enhance images" description="Run lightweight Canvas enhancement before export." checked={options.enhanceEnabled} onCheckedChange={(checked) => updateOption("enhanceEnabled", checked)} />
              <Field label="Preset">
                <Select value={options.enhancePreset} onValueChange={(value) => updateOption("enhancePreset", value as EnhancePreset)} disabled={!options.enhanceEnabled}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{Object.entries(presetLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              {enhanceWarningVisible && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Enhancement may slow down large batches. For fastest export, use Fast Mode.</div>}
              <div className="grid grid-cols-2 gap-3"><InfoPill icon={Sparkles} label="Auto contrast" /><InfoPill icon={Brush} label="Sharpen" /><InfoPill icon={Eraser} label="Denoise" /><InfoPill icon={FileText} label="Document clean" /></div>
            </TabsContent>

            <TabsContent value="export" className="grid gap-5">
              <Field label="Format"><Select value={options.format} onValueChange={(value) => updateOption("format", value as OutputFormat)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="original">Original</SelectItem><SelectItem value="image/jpeg">JPG</SelectItem><SelectItem value="image/png">PNG</SelectItem><SelectItem value="image/webp">WebP</SelectItem></SelectContent></Select></Field>
              <Field label="Download as"><Select value={options.outputType} onValueChange={(value) => updateOption("outputType", value as OutputType)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="zip">ZIP images</SelectItem><SelectItem value="pdf">PDF</SelectItem><SelectItem value="both">ZIP + PDF</SelectItem></SelectContent></Select></Field>
              <Field label={`Quality ${Math.round(options.quality * 100)}%`}><Slider value={[Math.round(options.quality * 100)]} min={45} max={100} step={1} onValueChange={([value]) => updateOption("quality", value / 100)} /></Field>
              <div className="grid grid-cols-[1fr_74px] gap-3"><Field label="Filename suffix"><Input value={options.suffix} maxLength={32} onChange={(event) => updateOption("suffix", event.target.value.replace(/[\\/:*?"<>|]+/g, "-"))} /></Field><Field label="BG"><Input type="color" value={options.background} onChange={(event) => updateOption("background", event.target.value)} className="p-1" /></Field></div>
            </TabsContent>
          </Tabs>
        </CardContent>

        <div id="export" className="sticky bottom-0 mt-auto border-t border-neutral-200 bg-white/95 p-5 backdrop-blur">
          <div className="mb-4 grid gap-2">
            <div className="flex items-center justify-between text-xs text-neutral-500"><span>{progressText || `${entriesCount} image${entriesCount === 1 ? "" : "s"} queued`}</span><span>{Math.round(progress)}%</span></div>
            <Progress value={progress} />
          </div>
          <div className="grid gap-2">
            {busy ? <Button variant="destructive" size="lg" onClick={onCancel}><PauseCircle />Cancel batch</Button> : <Button variant="premium" size="lg" onClick={onRun} disabled={!entriesCount}><Play />Run batch</Button>}
            <Button asChild variant={download ? "default" : "secondary"} size="lg" className={!download ? "pointer-events-none opacity-50" : ""}>
              <a href={download?.url ?? "#"} download={download?.name ?? "resized-images.zip"} aria-disabled={!download}><Download />{download ? `${download.label} · ${formatBytes(download.size)}` : "Export not ready"}</a>
            </Button>
          </div>
        </div>
      </Card>
    </aside>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="grid gap-2 text-sm font-medium text-neutral-700"><span>{label}</span>{children}</label>;
}

function ToggleRow({ icon: Icon, label, description, checked, onCheckedChange }: { icon: React.ElementType; label: string; description: string; checked: boolean; onCheckedChange: (checked: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-3">
      <div className="flex items-center gap-3"><div className="grid size-10 place-items-center rounded-xl bg-neutral-100 text-neutral-600"><Icon className="size-4" /></div><div><p className="text-sm font-semibold text-neutral-950">{label}</p><p className="text-xs leading-5 text-neutral-500">{description}</p></div></div>
      <Switch checked={checked} onCheckedChange={onCheckedChange} aria-label={label} />
    </div>
  );
}

function InfoPill({ icon: Icon, label }: { icon: React.ElementType; label: string }) {
  return <Tooltip><TooltipTrigger asChild><div className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-semibold text-neutral-600"><Icon className="size-4" />{label}</div></TooltipTrigger><TooltipContent>{label}</TooltipContent></Tooltip>;
}
