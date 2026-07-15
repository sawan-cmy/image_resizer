# Bulk Image Studio

Bulk Image Studio is a local-first visual asset studio for batch resizing, compression, enhancement, PDF-page conversion, document cleanup, and web-ready image export. It runs fully in the browser, so private files never leave the users machine.

![Bulk Image Studio dashboard](docs/screenshot.png)

## Features

- Drag and drop up to 200 images or PDF-rendered pages into a batch queue.
- Resize by width, height, or both with `fit`, `fill`, or `stretch` behavior.
- Export as original format, JPG, PNG, or WebP.
- Optional enhancement presets: Auto Enhance, Document Clean, Photo Sharpen, and Soft Denoise.
- Export images as ZIP, PDF, or ZIP plus PDF.
- Compare before/after previews and inspect dimensions, sizes, active preset/profile, resize mode, and savings.
- Cancel long-running batches and PDF rendering.
- Save settings and custom presets locally in the browser.
- Installable/offline app shell after the first successful load.

## Presets

Built-in resize/export presets cover common daily targets:

- Instagram Square: 1080 x 1080
- Instagram Portrait: 1080 x 1350
- YouTube Thumbnail: 1280 x 720
- Website Hero: 1920 x 1080
- Blog / OG Image: 1200 x 630
- Profile Photo: 800 x 800
- Lawyer Website Photo: 1200 x 1500
- Document Upload: smaller WebP/JPG-friendly settings
- Custom: keep current editable settings

Applying a preset updates the working settings immediately. Width, height, quality, format, resize mode, enhancement, background, naming, and export settings remain editable afterward.

## Export Profiles

Profiles make output intent explicit:

- Website Optimized: WebP around 80% quality.
- Maximum Quality: high quality output around 95%.
- Smallest Size: WebP with lower quality and a 200 KB target.
- Document PDF: white background and PDF-friendly JPG pages.
- Form Upload: small WebP/JPG output for upload portals.
- Transparent PNG: PNG output that preserves transparency where possible.

## Target File Size Compression

Target-size compression can be enabled for JPG and WebP output. Choose 100 KB, 200 KB, 500 KB, 1 MB, or a custom KB/MB value. The app uses iterative quality reduction to try to keep each file under the selected target while preserving an acceptable minimum quality. PNG does not support normal lossy quality reduction, so the app warns and exports PNG normally.

## PDF Input Support

PDF files are rendered locally in the browser as page images and then enter the normal processing queue. Options include all pages, first page only, custom ranges such as `1-5, 8, 10-12`, and render quality at Low / 100 DPI, Balanced / 150 DPI, or High / 200 DPI.

PDF input is for page-to-image and compressed PDF workflows only. There is no OCR, text extraction, or PDF editing.

## Saved Presets

Bulk Image Studio does not use a database or upload user files. Presets and recent settings are stored locally in the browser using localStorage/IndexedDB. Clearing browser data will remove saved presets.

Saved data includes settings metadata, custom presets, selected export profile, recent summaries, and UI preferences. Original files, processed images, and PDFs are not permanently stored.

## Batch Rename Templates

Filename templates support:

- `{original}-resized`
- `image-{number}`
- `{date}-{number}`
- `{original}-{width}x{height}`
- custom prefix/suffix
- custom template input

Invalid filename characters are sanitized. Numbering defaults to a padded value such as `001`.

## Processing Summary

After a batch completes, the summary card shows processed count, failed count, total original size, total output size, saved bytes, percentage reduction, processing time, output type, selected preset/profile, and warnings.

## Local-first Privacy

- No database.
- No login or authentication.
- No file upload to a server.
- No server-side file storage.
- Images and PDFs are decoded, rendered, resized, enhanced, compressed, and exported by browser APIs.
- Browser storage is used only for settings metadata.

## Browser Processing Notes

- Supported image input depends on the browser decoder.
- Queue limit: 200 files.
- Dimension limit: 12,000 pixels per side.
- Output canvas safety cap: 60,000,000 pixels.
- PDF imports default to a maximum of 100 pages per import.
- Large PDF pages may need a lower DPI render option.
- PDF export stores each page as a JPEG image using the selected background color.
- Offline use is available after the app shell has loaded and the service worker is installed.

## Vercel Deployment

This is a static Vite app and is suitable for Vercel Hobby/free deployment.

```bash
npm run build
```

Deploy the generated `dist` folder. Vercel settings can stay on the Vite defaults: build command `npm run build`, output directory `dist`.

## Getting Started

```bash
npm install
npm run dev
```

Vite serves the app on `127.0.0.1` and prints the exact URL.

## Scripts

```bash
npm run dev        # Start Vite in development mode
npm run build      # Type-check and create a production build
npm run preview    # Preview the production build locally
npm run lint       # Run ESLint
npm run typecheck  # Run TypeScript without emitting files
npm run test       # Run the assert-based processing self-check
```

## Project Layout

```text
src/App.tsx              Main application UI and workflow state
src/lib/processing.js    Resize, enhance, ZIP, PDF, naming, presets, summaries, and storage helpers
src/lib/pdf-renderer.ts  Browser-side PDF page rendering
src/enhance-worker.js    Worker entry for enhancement work
src/components/ui/       Local UI primitives
tests/selfcheck.mjs      Lightweight processing checks
app.js                   Re-export used by the self-check
docs/screenshot.png      README screenshot
```

## Limitations

- No OCR or text extraction from PDFs.
- Not a PDF editor; PDFs are rendered into page images.
- Target-size compression is best effort and may not reach very small targets without unacceptable quality loss.
- Browser memory limits still apply for very large images, high-DPI PDF pages, and large batches.
