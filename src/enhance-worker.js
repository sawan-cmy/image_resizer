import { enhanceImageData } from "./lib/processing.js";

self.postMessage({ type: "ready" });

self.onmessage = (event) => {
  const { id, preset, width, height, buffer } = event.data || {};
  try {
    const imageData = new ImageData(new Uint8ClampedArray(buffer), width, height);
    const enhanced = enhanceImageData(imageData, preset);
    self.postMessage(
      { id, width: enhanced.width, height: enhanced.height, buffer: enhanced.data.buffer },
      [enhanced.data.buffer]
    );
  } catch (error) {
    self.postMessage({ id, error: error?.message || "Enhancement failed." });
  }
};