import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const favoritesMigration = readFileSync(
  "supabase/migrations/20261205014000_food_favorites.sql",
  "utf8",
);
const favoriteVersionMigration = readFileSync(
  "supabase/migrations/20270101020000_guard_stale_food_favorite_updates.sql",
  "utf8",
);
const localFoodsMigration = readFileSync(
  "supabase/migrations/20261206010000_local_philippine_foods.sql",
  "utf8",
);

describe("favorite foods migration contract", () => {
  it("keeps favorite identity and custom-food references owner-linked", () => {
    expect(favoritesMigration).toContain("primary key (user_id, provider, provider_id)");
    expect(favoritesMigration).toContain("user_id uuid not null references auth.users (id) on delete cascade");
    expect(favoritesMigration).toMatch(
      /foreign key \(food_item_id, user_id\)\s+references public\.food_items \(id, user_id\)/,
    );
    expect(favoritesMigration).toContain("food_item_id::text = provider_id");
    expect(favoritesMigration).toContain("quantity_unit = 'serving'");
  });

  it("enforces owner-scoped authenticated row operations", () => {
    expect(favoritesMigration).toContain("alter table public.food_favorites enable row level security");
    expect(favoritesMigration).toContain("revoke all on table public.food_favorites from public, anon, authenticated");
    expect(favoritesMigration).toContain("grant select, insert, update, delete on table public.food_favorites to authenticated");

    for (const operation of ["select", "insert", "update", "delete"]) {
      const policy = favoritesMigration.match(
        new RegExp(`on public\\.food_favorites\\s+for ${operation}[\\s\\S]*?;`, "i"),
      )?.[0] ?? "";
      expect(policy).toContain("to authenticated");
      expect(policy).toContain("(select auth.uid()) = user_id");
    }
  });

  it("allows the supported providers with bounded portions", () => {
    expect(localFoodsMigration).toMatch(
      /alter table public\.food_favorites[\s\S]*?check \(provider in \('usda', 'open_food_facts', 'local', 'custom'\)\)/,
    );
    expect(favoritesMigration).toContain("check (quantity between 0.001 and 10000)");
    expect(favoritesMigration).toContain("check (quantity_unit in ('g', 'ml', 'serving'))");
  });

  it("adds a database-maintained favorite version for compare-and-update actions", () => {
    expect(favoriteVersionMigration).toContain("add column updated_at timestamptz not null default now()");
    expect(favoriteVersionMigration).toMatch(
      /create trigger set_food_favorites_updated_at[\s\S]*?execute function public\.set_updated_at\(\)/i,
    );
  });
});
