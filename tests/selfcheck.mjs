import assert from "node:assert/strict";
import {
  applyAutoContrast,
  applyBrightnessContrast,
  applyDocumentClean,
  applySharpen,
  computeResizePlan,
  createPdf,
  createZip,
  crc32,
  enhanceImageData
} from "../app.js";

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