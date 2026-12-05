type NutritionLoadQuery =
  | "authentication/session"
  | "profiles"
  | "daily_targets"
  | "food_logs"
  | "food_items";

type DatabaseError = {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
};

type ErrorPresentation = {
  message: string;
  title: string;
  eyebrow: string;
  helpText: string;
};

const queryLabels: Record<NutritionLoadQuery, string> = {
  "authentication/session": "authentication/session",
  profiles: "profile",
  daily_targets: "daily nutrition target",
  food_logs: "food log",
  food_items: "saved custom food",
};

const schemaErrorCodes = new Set([
  "42P01",
  "42703",
  "PGRST200",
  "PGRST204",
  "PGRST205",
]);

function getDatabaseError(error: unknown): DatabaseError {
  if (typeof error !== "object" || error === null) return {};
  const candidate = error as Record<string, unknown>;

  return {
    code: typeof candidate.code === "string" ? candidate.code : undefined,
    message:
      typeof candidate.message === "string" ? candidate.message : undefined,
    details:
      typeof candidate.details === "string" ? candidate.details : undefined,
    hint: typeof candidate.hint === "string" ? candidate.hint : undefined,
  };
}

export function getNutritionLoadErrorPresentation(
  query: NutritionLoadQuery,
  error: unknown,
): ErrorPresentation {
  const databaseError = getDatabaseError(error);
  if (query === "authentication/session") {
    return {
      eyebrow: "Authentication",
      title: "Your session could not be verified",
      message: "Nutrition data was not requested because authentication failed.",
      helpText: "Sign in again. If the problem continues, check the server logs.",
    };
  }

  if (schemaErrorCodes.has(databaseError.code ?? "")) {
    return {
      eyebrow: "Database schema",
      title: "Nutrition data schema error",
      message: `The ${queryLabels[query]} query could not be resolved by the database.`,
      helpText:
        "Check the server-side error details and compare the affected table or column with the project migrations before applying any migration.",
    };
  }

  if (databaseError.code === "42501") {
    return {
      eyebrow: "Database access",
      title: "Nutrition data access was denied",
      message: `The database denied access to the ${queryLabels[query]} data.`,
      helpText:
        "Check the authenticated session and the table’s owner-scoped row-level security policy.",
    };
  }

  const descriptions: Record<
    Exclude<NutritionLoadQuery, "authentication/session">,
    Omit<ErrorPresentation, "eyebrow">
  > = {
    profiles: {
      title: "Profile data could not be loaded",
      message: "The profile query failed.",
      helpText: "Try again. Check the server logs for the database error.",
    },
    daily_targets: {
      title: "Nutrition targets could not be loaded",
      message: "The daily target query failed.",
      helpText: "Try again. Check the server logs for the database error.",
    },
    food_logs: {
      title: "Meal history could not be loaded",
      message: "The food log query failed.",
      helpText: "Try again. Check the server logs for the database error.",
    },
    food_items: {
      title: "Saved foods could not be loaded",
      message: "The custom food query failed.",
      helpText: "Try again. Check the server logs for the database error.",
    },
  };

  return {
    eyebrow: "Nutrition data",
    ...descriptions[query],
  };
}

export function logNutritionLoadFailure(
  query: NutritionLoadQuery,
  error: unknown,
) {
  if (process.env.NODE_ENV !== "development") return;

  const databaseError = getDatabaseError(error);
  console.error(`[nutrition] ${query} read failed`, {
    code: databaseError.code,
    message: databaseError.message,
    details: databaseError.details,
    hint: databaseError.hint,
  });
}
