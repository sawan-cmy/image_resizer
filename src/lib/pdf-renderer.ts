import * as pdfjsLib from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.mjs?url";

import { MAX_CANVAS_PIXELS, MAX_PDF_PAGES, PDF_RENDER_QUALITIES, parsePdfPageRange, sanitizeFileNamePart } from "@/lib/processing.js";

(pdfjsLib as any).GlobalWorkerOptions.workerSrc = workerUrl;

type PdfPageMode = "all" | "first" | "custom";
type PdfRenderQuality = "low" | "balanced" | "high";

export type RenderedPdfPage = {
  file: File;
  pageNumber: number;
  pageCount: number;
  width: number;
  height: number;
  sourcePdfName: string;
};

export type RenderPdfOptions = {
  pageMode: PdfPageMode;
  pageRange: string;
  quality: PdfRenderQuality;
  signal?: AbortSignal;
  onProgress?: (event: { pageNumber: number; pageIndex: number; total: number; pageCount: number; fileName: string }) => void;
};

export async function renderPdfPages(file: File, options: RenderPdfOptions): Promise<{ pages: RenderedPdfPage[]; warnings: string[]; pageCount: number }> {
  throwIfAborted(options.signal);
  const data = await file.arrayBuffer();
  throwIfAborted(options.signal);

  const loadingTask = (pdfjsLib as any).getDocument({ data, isEvalSupported: false });
  const abortLoading = () => loadingTask.destroy();
  options.signal?.addEventListener("abort", abortLoading, { once: true });

  let pdf: any;
  try {
    pdf = await loadingTask.promise;
  } catch (error) {
    if (options.signal?.aborted) throw abortError();
    throw error;
  } finally {
    options.signal?.removeEventListener("abort", abortLoading);
  }

  try {
    throwIfAborted(options.signal);
    const pageCount = Number(pdf.numPages) || 0;
    const rangeInput = options.pageMode === "first" ? "first" : options.pageMode === "custom" ? options.pageRange : "all";
    const selectedPages = parsePdfPageRange(rangeInput, pageCount, MAX_PDF_PAGES);
    const warnings = pageCount > MAX_PDF_PAGES && options.pageMode === "all" ? [`PDF has ${pageCount} pages; imported the first ${MAX_PDF_PAGES}.`] : [];
    const quality = PDF_RENDER_QUALITIES.find((item) => item.id === options.quality) || PDF_RENDER_QUALITIES[1];
    const safeBaseName = sanitizeFileNamePart(file.name.replace(/\.pdf$/i, "")) || "pdf";
    const pages: RenderedPdfPage[] = [];

    for (let index = 0; index < selectedPages.length; index += 1) {
      throwIfAborted(options.signal);
      const pageNumber = selectedPages[index];
      options.onProgress?.({ pageNumber, pageIndex: index, total: selectedPages.length, pageCount, fileName: file.name });
      const page = await pdf.getPage(pageNumber);
      try {
        const rendered = await renderPageToFile(page, {
          dpi: quality.dpi,
          pageNumber,
          fileName: `${safeBaseName}-page-${String(pageNumber).padStart(3, "0")}.png`,
          signal: options.signal
        });
        pages.push({ ...rendered, pageCount, sourcePdfName: file.name });
      } finally {
        page.cleanup?.();
      }
    }

    return { pages, warnings, pageCount };
  } finally {
    await pdf.destroy?.();
  }
}

async function renderPageToFile(page: any, options: { dpi: number; pageNumber: number; fileName: string; signal?: AbortSignal }) {
  const viewport = page.getViewport({ scale: options.dpi / 72 });
  const width = Math.max(1, Math.ceil(viewport.width));
  const height = Math.max(1, Math.ceil(viewport.height));
  if (width * height > MAX_CANVAS_PIXELS) {
    throw new Error(`PDF page ${options.pageNumber} is too large at ${options.dpi} DPI. Use a lower render quality.`);
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("Cannot render PDF page.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);

  const renderTask = page.render({ canvasContext: context, viewport });
  const abortRender = () => renderTask.cancel();
  options.signal?.addEventListener("abort", abortRender, { once: true });
  try {
    await renderTask.promise;
  } catch (error) {
    if (options.signal?.aborted) throw abortError();
    throw error;
  } finally {
    options.signal?.removeEventListener("abort", abortRender);
  }

  const blob = await canvasToBlob(canvas, "image/png");
  return {
    file: new File([blob], options.fileName, { type: "image/png", lastModified: Date.now() }),
    pageNumber: options.pageNumber,
    width,
    height
  };
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Cannot render PDF page."));
    }, type);
  });
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw abortError();
}

function abortError() {
  const error = new Error("PDF rendering canceled.");
  error.name = "AbortError";
  return error;
}
