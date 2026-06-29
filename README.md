# Bulk Image Studio

Bulk Image Studio is a local-first browser app for resizing, enhancing, and exporting images in batches. Images are processed with browser APIs, so files stay on the user's machine and are not uploaded to a server.

![Bulk Image Studio dashboard](docs/screenshot.png)

## Features

- Drag and drop up to 200 images into a batch queue.
- Resize by width, height, or both.
- Choose `fit`, `fill`, or `stretch` resize behavior.
- Keep original format or export as JPG, PNG, or WebP.
- Optional browser-side enhancement presets: Auto Enhance, Document Clean, Photo Sharpen, and Soft Denoise.
- Control quality, background color, filename suffix, and upscaling.
- Export images as a ZIP, a PDF, or ZIP plus PDF.
- Preview queued images and compare processed output before download.
- Cancel long-running batches without refreshing the page.

## Tech Stack

- React 19
- Vite
- TypeScript
- Tailwind CSS
- Radix UI primitives
- lucide-react icons
- react-dropzone for file selection
- sonner for toast feedback

The image pipeline lives in `src/lib/processing.js`. Enhancement uses Canvas pixel operations and tries to run through `src/enhance-worker.js` when the browser supports workers.

## Getting Started

Install dependencies:

```bash
npm install
```

Start the local dev server:

```bash
npm run dev
```

Vite serves the app on `127.0.0.1` and prints the exact URL in the terminal.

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
src/lib/processing.js    Resize, enhance, ZIP, PDF, and naming logic
src/enhance-worker.js    Worker entry for enhancement work
src/components/ui/       Local UI primitives
tests/selfcheck.mjs      Lightweight processing checks
app.js                   Re-export used by the self-check
docs/screenshot.png      README screenshot
```

## Browser Processing Notes

- Files are decoded and encoded by the browser, so supported input types depend on the user's browser.
- The queue is capped at 200 files.
- Dimensions are capped at 12,000 pixels per side.
- Output canvases are capped at 60,000,000 pixels to avoid browser memory failures.
- Large enhancement work is scaled to a smaller working canvas before being drawn back to the final output.
- PDF export stores each page as a JPEG image using the selected background color.

## Deployment

This is a static Vite app. Build it with:

```bash
npm run build
```

Deploy the generated `dist` folder to any static host. For Vercel, use the Vite defaults: build command `npm run build` and output directory `dist`.
