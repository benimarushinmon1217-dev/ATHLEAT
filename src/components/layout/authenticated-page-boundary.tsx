import { Suspense, type ReactNode } from "react";

import { AppLoading } from "./app-loading";

export function AuthenticatedPageBoundary({ children }: { children: ReactNode }) {
  return <Suspense fallback={<AppLoading />}>{children}</Suspense>;
}
