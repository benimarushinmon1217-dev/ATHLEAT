import { describe, expect, it } from "vitest";

import { getAuthRedirect, getSafeNextPath, isPublicAppAsset } from "@/lib/auth/route-policy";

describe("getSafeNextPath", () => {
  it("accepts same-origin application paths and query strings", () => {
    expect(getSafeNextPath("/workouts?tab=history")).toBe(
      "/workouts?tab=history",
    );
  });

  it.each([
    null,
    undefined,
    "",
    "https://example.com",
    "//example.com",
    "/\\example.com",
    "/login\n",
  ])("rejects unsafe next path %s", (path) => {
    expect(getSafeNextPath(path)).toBeNull();
  });
});

describe("getAuthRedirect", () => {
  it("redirects anonymous visitors away from protected application pages", () => {
    expect(getAuthRedirect("/", "", false)).toBe("/login?next=%2F");
    expect(
      getAuthRedirect("/workouts", "?tab=history", false),
    ).toBe("/login?next=%2Fworkouts%3Ftab%3Dhistory");
    expect(getAuthRedirect("/reset-password", "", false)).toBe(
      "/login?next=%2Freset-password",
    );
  });

  it("keeps public authentication and callback pages available", () => {
    expect(getAuthRedirect("/login", "", false)).toBeNull();
    expect(getAuthRedirect("/register", "", false)).toBeNull();
    expect(getAuthRedirect("/forgot-password", "", false)).toBeNull();
    expect(getAuthRedirect("/auth/callback", "?code=test", false)).toBeNull();
  });

  it("serves only exact app metadata and offline assets publicly", () => {
    expect(getAuthRedirect("/manifest.webmanifest", "", false)).toBeNull();
    expect(getAuthRedirect("/offline.html", "", false)).toBeNull();
    expect(getAuthRedirect("/service-worker.js", "", false)).toBeNull();
    expect(isPublicAppAsset("/offline.html")).toBe(true);
    expect(isPublicAppAsset("/service-worker.js")).toBe(true);
    expect(isPublicAppAsset("/offline.html/extra")).toBe(false);
    expect(getAuthRedirect("/private.webmanifest", "", false)).toBe("/login?next=%2Fprivate.webmanifest");
  });

  it("sends authenticated visitors away from auth forms", () => {
    expect(getAuthRedirect("/login", "", true)).toBe("/");
    expect(getAuthRedirect("/register", "?next=%2Fsettings", true)).toBe(
      "/settings",
    );
    expect(getAuthRedirect("/forgot-password", "", true)).toBe("/");
  });

  it("lets API handlers return their own authentication responses", () => {
    expect(getAuthRedirect("/api/nutrition/barcode", "?barcode=1234", false)).toBeNull();
    expect(getAuthRedirect("/api/intelligence", "", true)).toBeNull();
    expect(getAuthRedirect("/apiary", "", false)).toBe("/login?next=%2Fapiary");
  });
});
