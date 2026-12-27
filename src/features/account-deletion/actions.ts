"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAccountDeletionPurgeConfigured } from "./availability";

export async function requestAccountDeletion(formData: FormData) {
  if (formData.get("confirmation") !== "DELETE") {
    redirect("/settings?account-deletion=confirmation");
  }

  if (!isAccountDeletionPurgeConfigured()) {
    redirect("/settings?account-deletion=unavailable");
  }

  let status = "error";
  let signedIn = false;
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error: authError } = await supabase.auth.getUser();
    signedIn = !authError && Boolean(data.user);
    if (signedIn) {
      const { data: requests, error } = await supabase.rpc(
        "request_account_deletion",
      );
      const deleteAfter = requests?.[0]?.delete_after;
      const deadline = deleteAfter ? Date.parse(deleteAfter) : Number.NaN;
      status = error || !Number.isFinite(deadline)
        ? "error"
        : deadline <= Date.now()
          ? "expired"
          : "requested";
    }
  } catch {
    status = "error";
  }

  if (!signedIn) redirect("/login?next=%2Fsettings");
  revalidatePath("/settings");
  redirect(`/settings?account-deletion=${status}`);
}

export async function cancelAccountDeletion() {
  let status = "error";
  let signedIn = false;
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error: authError } = await supabase.auth.getUser();
    signedIn = !authError && Boolean(data.user);
    if (signedIn) {
      const { data: canceled, error } = await supabase.rpc(
        "cancel_account_deletion",
      );
      status = error ? "error" : canceled ? "cancelled" : "expired";
    }
  } catch {
    status = "error";
  }

  if (!signedIn) redirect("/login?next=%2Fsettings");
  revalidatePath("/settings");
  redirect(`/settings?account-deletion=${status}`);
}
