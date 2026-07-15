export const MAX_FILES = 200;
export const MAX_DIMENSION = 12000;
export const LARGE_DIMENSION_WARNING = 4096;
export const MAX_CANVAS_PIXELS = 60000000;
export const MAX_ENHANCE_PIXELS = 24000000;
const SUPPORTED_ORIGINAL_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
export const MAX_PDF_PAGES = 100;
export const MIN_TARGET_QUALITY = 0.45;
const TARGET_COMPRESS_TYPES = new Set(["image/jpeg", "image/webp"]);

export const RESIZE_PRESETS = [
  {
    id: "instagram-square",
    label: "Instagram Square",
    description: "1080 x 1080 for feed posts and square crops.",
    settings: { width: 1080, height: 1080, mode: "fill", format: "image/jpeg", quality: 0.86 }
  },
  {
    id: "instagram-portrait",
    label: "Instagram Portrait",
    description: "1080 x 1350 vertical feed image.",
    settings: { width: 1080, height: 1350, mode: "fill", format: "image/jpeg", quality: 0.86 }
  },
  {
    id: "youtube-thumbnail",
    label: "YouTube Thumbnail",
    description: "1280 x 720 wide thumbnail.",
    settings: { width: 1280, height: 720, mode: "fill", format: "image/jpeg", quality: 0.88 }
  },
  {
    id: "website-hero",
    label: "Website Hero",
    description: "1920 x 1080 web hero asset.",
    settings: { width: 1920, height: 1080, mode: "fill", format: "image/webp", quality: 0.82 }
  },
  {
    id: "blog-og",
    label: "Blog / OG Image",
    description: "1200 x 630 social preview image.",
    settings: { width: 1200, height: 630, mode: "fill", format: "image/jpeg", quality: 0.86 }
  },
  {
    id: "profile-photo",
    label: "Profile Photo",
    description: "800 x 800 avatar or headshot.",
    settings: { width: 800, height: 800, mode: "fill", format: "image/jpeg", quality: 0.88 }
  },
  {
    id: "lawyer-website-photo",
    label: "Lawyer Website Photo",
    description: "1200 x 1500 portrait for professional sites.",
    settings: { width: 1200, height: 1500, mode: "fill", format: "image/jpeg", quality: 0.88 }
  },
  {
    id: "document-upload",
    label: "Document Upload",
    description: "Small WebP/JPG-friendly file for forms and portals.",
    settings: {
      width: 1600,
      height: null,
      mode: "fit",
      format: "image/webp",
      quality: 0.76,
      background: "#ffffff",
      targetSize: { enabled: true, value: 500, unit: "KB" }
    }
  },
  {
    id: "custom",
    label: "Custom",
    description: "Keep the current editable settings.",
    settings: {}
  }
];

export const EXPORT_PROFILES = [
  {
    id: "website-optimized",
    label: "Website Optimized",
    description: "WebP around 80% for clean web delivery.",
    settings: { format: "image/webp", quality: 0.8, targetSize: { enabled: false, value: 500, unit: "KB" } }
  },
  {
    id: "maximum-quality",
    label: "Maximum Quality",
    description: "High-quality JPG/PNG output around 95%.",
    settings: { quality: 0.95, targetSize: { enabled: false, value: 500, unit: "KB" } }
  },
  {
    id: "smallest-size",
    label: "Smallest Size",
    description: "WebP with lower quality and a 200 KB target.",
    settings: { format: "image/webp", quality: 0.62, targetSize: { enabled: true, value: 200, unit: "KB" } }
  },
  {
    id: "document-pdf",
    label: "Document PDF",
    description: "White background and PDF-friendly JPG pages.",
    settings: { format: "image/jpeg", quality: 0.86, background: "#ffffff", outputType: "pdf", targetSize: { enabled: false, value: 500, unit: "KB" } }
  },
  {
    id: "form-upload",
    label: "Form Upload",
    description: "Small WebP/JPG output for upload portals.",
    settings: { format: "image/webp", quality: 0.72, background: "#ffffff", targetSize: { enabled: true, value: 500, unit: "KB" } }
  },
  {
    id: "transparent-png",
    label: "Transparent PNG",
    description: "PNG output with transparency preserved when possible.",
    settings: { format: "image/png", quality: 1, targetSize: { enabled: false, value: 500, unit: "KB" } }
  }
];

export const TARGET_SIZE_PRESETS = [
  { label: "100 KB", value: 100, unit: "KB" },
  { label: "200 KB", value: 200, unit: "KB" },
  { label: "500 KB", value: 500, unit: "KB" },
  { label: "1 MB", value: 1, unit: "MB" }
];

export const PDF_RENDER_QUALITIES = [
  { id: "low", label: "Low / 100 DPI", dpi: 100 },
  { id: "balanced", label: "Balanced / 150 DPI", dpi: 150 },
  { id: "high", label: "High / 200 DPI", dpi: 200 }
];

export const RENAME_TEMPLATES = [
  { id: "{original}-resized", label: "{original}-resized" },
  { id: "image-{number}", label: "image-{number}" },
  { id: "{date}-{number}", label: "{date}-{number}" },
  { id: "{original}-{width}x{height}", label: "{original}-{width}x{height}" },
  { id: "{prefix}{number}{suffix}", label: "custom prefix/suffix" },
  { id: "custom", label: "custom template" }
];

const STORAGE_KEYS = {
  presets: "bulk-image-studio.presets.v1",
  lastSettings: "bulk-image-studio.last-settings.v1",
  summaries: "bulk-image-studio.summaries.v1",
  preferences: "bulk-image-studio.preferences.v1"
};

export function applyResizePreset(options, presetId) {
  const preset = RESIZE_PRESETS.find((item) => item.id === presetId) || RESIZE_PRESETS.at(-1);
  return mergeSettings(options, preset?.settings || {});
}

export function applyExportProfile(options, profileId) {
  const profile = EXPORT_PROFILES.find((item) => item.id === profileId);
  if (!profile) return { ...options };
  const next = mergeSettings(options, profile.settings);
  if (profileId === "maximum-quality" && options.format !== "image/png") next.format = "image/jpeg";
  return next;
}

function mergeSettings(options, patch) {
  return {
    ...options,
    ...patch,
    targetSize: patch.targetSize ? { ...options.targetSize, ...patch.targetSize } : options.targetSize,
    nameTemplate: patch.nameTemplate || options.nameTemplate,
    customNameTemplate: patch.customNameTemplate || options.customNameTemplate
  };
}

export function parsePdfPageRange(input, pageCount, maxPages = MAX_PDF_PAGES) {
  const total = normalizePositiveInteger(pageCount, "PDF page count");
  const limit = Math.min(total, normalizePositiveInteger(maxPages, "Maximum PDF pages"));
  const text = String(input || "all").trim().toLowerCase();
  if (text === "all" || text === "*") return range(1, limit);
  if (text === "first") return [1];

  const pages = [];
  const seen = new Set();
  for (const rawPart of text.split(",")) {
    const part = rawPart.trim();
    if (!part) continue;
    const match = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw new Error(`Invalid PDF page range: ${input}`);
    const start = Number(match[1]);
    const end = Number(match[2] || match[1]);
    if (start < 1 || end < start || end > total) throw new Error(`PDF page range must stay within 1-${total}.`);
    for (let page = start; page <= end; page += 1) {
      if (seen.has(page)) continue;
      seen.add(page);
      pages.push(page);
      if (pages.length > limit) throw new Error(`PDF imports are limited to ${limit} pages at a time.`);
    }
  }
  if (!pages.length) throw new Error("Choose at least one PDF page.");
  return pages;
}

function range(start, end) {
  return Array.from({ length: Math.max(0, end - start + 1) }, (_, index) => start + index);
}

function normalizePositiveInteger(value, label) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1) throw new Error(`${label} must be a positive integer.`);
  return number;
}

export function targetSizeToBytes(targetSize) {
  if (!targetSize?.enabled) return null;
  const value = Number(targetSize.value);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * (targetSize.unit === "MB" ? 1024 * 1024 : 1024));
}

export async function findTargetQuality({ targetBytes, initialQuality = 0.82, minQuality = MIN_TARGET_QUALITY, attempts = 7, encode }) {
  if (typeof encode !== "function") throw new Error("A target-size encoder is required.");
  const target = Number(targetBytes);
  const ceiling = clampQuality(initialQuality);
  const floor = Math.min(ceiling, clampQuality(minQuality));
  if (!Number.isFinite(target) || target <= 0) {
    const blob = await encode(ceiling);
    return { blob, quality: ceiling, reached: true, warnings: [] };
  }

  const first = await encode(ceiling);
  if (first.size <= target) return { blob: first, quality: ceiling, reached: true, warnings: [] };

  const lowest = await encode(floor);
  if (lowest.size > target) {
    return {
      blob: lowest,
      quality: floor,
      reached: false,
      warnings: [`Could not reach ${formatBytes(target)} without dropping below ${Math.round(floor * 100)}% quality.`]
    };
  }

  let low = floor;
  let high = ceiling;
  let bestBlob = lowest;
  let bestQuality = floor;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const quality = (low + high) / 2;
    const blob = await encode(quality);
    if (blob.size <= target) {
      bestBlob = blob;
      bestQuality = quality;
      low = quality;
    } else {
      high = quality;
    }
  }
  return { blob: bestBlob, quality: bestQuality, reached: true, warnings: [] };
}

export async function compressCanvasToTarget(canvas, mime, options = {}) {
  const quality = clampQuality(options.quality ?? 0.82);
  const targetBytes = targetSizeToBytes(options.targetSize);
  if (!targetBytes || !TARGET_COMPRESS_TYPES.has(mime)) {
    const blob = await canvasToBlob(canvas, mime, quality);
    const warnings = targetBytes && !TARGET_COMPRESS_TYPES.has(mime) ? ["Target file size works with JPG/WebP. PNG exported normally."] : [];
    return { blob, quality, warnings, reachedTarget: !warnings.length };
  }
  const result = await findTargetQuality({
    targetBytes,
    initialQuality: quality,
    minQuality: options.minQuality ?? MIN_TARGET_QUALITY,
    encode: (nextQuality) => canvasToBlob(canvas, mime, nextQuality)
  });
  return { blob: result.blob, quality: result.quality, warnings: result.warnings, reachedTarget: result.reached };
}

function clampQuality(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0.82;
  return Math.min(1, Math.max(0.01, number));
}

export function generateOutputName(options) {
  const extension = extensionForMime(options.mime);
  const original = sanitizeFileNamePart(String(options.originalName || "image").replace(/\.[^.]+$/, "")) || "image";
  const existing = new Set((options.existing || []).map((entry) => String(entry.name || entry).toLowerCase()));
  const number = Math.max(1, Number(options.number) || 1);
  const width = Math.max(1, Math.round(Number(options.width) || 1));
  const height = Math.max(1, Math.round(Number(options.height) || 1));
  const date = formatDateToken(options.date || new Date());
  const prefix = sanitizeFileNamePart(options.prefix || "");
  const suffix = sanitizeFileNamePart(options.suffix || "");
  const template = options.template === "custom" ? options.customTemplate : options.template;
  const pattern = String(template || "{original}-{suffix}");
  const stem = sanitizeFileNamePart(
    pattern
      .replaceAll("{original}", original)
      .replaceAll("{number}", String(number).padStart(3, "0"))
      .replaceAll("{date}", date)
      .replaceAll("{width}", String(width))
      .replaceAll("{height}", String(height))
      .replaceAll("{prefix}", prefix)
      .replaceAll("{suffix}", suffix || "resized")
  )
    .replace(/-+\./g, ".")
    .replace(/^-+|-+$/g, "") || original;

  let candidate = `${stem}.${extension}`;
  if (!existing.has(candidate.toLowerCase())) return candidate;
  let index = 2;
  while (existing.has(`${stem}-${index}.${extension}`.toLowerCase())) index += 1;
  return `${stem}-${index}.${extension}`;
}

export function sanitizeFileNamePart(value) {
  return String(value || "")
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+|\.+$/g, "");
}

function formatDateToken(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return new Date().toISOString().slice(0, 10);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function calculateProcessingSummary(input) {
  const items = input?.items || [];
  const processed = items.filter((item) => item.status === "done");
  const failed = items.filter((item) => item.status === "error");
  const totalOriginalBytes = items.reduce((total, item) => total + (Number(item.originalBytes ?? item.fileSize) || 0), 0);
  const totalOutputBytes = processed.reduce((total, item) => total + (Number(item.outputBytes ?? item.bytes) || 0), 0);
  const totalSavedBytes = Math.max(0, totalOriginalBytes - totalOutputBytes);
  const reductionPercent = totalOriginalBytes ? Math.round((totalSavedBytes / totalOriginalBytes) * 1000) / 10 : 0;
  const startedAt = Number(input?.startedAt) || Date.now();
  const endedAt = Number(input?.endedAt) || Date.now();
  return {
    id: input?.id || `summary-${endedAt}`,
    createdAt: new Date(endedAt).toISOString(),
    processedCount: processed.length,
    failedCount: failed.length,
    totalOriginalBytes,
    totalOutputBytes,
    totalSavedBytes,
    reductionPercent,
    processingTimeMs: Math.max(0, endedAt - startedAt),
    outputType: input?.outputType || "zip",
    presetLabel: input?.presetLabel || "Custom",
    profileLabel: input?.profileLabel || "Custom",
    packageBytes: Number(input?.packageBytes) || totalOutputBytes,
    warnings: Array.from(new Set([...(input?.warnings || []), ...items.flatMap((item) => item.warnings || [])]))
  };
}

export function savePreset(name, settings) {
  const storage = getStorage();
  if (!storage) return null;
  const presets = listPresets();
  const preset = {
    id: `preset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: String(name || "Untitled preset").trim() || "Untitled preset",
    settings,
    createdAt: new Date().toISOString()
  };
  storage.setItem(STORAGE_KEYS.presets, JSON.stringify([preset, ...presets].slice(0, 40)));
  return preset;
}

export function loadPreset(id) {
  return listPresets().find((preset) => preset.id === id)?.settings || null;
}

export function deletePreset(id) {
  const storage = getStorage();
  if (!storage) return;
  storage.setItem(STORAGE_KEYS.presets, JSON.stringify(listPresets().filter((preset) => preset.id !== id)));
}

export function listPresets() {
  return readStorageArray(STORAGE_KEYS.presets);
}

export function getLastSettings() {
  return readStorageObject(STORAGE_KEYS.lastSettings);
}

export function saveLastSettings(settings) {
  const storage = getStorage();
  if (storage) storage.setItem(STORAGE_KEYS.lastSettings, JSON.stringify(settings));
}

export function getRecentSummaries() {
  return readStorageArray(STORAGE_KEYS.summaries);
}

export function saveProcessingSummary(summary) {
  const storage = getStorage();
  if (!storage || !summary) return;
  const next = [summary, ...getRecentSummaries().filter((item) => item.id !== summary.id)].slice(0, 10);
  storage.setItem(STORAGE_KEYS.summaries, JSON.stringify(next));
}

export function getUiPreferences() {
  return readStorageObject(STORAGE_KEYS.preferences);
}

export function saveUiPreferences(preferences) {
  const storage = getStorage();
  if (storage) storage.setItem(STORAGE_KEYS.preferences, JSON.stringify(preferences || {}));
}

function readStorageArray(key) {
  const value = readStorageObject(key);
  return Array.isArray(value) ? value : [];
}

function readStorageObject(key) {
  const storage = getStorage();
  if (!storage) return null;
  try {
    return JSON.parse(storage.getItem(key) || "null");
  } catch {
    return null;
  }
}

function getStorage() {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

const encoder = new TextEncoder();

export function computeResizePlan(sourceWidth, sourceHeight, options = {}) {
  const width = normalizePlanDimension(options.width, "Width");
  const height = normalizePlanDimension(options.height, "Height");
  if (!Number.isFinite(sourceWidth) || !Number.isFinite(sourceHeight) || sourceWidth < 1 || sourceHeight < 1) {
    throw new Error("Image has no readable size.");
  }
  if (!width && !height) throw new Error("Set width, height, or both.");

  const mode = options.mode || "fit";
  const exactMode = mode === "stretch" || mode === "exact";
  if ((mode === "fill" || exactMode) && (!width || !height)) {
    throw new Error("Fill, stretch, and exact resize need both width and height.");
  }

  if (exactMode) {
    return { outWidth: width, outHeight: height, dx: 0, dy: 0, drawWidth: width, drawHeight: height };
  }

  if (mode === "fill") {
    const scale = Math.max(width / sourceWidth, height / sourceHeight);
    const drawWidth = Math.max(width, Math.ceil(sourceWidth * scale));
    const drawHeight = Math.max(height, Math.ceil(sourceHeight * scale));
    return {
      outWidth: width,
      outHeight: height,
      dx: Math.round((width - drawWidth) / 2),
      dy: Math.round((height - drawHeight) / 2),
      drawWidth,
      drawHeight
    };
  }

  const scaleX = width ? width / sourceWidth : Infinity;
  const scaleY = height ? height / sourceHeight : Infinity;
  let scale = Math.min(scaleX, scaleY);
  if (!Number.isFinite(scale)) scale = 1;
  if (!options.allowUpscale) scale = Math.min(1, scale);

  const drawWidth = width ? Math.min(width, Math.max(1, Math.round(sourceWidth * scale))) : Math.max(1, Math.round(sourceWidth * scale));
  const drawHeight = height ? Math.min(height, Math.max(1, Math.round(sourceHeight * scale))) : Math.max(1, Math.round(sourceHeight * scale));
  const outWidth = width && height ? width : drawWidth;
  const outHeight = width && height ? height : drawHeight;
  return {
    outWidth,
    outHeight,
    dx: Math.round((outWidth - drawWidth) / 2),
    dy: Math.round((outHeight - drawHeight) / 2),
    drawWidth,
    drawHeight
  };
}

function normalizePlanDimension(value, label) {
  if (value == null) return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1 || number > MAX_DIMENSION) {
    throw new Error(`${label} must be 1-${MAX_DIMENSION}.`);
  }
  return number;
}

export function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 0xff];
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function createZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.bytes;
    if (nameBytes.length > 0xffff) throw new Error(`File name is too long: ${entry.name}`);
    if (data.byteLength > 0xffffffff || offset > 0xffffffff) {
      throw new Error("ZIP is too large for this simple exporter.");
    }

    const checksum = crc32(data);
    const stamp = dosDateTime(entry.lastModified || Date.now());
    const localHeader = buildLocalHeader(nameBytes, data.byteLength, checksum, stamp);
    const centralHeader = buildCentralHeader(nameBytes, data.byteLength, checksum, stamp, offset);

    localParts.push(localHeader, data);
    centralParts.push(centralHeader);
    offset += localHeader.byteLength + data.byteLength;
  }

  const centralOffset = offset;
  const centralSize = centralParts.reduce((total, part) => total + part.byteLength, 0);
  if (centralOffset > 0xffffffff || centralSize > 0xffffffff) {
    throw new Error("ZIP is too large for this simple exporter.");
  }

  const end = buildEndRecord(entries.length, centralSize, centralOffset);
  return new Blob([...localParts, ...centralParts, end], { type: "application/zip" });
}


export function createPdf(entries) {
  if (!entries.length) throw new Error("No images available for PDF export.");

  const normalized = entries.map((entry) => ({
    bytes: entry.bytes,
    width: normalizePdfDimension(entry.width),
    height: normalizePdfDimension(entry.height)
  }));
  const pageRefs = normalized.map((_, index) => `${3 + index * 3} 0 R`).join(" ");
  const objectCount = 2 + normalized.length * 3;
  const offsets = new Array(objectCount + 1);
  const parts = [];
  let byteLength = 0;

  const addPart = (part) => {
    parts.push(part);
    byteLength += typeof part === "string" ? encoder.encode(part).byteLength : part.byteLength;
  };
  const addObject = (id, body) => {
    offsets[id] = byteLength;
    addPart(`${id} 0 obj\n${body}\nendobj\n`);
  };
  const addStreamObject = (id, dict, bytes) => {
    const dictText = dict ? `${dict} ` : "";
    offsets[id] = byteLength;
    addPart(`${id} 0 obj\n<< ${dictText}/Length ${bytes.byteLength} >>\nstream\n`);
    addPart(bytes);
    addPart("\nendstream\nendobj\n");
  };

  addPart("%PDF-1.4\n");
  addObject(1, "<< /Type /Catalog /Pages 2 0 R >>");
  addObject(2, `<< /Type /Pages /Kids [${pageRefs}] /Count ${normalized.length} >>`);

  normalized.forEach((entry, index) => {
    const pageId = 3 + index * 3;
    const imageId = pageId + 1;
    const contentId = pageId + 2;
    const content = `q\n${entry.width} 0 0 ${entry.height} 0 0 cm\n/Im0 Do\nQ\n`;

    addObject(
      pageId,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${entry.width} ${entry.height}] /Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    addStreamObject(
      imageId,
      `/Type /XObject /Subtype /Image /Width ${entry.width} /Height ${entry.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,
      entry.bytes
    );
    addStreamObject(contentId, "", encoder.encode(content));
  });

  const xrefOffset = byteLength;
  let xref = `xref\n0 ${objectCount + 1}\n0000000000 65535 f \n`;
  for (let id = 1; id <= objectCount; id += 1) {
    xref += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${objectCount + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  addPart(xref);

  return new Blob(parts, { type: "application/pdf" });
}

function normalizePdfDimension(value) {
  return Math.max(1, Math.min(14400, Math.round(Number(value) || 1)));
}
export async function enhanceImage(fileOrCanvas, preset = "auto", options = {}) {
  throwIfAborted(options.signal);
  const canvas = isCanvasLike(fileOrCanvas) ? fileOrCanvas : await fileToCanvas(fileOrCanvas);
  validateCanvasSize(canvas.width, canvas.height);
  const workCanvas = createEnhancementCanvas(canvas);
  const context = workCanvas.getContext("2d", { willReadFrequently: true });
  let imageData = context.getImageData(0, 0, workCanvas.width, workCanvas.height);
  imageData = options.runner
    ? await options.runner.enhance(imageData, preset, options.signal)
    : enhanceImageData(imageData, preset);
  throwIfAborted(options.signal);
  context.putImageData(imageData, 0, 0);

  if (workCanvas !== canvas) {
    const target = canvas.getContext("2d");
    target.clearRect(0, 0, canvas.width, canvas.height);
    target.imageSmoothingEnabled = true;
    target.imageSmoothingQuality = "high";
    target.drawImage(workCanvas, 0, 0, canvas.width, canvas.height);
  }

  await yieldToBrowser(options.signal);
  return canvas;
}

export function enhanceImageData(imageData, preset = "auto") {
  if (preset === "document") {
    applyAutoContrast(imageData, 0.005);
    applyDocumentClean(imageData);
    return applySharpen(imageData, 0.18);
  }

  if (preset === "photo") {
    applyAutoContrast(imageData, 0.006);
    applyBrightnessContrast(imageData, { brightness: 3, contrast: 1.08, saturation: 1.08 });
    return applySharpen(imageData, 0.42);
  }

  if (preset === "denoise") {
    applyDenoise(imageData, 0.34);
    applyAutoContrast(imageData, 0.004);
    return applyBrightnessContrast(imageData, { brightness: 2, contrast: 1.03, saturation: 1.02 });
  }

  applyAutoContrast(imageData, 0.006);
  applyBrightnessContrast(imageData, { brightness: 4, contrast: 1.06, saturation: 1.07 });
  return applySharpen(imageData, 0.24);
}

export function applyAutoContrast(imageData, cutoff = 0.006) {
  const { data } = imageData;
  const histogram = new Uint32Array(256);
  let count = 0;

  for (let index = 0; index < data.length; index += 4) {
    if (data[index + 3] === 0) continue;
    const luma = (data[index] * 77 + data[index + 1] * 150 + data[index + 2] * 29) >> 8;
    histogram[luma] += 1;
    count += 1;
  }

  if (!count) return imageData;
  const lowTarget = Math.max(1, Math.floor(count * cutoff));
  const highTarget = Math.min(count, Math.max(lowTarget + 1, Math.ceil(count * (1 - cutoff))));
  let low = 0;
  let high = 255;
  let seen = 0;

  for (let value = 0; value < 256; value += 1) {
    seen += histogram[value];
    if (seen >= lowTarget) {
      low = value;
      break;
    }
  }

  seen = 0;
  for (let value = 0; value < 256; value += 1) {
    seen += histogram[value];
    if (seen >= highTarget) {
      high = value;
      break;
    }
  }

  if (high <= low) return imageData;
  const scale = 255 / (high - low);
  for (let index = 0; index < data.length; index += 4) {
    if (data[index + 3] === 0) continue;
    data[index] = clampByte((data[index] - low) * scale);
    data[index + 1] = clampByte((data[index + 1] - low) * scale);
    data[index + 2] = clampByte((data[index + 2] - low) * scale);
  }
  return imageData;
}

export function applyBrightnessContrast(imageData, options = {}) {
  const brightness = Number(options.brightness || 0);
  const contrast = Number(options.contrast || 1);
  const saturation = Number(options.saturation || 1);
  const { data } = imageData;

  for (let index = 0; index < data.length; index += 4) {
    if (data[index + 3] === 0) continue;
    let red = (data[index] - 128) * contrast + 128 + brightness;
    let green = (data[index + 1] - 128) * contrast + 128 + brightness;
    let blue = (data[index + 2] - 128) * contrast + 128 + brightness;

    if (saturation !== 1) {
      const luma = red * 0.299 + green * 0.587 + blue * 0.114;
      red = luma + (red - luma) * saturation;
      green = luma + (green - luma) * saturation;
      blue = luma + (blue - luma) * saturation;
    }

    data[index] = clampByte(red);
    data[index + 1] = clampByte(green);
    data[index + 2] = clampByte(blue);
  }
  return imageData;
}

export function applyDocumentClean(imageData) {
  const { data } = imageData;
  for (let index = 0; index < data.length; index += 4) {
    if (data[index + 3] === 0) continue;
    const luma = data[index] * 0.299 + data[index + 1] * 0.587 + data[index + 2] * 0.114;
    let value;
    if (luma > 222) value = 255;
    else if (luma < 82) value = luma * 0.48;
    else value = (luma - 128) * 1.58 + 136;
    const clean = clampByte(value);
    data[index] = clean;
    data[index + 1] = clean;
    data[index + 2] = clean;
  }
  return imageData;
}

export function applySharpen(imageData, amount = 0.35) {
  const { data, width, height } = imageData;
  if (width < 3 || height < 3 || amount <= 0) return imageData;
  const source = new Uint8ClampedArray(data);
  const centerWeight = 1 + amount * 4;

  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const offset = (y * width + x) * 4;
      if (source[offset + 3] === 0) continue;
      const top = offset - width * 4;
      const bottom = offset + width * 4;
      const left = offset - 4;
      const right = offset + 4;
      for (let channel = 0; channel < 3; channel += 1) {
        data[offset + channel] = clampByte(
          source[offset + channel] * centerWeight -
            (source[top + channel] + source[bottom + channel] + source[left + channel] + source[right + channel]) * amount
        );
      }
      data[offset + 3] = source[offset + 3];
    }
  }
  return imageData;
}

export function applyDenoise(imageData, mix = 0.32) {
  const { data, width, height } = imageData;
  if (width < 3 || height < 3 || mix <= 0) return imageData;
  const source = new Uint8ClampedArray(data);
  const keep = 1 - mix;

  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const offset = (y * width + x) * 4;
      if (source[offset + 3] === 0) continue;
      let red = 0;
      let green = 0;
      let blue = 0;
      let samples = 0;

      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const sample = ((y + dy) * width + x + dx) * 4;
          if (source[sample + 3] === 0) continue;
          red += source[sample];
          green += source[sample + 1];
          blue += source[sample + 2];
          samples += 1;
        }
      }

      if (!samples) continue;
      data[offset] = clampByte(source[offset] * keep + (red / samples) * mix);
      data[offset + 1] = clampByte(source[offset + 1] * keep + (green / samples) * mix);
      data[offset + 2] = clampByte(source[offset + 2] * keep + (blue / samples) * mix);
      data[offset + 3] = source[offset + 3];
    }
  }
  return imageData;
}

export async function processBatch(items, options) {
  const runner = options.enhanceEnabled ? createEnhanceRunner() : null;
  const processed = [];

  try {
    for (let index = 0; index < items.length; index += 1) {
      throwIfAborted(options.signal);
      const item = items[index];
      const file = item.file || item;
      options.onProgress?.({ stage: "processing", index, total: items.length, item, file, completed: index });

      try {
        const result = await resizeFile(file, { ...options, enhanceRunner: runner });
        processed.push({ item, file, result });
        options.onProgress?.({ stage: "done", index, total: items.length, item, file, result, completed: index + 1 });
      } catch (error) {
        if (isAbortError(error)) throw error;
        options.onProgress?.({ stage: "error", index, total: items.length, item, file, error, completed: index + 1 });
      }

      await yieldToBrowser(options.signal);
    }
    return processed;
  } finally {
    runner?.close();
  }
}

function createEnhanceRunner() {
  if (typeof Worker === "undefined") return null;
  let worker;
  try {
    worker = new Worker(new URL("../enhance-worker.js", import.meta.url), { type: "module" });
  } catch {
    return null;
  }

  let nextId = 1;
  let workerReady = false;
  let resolveReady;
  const ready = new Promise((resolve) => {
    resolveReady = resolve;
  });
  const pending = new Map();

  worker.onmessage = (event) => {
    const { id, type, width, height, buffer, error } = event.data || {};
    if (type === "ready") {
      workerReady = true;
      resolveReady(true);
      return;
    }

    const entry = pending.get(id);
    if (!entry) return;
    pending.delete(id);
    entry.cleanup();
    if (error) {
      entry.reject(new Error(error));
      return;
    }
    entry.resolve(new ImageData(new Uint8ClampedArray(buffer), width, height));
  };
  worker.onerror = () => {
    resolveReady(false);
    for (const [id, entry] of pending) {
      pending.delete(id);
      entry.cleanup();
      entry.reject(new Error("Enhancement worker failed."));
    }
    worker?.terminate();
    worker = null;
  };

  return {
    async enhance(imageData, preset, signal) {
      throwIfAborted(signal);
      const readyToUse = workerReady || (await waitForWorkerReady(ready, signal));
      throwIfAborted(signal);
      if (!worker || !readyToUse) return enhanceImageData(imageData, preset);
      return new Promise((resolve, reject) => {
        const id = nextId;
        nextId += 1;
        const onAbort = () => {
          pending.delete(id);
          reject(abortError());
        };
        const cleanup = () => signal?.removeEventListener("abort", onAbort);
        pending.set(id, { resolve, reject, cleanup });
        signal?.addEventListener("abort", onAbort, { once: true });
        worker.postMessage(
          { id, preset, width: imageData.width, height: imageData.height, buffer: imageData.data.buffer },
          [imageData.data.buffer]
        );
      });
    },
    close() {
      worker?.terminate();
      worker = null;
      pending.clear();
    }
  };
}
function waitForWorkerReady(ready, signal) {
  throwIfAborted(signal);
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => resolve(false), 1500);
    const onAbort = () => {
      clearTimeout(timeout);
      reject(abortError());
    };
    signal?.addEventListener("abort", onAbort, { once: true });
    ready.then((value) => {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", onAbort);
      resolve(value);
    });
  });
}
function createEnhancementCanvas(canvas) {
  const pixels = canvas.width * canvas.height;
  if (pixels <= MAX_ENHANCE_PIXELS) return canvas;
  const scale = Math.sqrt(MAX_ENHANCE_PIXELS / pixels);
  const workCanvas = document.createElement("canvas");
  workCanvas.width = Math.max(1, Math.floor(canvas.width * scale));
  workCanvas.height = Math.max(1, Math.floor(canvas.height * scale));
  const context = workCanvas.getContext("2d");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(canvas, 0, 0, workCanvas.width, workCanvas.height);
  return workCanvas;
}

async function fileToCanvas(file) {
  const image = await decodeImage(file);
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  validateCanvasSize(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d").drawImage(image, 0, 0);
  if (typeof image.close === "function") image.close();
  return canvas;
}

function validateCanvasSize(width, height) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
    throw new Error("Image has no readable size.");
  }
  // ponytail: Fixed browser-memory ceiling; the upgrade path is tiled export for oversized canvases.
  if (width * height > MAX_CANVAS_PIXELS) {
    throw new Error("Output canvas is too large for safe browser processing. Use smaller dimensions or split the batch.");
  }
}

function isCanvasLike(value) {
  return Boolean(value && typeof value.getContext === "function" && Number.isFinite(value.width) && Number.isFinite(value.height));
}

function clampByte(value) {
  if (value <= 0) return 0;
  if (value >= 255) return 255;
  return Math.round(value);
}

function throwIfAborted(signal) {
  if (signal?.aborted) throw abortError();
}

function abortError() {
  const error = new Error("Processing canceled.");
  error.name = "AbortError";
  return error;
}

export function isAbortError(error) {
  return error?.name === "AbortError";
}

function yieldToBrowser(signal) {
  throwIfAborted(signal);
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(abortError());
    const finish = () => {
      signal?.removeEventListener("abort", onAbort);
      try {
        throwIfAborted(signal);
        resolve();
      } catch (error) {
        reject(error);
      }
    };
    signal?.addEventListener("abort", onAbort, { once: true });
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(finish);
    else setTimeout(finish, 0);
  });
}
export async function resizeFile(file, options) {
  throwIfAborted(options.signal);
  const image = await decodeImage(file);
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  const plan = computeResizePlan(sourceWidth, sourceHeight, options);
  const mime = resolveMime(file.type, options.format);
  validateCanvasSize(plan.outWidth, plan.outHeight);
  const canvas = document.createElement("canvas");
  canvas.width = plan.outWidth;
  canvas.height = plan.outHeight;

  const context = canvas.getContext("2d", { alpha: mime === "image/png" || mime === "image/webp" });
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";

  if (mime === "image/jpeg") {
    context.fillStyle = options.background;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }

  context.drawImage(image, plan.dx, plan.dy, plan.drawWidth, plan.drawHeight);
  if (typeof image.close === "function") image.close();

  if (options.enhanceEnabled) {
    await enhanceImage(canvas, options.enhancePreset, { runner: options.enhanceRunner, signal: options.signal });
  }

  throwIfAborted(options.signal);
  const encoded = await compressCanvasToTarget(canvas, mime, options);
  const pdfEncoded = options.outputType === "zip" ? null : await canvasToPdfJpegBlob(canvas, options.background, encoded.quality, options);
  const warnings = [...encoded.warnings, ...(pdfEncoded?.warnings || [])];
  return {
    bytes: new Uint8Array(await encoded.blob.arrayBuffer()),
    pdfBytes: pdfEncoded ? new Uint8Array(await pdfEncoded.blob.arrayBuffer()) : null,
    mime,
    sourceWidth,
    sourceHeight,
    outWidth: plan.outWidth,
    outHeight: plan.outHeight,
    quality: encoded.quality,
    warnings
  };
}
export async function createDownloadBlob(imageEntries, pdfEntries, outputType, suffix) {
  if (outputType === "pdf") {
    return {
      blob: createPdf(pdfEntries),
      name: `${suffix || "resized"}-images.pdf`,
      label: "Download PDF"
    };
  }

  const entries = [...imageEntries];
  if (outputType === "both") {
    const pdfBlob = createPdf(pdfEntries);
    entries.push({
      name: `${suffix || "resized"}-images.pdf`,
      bytes: new Uint8Array(await pdfBlob.arrayBuffer()),
      lastModified: Date.now()
    });
  }

  const blob = createZip(entries);
  return { blob, name: "resized-images.zip", label: outputType === "both" ? "Download ZIP + PDF" : "Download ZIP" };
}
async function decodeImage(file) {
  if ("createImageBitmap" in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      return await loadImageElement(file);
    }
  }
  return await loadImageElement(file);
}

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Cannot read image."));
    };
    image.src = url;
  });
}

function canvasToPdfJpegBlob(canvas, background, quality, options = {}) {
  const pdfCanvas = document.createElement("canvas");
  pdfCanvas.width = canvas.width;
  pdfCanvas.height = canvas.height;
  const context = pdfCanvas.getContext("2d", { alpha: false });
  context.fillStyle = background || "#ffffff";
  context.fillRect(0, 0, pdfCanvas.width, pdfCanvas.height);
  context.drawImage(canvas, 0, 0);
  return compressCanvasToTarget(pdfCanvas, "image/jpeg", { ...options, quality });
}
function canvasToBlob(canvas, mime, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Cannot export image."));
      },
      mime,
      quality
    );
  });
}

function resolveMime(sourceType, selectedType) {
  if (selectedType !== "original") return selectedType;
  return SUPPORTED_ORIGINAL_TYPES.has(sourceType) ? sourceType : "image/jpeg";
}

export function makeOutputName(originalName, mime, namingOrSuffix, existing = [], context = {}) {
  if (namingOrSuffix && typeof namingOrSuffix === "object") {
    return generateOutputName({
      originalName,
      mime,
      existing,
      template: namingOrSuffix.nameTemplate,
      customTemplate: namingOrSuffix.customNameTemplate,
      prefix: namingOrSuffix.namePrefix,
      suffix: namingOrSuffix.suffix,
      number: Number(namingOrSuffix.startNumber || 1) + Number(context.index || 0),
      width: context.width,
      height: context.height,
      date: context.date
    });
  }

  return generateOutputName({
    originalName,
    mime,
    existing,
    template: "{original}-{suffix}",
    suffix: namingOrSuffix || "resized",
    number: Number(context.index || 0) + 1,
    width: context.width,
    height: context.height,
    date: context.date
  });
}

function extensionForMime(mime) {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "jpg";
}

export function formatBytes(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** index;
  return `${value >= 10 || index === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[index]}`;
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let crc = n;
    for (let k = 0; k < 8; k += 1) {
      crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
    table[n] = crc >>> 0;
  }
  return table;
})();

function buildLocalHeader(nameBytes, size, checksum, stamp) {
  const header = new Uint8Array(30 + nameBytes.length);
  writeU32(header, 0, 0x04034b50);
  writeU16(header, 4, 20);
  writeU16(header, 6, 0x0800);
  writeU16(header, 8, 0);
  writeU16(header, 10, stamp.time);
  writeU16(header, 12, stamp.date);
  writeU32(header, 14, checksum);
  writeU32(header, 18, size);
  writeU32(header, 22, size);
  writeU16(header, 26, nameBytes.length);
  writeU16(header, 28, 0);
  header.set(nameBytes, 30);
  return header;
}

function buildCentralHeader(nameBytes, size, checksum, stamp, offset) {
  const header = new Uint8Array(46 + nameBytes.length);
  writeU32(header, 0, 0x02014b50);
  writeU16(header, 4, 20);
  writeU16(header, 6, 20);
  writeU16(header, 8, 0x0800);
  writeU16(header, 10, 0);
  writeU16(header, 12, stamp.time);
  writeU16(header, 14, stamp.date);
  writeU32(header, 16, checksum);
  writeU32(header, 20, size);
  writeU32(header, 24, size);
  writeU16(header, 28, nameBytes.length);
  writeU16(header, 30, 0);
  writeU16(header, 32, 0);
  writeU16(header, 34, 0);
  writeU16(header, 36, 0);
  writeU32(header, 38, 0);
  writeU32(header, 42, offset);
  header.set(nameBytes, 46);
  return header;
}

function buildEndRecord(entryCount, centralSize, centralOffset) {
  if (entryCount > 0xffff) throw new Error("Too many files for this ZIP exporter.");
  const header = new Uint8Array(22);
  writeU32(header, 0, 0x06054b50);
  writeU16(header, 4, 0);
  writeU16(header, 6, 0);
  writeU16(header, 8, entryCount);
  writeU16(header, 10, entryCount);
  writeU32(header, 12, centralSize);
  writeU32(header, 16, centralOffset);
  writeU16(header, 20, 0);
  return header;
}

function dosDateTime(timeValue) {
  const date = new Date(timeValue);
  const year = Math.max(1980, date.getFullYear());
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
  };
}

function writeU16(target, offset, value) {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
}

function writeU32(target, offset, value) {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
  target[offset + 2] = (value >>> 16) & 0xff;
  target[offset + 3] = (value >>> 24) & 0xff;
}





