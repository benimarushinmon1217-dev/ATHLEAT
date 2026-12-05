"use server";

import { redirect } from "next/navigation";

import { getAuthErrorMessage } from "@/features/auth/auth-errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type LogoutState = {
  error: string | null;
};

export async function signOutAction(
  previousState: LogoutState,
): Promise<LogoutState> {
  void previousState;
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signOut();
    if (error) {
      return { error: getAuthErrorMessage(error) };
    }
  } catch (error) {
    return { error: getAuthErrorMessage(error) };
  }

  redirect("/login");
}
