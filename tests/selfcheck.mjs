import assert from "node:assert/strict";
import {
  EXPORT_PROFILES,
  RESIZE_PRESETS,
  applyAutoContrast,
  applyBrightnessContrast,
  applyDocumentClean,
  applyExportProfile,
  applyResizePreset,
  applySharpen,
  calculateProcessingSummary,
  computeResizePlan,
  createPdf,
  createZip,
  crc32,
  deletePreset,
  enhanceImageData,
  findTargetQuality,
  generateOutputName,
  getLastSettings,
  listPresets,
  parsePdfPageRange,
  saveLastSettings,
  savePreset
} from "../app.js";


const baseOptions = {
  width: 1200,
  height: 1200,
  mode: "fit",
  format: "original",
  quality: 0.82,
  targetSize: { enabled: false, value: 500, unit: "KB" }
};

assert.ok(RESIZE_PRESETS.some((preset) => preset.id === "instagram-square"));
assert.ok(EXPORT_PROFILES.some((profile) => profile.id === "website-optimized"));
assert.equal(applyResizePreset(baseOptions, "instagram-square").width, 1080);
assert.equal(applyResizePreset(baseOptions, "instagram-square").height, 1080);
assert.equal(applyExportProfile(baseOptions, "website-optimized").format, "image/webp");
assert.equal(applyExportProfile({ ...baseOptions, format: "image/webp" }, "maximum-quality").format, "image/jpeg");

assert.deepEqual(parsePdfPageRange("first", 12), [1]);
assert.deepEqual(parsePdfPageRange("1-3, 3, 5", 12), [1, 2, 3, 5]);
assert.equal(parsePdfPageRange("all", 150).length, 100);
assert.throws(() => parsePdfPageRange("4-2", 12), /range/);

const targetResult = await findTargetQuality({
  targetBytes: 500,
  initialQuality: 0.9,
  minQuality: 0.45,
  encode: async (quality) => ({ size: Math.round(1000 * quality) })
});
assert.ok(targetResult.blob.size <= 500);
assert.ok(targetResult.quality >= 0.45);
const impossibleTarget = await findTargetQuality({ targetBytes: 10, encode: async (quality) => ({ size: Math.round(1000 * quality) }) });
assert.equal(impossibleTarget.reached, false);

assert.equal(
  generateOutputName({ originalName: "my:image.png", mime: "image/webp", template: "{original}-{width}x{height}", width: 1200, height: 1500 }),
  "my-image-1200x1500.webp"
);
assert.equal(
  generateOutputName({ originalName: "photo.jpg", mime: "image/jpeg", template: "image-{number}", number: 7 }),
  "image-007.jpg"
);
assert.equal(
  generateOutputName({ originalName: "photo.jpg", mime: "image/png", template: "{date}-{number}", number: 1, date: new Date("2026-07-07T00:00:00Z") }),
  "2026-07-07-001.png"
);

const summary = calculateProcessingSummary({
  items: [
    { status: "done", originalBytes: 1000, outputBytes: 400 },
    { status: "error", originalBytes: 1000, warnings: ["bad file"] }
  ],
  startedAt: 100,
  endedAt: 1100,
  outputType: "zip",
  presetLabel: "Custom",
  profileLabel: "Website Optimized"
});
assert.equal(summary.processedCount, 1);
assert.equal(summary.failedCount, 1);
assert.equal(summary.totalSavedBytes, 1600);
assert.equal(summary.reductionPercent, 80);
assert.equal(summary.processingTimeMs, 1000);
assert.deepEqual(summary.warnings, ["bad file"]);

const store = new Map();
globalThis.localStorage = {
  getItem: (key) => store.get(key) ?? null,
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
  clear: () => store.clear()
};
saveLastSettings(baseOptions);
assert.equal(getLastSettings().width, 1200);
const saved = savePreset("Tiny", { ...baseOptions, width: 64 });
assert.equal(listPresets().length, 1);
assert.equal(listPresets()[0].name, "Tiny");
deletePreset(saved.id);
assert.equal(listPresets().length, 0);
const sample = new TextEncoder().encode("123456789");
assert.equal(crc32(sample), 0xcbf43926);

assert.deepEqual(
  computeResizePlan(4000, 2000, {
    width: 1000,
    height: 1000,
    mode: "fit",
    allowUpscale: false
  }),
  { outWidth: 1000, outHeight: 1000, dx: 0, dy: 250, drawWidth: 1000, drawHeight: 500 }
);

function assertExactFit(sourceWidth, sourceHeight, width, height) {
  const plan = computeResizePlan(sourceWidth, sourceHeight, {
    width,
    height,
    mode: "fit",
    allowUpscale: false
  });
  assert.equal(plan.outWidth, width);
  assert.equal(plan.outHeight, height);
  assert.ok(plan.drawWidth <= width);
  assert.ok(plan.drawHeight <= height);
}

assertExactFit(1200, 1800, 1440, 1800);
assertExactFit(4000, 3000, 1080, 1080);
assertExactFit(4000, 2250, 1920, 1080);
assertExactFit(3508, 2480, 2480, 3508);

for (const mode of ["fit", "fill", "stretch", "exact"]) {
  const plan = computeResizePlan(1600, 2200, {
    width: 1440,
    height: 1800,
    mode,
    allowUpscale: false
  });
  assert.equal(plan.outWidth, 1440);
  assert.equal(plan.outHeight, 1800);
}

assert.deepEqual(
  computeResizePlan(4000, 2000, {
    width: 1000,
    height: 1000,
    mode: "fill",
    allowUpscale: false
  }),
  { outWidth: 1000, outHeight: 1000, dx: -500, dy: 0, drawWidth: 2000, drawHeight: 1000 }
);

const contrastData = { width: 2, height: 1, data: new Uint8ClampedArray([50, 50, 50, 255, 200, 200, 200, 128]) };
applyAutoContrast(contrastData);
assert.equal(contrastData.data[0], 0);
assert.equal(contrastData.data[4], 255);
assert.equal(contrastData.data[7], 128);

const transparentData = { width: 1, height: 1, data: new Uint8ClampedArray([12, 20, 28, 0]) };
applyBrightnessContrast(transparentData, { brightness: 40, contrast: 2, saturation: 2 });
assert.deepEqual([...transparentData.data], [12, 20, 28, 0]);

const docData = { width: 2, height: 1, data: new Uint8ClampedArray([230, 225, 220, 255, 30, 35, 40, 255]) };
applyDocumentClean(docData);
assert.ok(docData.data[0] > 245);
assert.ok(docData.data[4] < 30);

const sharpenData = {
  width: 3,
  height: 3,
  data: new Uint8ClampedArray([
    80, 80, 80, 255, 80, 80, 80, 255, 80, 80, 80, 255,
    80, 80, 80, 255, 130, 130, 130, 255, 80, 80, 80, 255,
    80, 80, 80, 255, 80, 80, 80, 255, 80, 80, 80, 255
  ])
};
applySharpen(sharpenData, 0.4);
assert.ok(sharpenData.data[16] > 130);
assert.equal(sharpenData.data[19], 255);

enhanceImageData({ width: 2, height: 1, data: new Uint8ClampedArray([60, 70, 80, 255, 180, 170, 160, 255]) }, "auto");
enhanceImageData({ width: 2, height: 1, data: new Uint8ClampedArray([230, 230, 230, 255, 40, 40, 40, 255]) }, "document");

const zip = createZip([
  {
    name: "hello.txt",
    bytes: new TextEncoder().encode("hello"),
    lastModified: new Date("2026-01-01T00:00:00Z").getTime()
  }
]);
const bytes = new Uint8Array(await zip.arrayBuffer());
assert.equal(bytes[0], 0x50);
assert.equal(bytes[1], 0x4b);
assert.equal(bytes[2], 0x03);
assert.equal(bytes[3], 0x04);

const pdf = createPdf([
  {
    bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
    width: 12,
    height: 8
  }
]);
const pdfText = new TextDecoder("latin1").decode(new Uint8Array(await pdf.arrayBuffer()));
assert.ok(pdfText.startsWith("%PDF-1.4"));
assert.ok(pdfText.includes("/Count 1"));
assert.ok(pdfText.includes("/DCTDecode"));
console.log("selfcheck passed");

