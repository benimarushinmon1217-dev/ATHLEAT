import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { BarcodeCameraFeedback } from "./barcode-camera";

const source = readFileSync("src/features/nutrition/components/barcode-camera.tsx", "utf8");

describe("barcode camera feedback", () => {
  it("renders scanning progress and a no-result update as polite status", () => {
    const progress = renderToStaticMarkup(createElement(BarcodeCameraFeedback, {
      message: "Center a product barcode in the camera.",
      role: "status",
    }));
    const noResult = renderToStaticMarkup(createElement(BarcodeCameraFeedback, {
      message: "No barcode was detected. Try again in good light or enter the barcode.",
      role: "status",
    }));

    expect(progress).toContain('role="status"');
    expect(noResult).toContain('role="status"');
  });

  it("renders camera access and scan failures as alerts", () => {
    const failure = renderToStaticMarkup(createElement(BarcodeCameraFeedback, {
      message: "Camera permission was denied. Enter the barcode instead.",
      role: "alert",
    }));

    expect(failure).toContain('role="alert"');
  });

  it("keeps capability and scanner failures urgent without promoting expected scan states", () => {
    expect(source).toContain('message: "Camera scanning needs a secure site and camera access. Enter the barcode instead.",\n        role: "alert"');
    expect(source).toContain('message: "This browser does not support camera barcode scanning. Enter the barcode instead.",\n          role: "alert"');
    expect(source).toContain('setFeedback({ message: getScanError(error), role: "alert" })');
    expect(source).toContain('setFeedback({ message: "Center a product barcode in the camera.", role: "status" })');
    expect(source).toContain('message: "No barcode was detected. Try again in good light or enter the barcode.",\n          role: "status"');
  });
});
