"use client";

import { LogOut } from "lucide-react";
import { useActionState } from "react";

import {
  signOutAction,
  type LogoutState,
} from "@/features/auth/actions";

const initialState: LogoutState = { error: null };

export function LogoutButton({ compact = false }: { compact?: boolean }) {
  const [state, action, pending] = useActionState(
    signOutAction,
    initialState,
  );

  return (
    <form action={action} className={compact ? "" : "mt-4"}>
      {state.error && (
        <p role="alert" className={`mb-2 text-xs leading-5 ${compact ? "text-destructive" : "text-red-200"}`}>
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className={`inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-60 ${
          compact
            ? "px-2.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            : "w-full px-3 text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        }`}
      >
        <LogOut aria-hidden="true" size={17} />
        {pending ? "Signing out…" : "Sign out"}
      </button>
    </form>
  );
}
