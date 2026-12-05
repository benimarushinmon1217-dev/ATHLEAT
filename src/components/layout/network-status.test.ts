import { afterEach, describe, expect, it, vi } from "vitest";
import { subscribeToNetworkStatus } from "./network-status";

describe("network status", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("notifies on disconnect and reconnect and cleans up both listeners", () => {
    const browser = new EventTarget();
    vi.stubGlobal("window", browser);
    const notify = vi.fn();
    const unsubscribe = subscribeToNetworkStatus(notify);
    browser.dispatchEvent(new Event("offline"));
    browser.dispatchEvent(new Event("online"));
    expect(notify).toHaveBeenCalledTimes(2);

    unsubscribe();
    browser.dispatchEvent(new Event("offline"));
    browser.dispatchEvent(new Event("online"));
    expect(notify).toHaveBeenCalledTimes(2);
  });
});
