import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";

import { AppLoading } from "./app-loading";

export function AuthenticatedPageBoundary({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AppLoading />}>
      <RequestTimeContent>{children}</RequestTimeContent>
    </Suspense>
  );
}

async function RequestTimeContent({ children }: { children: ReactNode }) {
  // Supabase Auth checks session expiry with Date.now inside getUser.
  await connection();
  return children;
}
