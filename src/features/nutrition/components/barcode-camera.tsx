"use client";

import { useEffect, useRef, useState } from "react";
import { ScanBarcode } from "lucide-react";

import { getProductBarcodeDetector, getScanError, scanProductBarcode } from "@/features/nutrition/barcode-scanner";

type BarcodeCameraFeedbackRole = "status" | "alert";

export function BarcodeCameraFeedback({
  message,
  role,
}: {
  message: string;
  role: BarcodeCameraFeedbackRole;
}) {
  return <p role={role} className="text-sm text-muted-foreground">{message}</p>;
}

export function BarcodeCamera({
  disabled,
  onBarcode,
}: {
  disabled: boolean;
  onBarcode: (barcode: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const activeScan = useRef<AbortController | null>(null);
  const [scanning, setScanning] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; role: BarcodeCameraFeedbackRole } | null>(null);

  useEffect(() => () => activeScan.current?.abort(), []);

  function cancel() {
    activeScan.current?.abort();
    activeScan.current = null;
    setScanning(false);
    setFeedback(null);
  }

  async function start() {
    if (activeScan.current) return;
    const video = videoRef.current;
    if (!video || !window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setFeedback({
        message: "Camera scanning needs a secure site and camera access. Enter the barcode instead.",
        role: "alert",
      });
      return;
    }
    const controller = new AbortController();
    activeScan.current = controller;
    setScanning(true);
    setFeedback({ message: "Center a product barcode in the camera.", role: "status" });
    try {
      const detector = await getProductBarcodeDetector();
      if (controller.signal.aborted) return;
      if (!detector) {
        setFeedback({
          message: "This browser does not support camera barcode scanning. Enter the barcode instead.",
          role: "alert",
        });
        return;
      }
      const code = await scanProductBarcode({
        video,
        detector,
        signal: controller.signal,
        openCamera: () => navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        }),
      });
      if (controller.signal.aborted) return;
      if (code) {
        setFeedback(null);
        onBarcode(code);
      } else {
        setFeedback({
          message: "No barcode was detected. Try again in good light or enter the barcode.",
          role: "status",
        });
      }
    } catch (error) {
      if (!controller.signal.aborted) setFeedback({ message: getScanError(error), role: "alert" });
    } finally {
      if (activeScan.current === controller) {
        activeScan.current = null;
        setScanning(false);
      }
    }
  }

  return (
    <div className="mt-2 grid gap-2">
      <div>
        {scanning ? (
          <button type="button" onClick={cancel} className="min-h-11 rounded-lg border border-border px-3 text-sm">
            Stop camera
          </button>
        ) : (
          <button type="button" onClick={() => void start()} disabled={disabled} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm text-foreground disabled:opacity-60">
            <ScanBarcode size={16} aria-hidden="true" />
            Scan barcode
          </button>
        )}
      </div>
      {feedback && <BarcodeCameraFeedback message={feedback.message} role={feedback.role} />}
      <video ref={videoRef} muted playsInline hidden={!scanning} aria-label="Barcode camera preview" className="max-h-64 w-full rounded-lg bg-black object-contain" />
    </div>
  );
}
