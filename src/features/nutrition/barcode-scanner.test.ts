import { describe, expect, it, vi } from "vitest";

import { getScanError, scanProductBarcode } from "./barcode-scanner";

function camera() {
  const stop = vi.fn();
  const stream = { getTracks: () => [{ stop }] } as unknown as MediaStream;
  const video = { play: vi.fn().mockResolvedValue(undefined), srcObject: null } as unknown as HTMLVideoElement;
  return { stop, stream, video, controller: new AbortController() };
}

describe("barcode camera lifecycle", () => {
  it("returns only one valid product barcode and releases the camera", async () => {
    const { stop, stream, video, controller } = camera();
    const detect = vi.fn().mockResolvedValue([
      { rawValue: "qr:ignore" },
      { rawValue: "00123456" },
      { rawValue: "11112222" },
    ]);
    expect(await scanProductBarcode({
      video, detector: { detect }, openCamera: async () => stream, signal: controller.signal,
    })).toBe("00123456");
    expect(detect).toHaveBeenCalledOnce();
    expect(stop).toHaveBeenCalledOnce();
    expect(video.srcObject).toBeNull();
  });

  it("stops permission-granted camera after the scanner is closed", async () => {
    const { stop, stream, video, controller } = camera();
    let grant!: (stream: MediaStream) => void;
    const permission = new Promise<MediaStream>((resolve) => { grant = resolve; });
    const detect = vi.fn();
    const scanning = scanProductBarcode({
      video, detector: { detect }, openCamera: () => permission, signal: controller.signal,
    });
    controller.abort();
    grant(stream);
    expect(await scanning).toBeNull();
    expect(stop).toHaveBeenCalledOnce();
    expect(detect).not.toHaveBeenCalled();
  });

  it("stops the stream and suppresses detection completing after cancellation", async () => {
    const { stop, stream, video, controller } = camera();
    const detect = vi.fn(async () => {
      controller.abort();
      return [{ rawValue: "00123456" }];
    });
    expect(await scanProductBarcode({
      video, detector: { detect }, openCamera: async () => stream, signal: controller.signal,
    })).toBeNull();
    expect(stop).toHaveBeenCalledOnce();
  });

  it("distinguishes denied and missing cameras", () => {
    expect(getScanError(new DOMException("", "NotAllowedError"))).toContain("permission was denied");
    expect(getScanError(new DOMException("", "NotFoundError"))).toContain("camera is unavailable");
  });
});
