type DetectedCode = { rawValue: string };
type BarcodeDetector = {
  detect: (source: HTMLVideoElement) => Promise<DetectedCode[]>;
};

type DetectorClass = {
  new (options: { formats: string[] }): BarcodeDetector;
  getSupportedFormats: () => Promise<string[]>;
};

export const productBarcodePattern = /^\d{8,14}$/;

export function getScanError(error: unknown) {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Camera permission was denied. Allow camera access or enter the barcode.";
  }
  if (name === "NotFoundError" || name === "NotReadableError") {
    return "The camera is unavailable. Enter the barcode instead.";
  }
  return "The camera could not scan a barcode. Try again or enter the barcode.";
}

export async function getProductBarcodeDetector(): Promise<BarcodeDetector | null> {
  const Detector = (globalThis as typeof globalThis & {
    BarcodeDetector?: DetectorClass;
  }).BarcodeDetector;
  if (!Detector || typeof Detector.getSupportedFormats !== "function") return null;
  const formats = await Detector.getSupportedFormats();
  const productFormats = ["ean_8", "ean_13", "upc_a", "upc_e", "itf"];
  const selected = productFormats.filter((format) => formats.includes(format));
  return selected.length ? new Detector({ formats: selected }) : null;
}

export async function scanProductBarcode({
  video, detector, openCamera, signal,
}: {
  video: HTMLVideoElement;
  detector: BarcodeDetector;
  openCamera: () => Promise<MediaStream>;
  signal: AbortSignal;
}): Promise<string | null> {
  if (signal.aborted) return null;
  const stream = await openCamera();
  function stopCamera() {
    stream.getTracks().forEach((track) => track.stop());
    if (video.srcObject === stream) video.srcObject = null;
  }
  if (signal.aborted) {
    stopCamera();
    return null;
  }
  signal.addEventListener("abort", stopCamera, { once: true });
  try {
    video.srcObject = stream;
    await video.play();
    for (let attempt = 0; attempt < 300 && !signal.aborted; attempt += 1) {
      const matches = await detector.detect(video);
      if (signal.aborted) return null;
      const match = matches.find(({ rawValue }) => productBarcodePattern.test(rawValue));
      if (match) return match.rawValue;
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    return null;
  } finally {
    signal.removeEventListener("abort", stopCamera);
    if (!signal.aborted) stopCamera();
  }
}
