export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type WorkoutMuscleGroup =
  | "chest"
  | "back"
  | "shoulders"
  | "biceps"
  | "triceps"
  | "forearms"
  | "quadriceps"
  | "hamstrings"
  | "glutes"
  | "calves"
  | "core";
type WorkoutEquipment =
  | "barbell"
  | "dumbbell"
  | "machine"
  | "cable"
  | "resistance_band"
  | "bodyweight";
type WorkoutCategory =
  | "strength"
  | "hypertrophy"
  | "cardio"
  | "bodyweight"
  | "mobility";

type FoodItemRow = {
  id: string;
  user_id: string;
  name: string;
  brand: string | null;
  source: "custom";
  source_food_id: string | null;
  barcode: string | null;
  serving_description: string;
  serving_size: number;
  serving_unit: "g" | "ml" | "piece";
  nutrient_basis: "per_serving";
  basis_quantity: number;
  basis_unit: "serving";
  calories: number | null;
  protein_g: number | null;
  carbohydrates_g: number | null;
  fat_g: number | null;
  image_url: string | null;
  source_attribution: string;
  created_at: string;
  updated_at: string;
};

type FoodLogRow = {
  id: string;
  user_id: string;
  food_item_id: string | null;
  food_name_snapshot: string;
  brand_snapshot: string | null;
  source:
    | "usda"
    | "open_food_facts"
    | "local"
    | "custom"
    | "ai_estimated"
    | "user_estimated";
  data_type_snapshot: string | null;
  source_food_id: string | null;
  barcode: string | null;
  source_attribution: string;
  meal_type: "breakfast" | "lunch" | "dinner" | "snack";
  serving_description: string;
  serving_size: number | null;
  serving_unit: "g" | "ml" | "piece" | null;
  nutrient_basis: "per_100g" | "per_100ml" | "per_serving";
  basis_quantity: number;
  basis_unit: "g" | "ml" | "serving";
  basis_calories: number | null;
  basis_protein_g: number | null;
  basis_carbohydrates_g: number | null;
  basis_fat_g: number | null;
  quantity: number;
  quantity_unit: "g" | "ml" | "serving";
  calories: number | null;
  protein_g: number | null;
  carbohydrates_g: number | null;
  fat_g: number | null;
  estimation_confidence: "low" | "medium" | "high" | null;
  estimation_note: string | null;
  logged_at: string;
  local_date: string;
  timezone: string;
  created_at: string;
  updated_at: string;
};

type ExerciseRow = {
  id: string;
  slug: string;
  name: string;
  description: string;
  primary_muscle: WorkoutMuscleGroup;
  secondary_muscles: WorkoutMuscleGroup[];
  equipment: WorkoutEquipment;
  category: WorkoutCategory;
  instructions: string[];
  default_measurement_type: "reps_load" | "bodyweight_reps";
  created_at: string;
};

type CustomExerciseRow = Omit<ExerciseRow, "slug"> & {
  user_id: string;
  updated_at: string;
};

type WorkoutRow = {
  id: string;
  user_id: string;
  name: string;
  notes: string;
  status: "in_progress" | "completed";
  started_at: string;
  completed_at: string | null;
  timezone: string;
  created_at: string;
  updated_at: string;
};

type WorkoutExerciseRow = {
  id: string;
  user_id: string;
  workout_id: string;
  exercise_library_id: string | null;
  custom_exercise_id: string | null;
  exercise_name_snapshot: string;
  primary_muscle_snapshot: WorkoutMuscleGroup;
  secondary_muscles_snapshot?: WorkoutMuscleGroup[] | null;
  default_measurement_type_snapshot: "reps_load" | "bodyweight_reps";
  position: number;
  planned_rest_seconds?: number | null;
  created_at: string;
};

type WorkoutSetRow = {
  id: string;
  user_id: string;
  workout_exercise_id: string;
  set_number: number;
  repetitions: number;
  load_lb: number | null;
  set_type: "warm_up" | "working" | "drop" | "failure" | "amrap";
  completed: boolean;
  notes: string;
  created_at: string;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      account_deletion_requests: {
        Row: {
          user_id: string;
          requested_at: string;
          delete_after: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          display_name: string | null;
          age_years: number | null;
          height_cm: number | null;
          timezone: string;
          preferred_units: "metric" | "imperial";
          onboarding_completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name?: string | null;
          age_years?: number | null;
          height_cm?: number | null;
          timezone?: string;
          preferred_units?: "metric" | "imperial";
          onboarding_completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string | null;
          age_years?: number | null;
          height_cm?: number | null;
          timezone?: string;
          preferred_units?: "metric" | "imperial";
          onboarding_completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      body_measurements: {
        Row: {
          id: string;
          user_id: string;
          check_in_id: string | null;
          check_in_date: string | null;
          notes: string;
          measurement_type: "weight" | "waist" | "body_fat";
          value: number;
          unit: "kg" | "cm" | "percent";
          measured_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          check_in_id?: string | null;
          check_in_date?: string | null;
          notes?: string;
          measurement_type: "weight" | "waist" | "body_fat";
          value: number;
          unit: "kg" | "cm" | "percent";
          measured_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          check_in_id?: string | null;
          check_in_date?: string | null;
          notes?: string;
          measurement_type?: "weight" | "waist" | "body_fat";
          value?: number;
          unit?: "kg" | "cm" | "percent";
          measured_at?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      goals: {
        Row: {
          id: string;
          user_id: string;
          goal_type: "lose" | "maintain" | "gain";
          current_weight_kg: number;
          target_weight_kg: number;
          goal_pace_kg_per_week: number;
          activity_level:
            | "sedentary"
            | "lightly_active"
            | "moderately_active"
            | "very_active"
            | "extremely_active";
          effective_from: string;
          effective_to: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          goal_type: "lose" | "maintain" | "gain";
          current_weight_kg: number;
          target_weight_kg: number;
          goal_pace_kg_per_week?: number;
          activity_level:
            | "sedentary"
            | "lightly_active"
            | "moderately_active"
            | "very_active"
            | "extremely_active";
          effective_from?: string;
          effective_to?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          goal_type?: "lose" | "maintain" | "gain";
          current_weight_kg?: number;
          target_weight_kg?: number;
          goal_pace_kg_per_week?: number;
          activity_level?:
            | "sedentary"
            | "lightly_active"
            | "moderately_active"
            | "very_active"
            | "extremely_active";
          effective_from?: string;
          effective_to?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      daily_targets: {
        Row: {
          id: string;
          user_id: string;
          calories: number;
          protein_g: number;
          carbohydrates_g: number;
          fat_g: number;
          source: "estimated" | "manual";
          calculation_method: string;
          calculation_inputs: Json;
          effective_from: string;
          effective_to: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          calories: number;
          protein_g: number;
          carbohydrates_g: number;
          fat_g: number;
          source: "estimated" | "manual";
          calculation_method: string;
          calculation_inputs?: Json;
          effective_from?: string;
          effective_to?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          calories?: number;
          protein_g?: number;
          carbohydrates_g?: number;
          fat_g?: number;
          source?: "estimated" | "manual";
          calculation_method?: string;
          calculation_inputs?: Json;
          effective_from?: string;
          effective_to?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      exercise_library: {
        Row: ExerciseRow;
        Insert: {
          id?: string;
          slug: string;
          name: string;
          description?: string;
          primary_muscle: WorkoutMuscleGroup;
          secondary_muscles?: WorkoutMuscleGroup[];
          equipment: WorkoutEquipment;
          category: WorkoutCategory;
          instructions?: string[];
          default_measurement_type: ExerciseRow["default_measurement_type"];
          created_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          name?: string;
          description?: string;
          primary_muscle?: WorkoutMuscleGroup;
          secondary_muscles?: WorkoutMuscleGroup[];
          equipment?: WorkoutEquipment;
          category?: WorkoutCategory;
          instructions?: string[];
          default_measurement_type?: ExerciseRow["default_measurement_type"];
          created_at?: string;
        };
        Relationships: [];
      };
      custom_exercises: {
        Row: CustomExerciseRow;
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          description?: string;
          primary_muscle: WorkoutMuscleGroup;
          secondary_muscles?: WorkoutMuscleGroup[];
          equipment: WorkoutEquipment;
          category: WorkoutCategory;
          instructions?: string[];
          default_measurement_type: ExerciseRow["default_measurement_type"];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          description?: string;
          primary_muscle?: WorkoutMuscleGroup;
          secondary_muscles?: WorkoutMuscleGroup[];
          equipment?: WorkoutEquipment;
          category?: WorkoutCategory;
          instructions?: string[];
          default_measurement_type?: ExerciseRow["default_measurement_type"];
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      workouts: {
        Row: WorkoutRow;
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          notes?: string;
          status?: WorkoutRow["status"];
          started_at?: string;
          completed_at?: string | null;
          timezone: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          notes?: string;
          status?: WorkoutRow["status"];
          started_at?: string;
          completed_at?: string | null;
          timezone?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      workout_schedule: {
        Row: {
          id: string;
          user_id: string;
          local_date: string;
          kind: "workout" | "rest";
          routine_id: string | null;
          routine_name: string | null;
          skipped: boolean;
          workout_id: string | null;
          created_at: string;
        };
        Insert: {
          user_id: string;
          local_date: string;
          kind: "workout" | "rest";
          routine_id: string | null;
          routine_name: string | null;
        };
        Update: {
          local_date?: string;
          skipped?: boolean;
        };
        Relationships: [];
      };
      workout_routines: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          created_at: string;
          updated_at: string;
        };
        Insert: { user_id: string; name: string };
        Update: { name?: string };
        Relationships: [];
      };
      workout_routine_exercises: {
        Row: {
          id: string;
          user_id: string;
          routine_id: string;
          position: number;
          exercise_library_id: string | null;
          custom_exercise_id: string | null;
          set_count: number;
          repetitions: number;
          load_lb: number | null;
          rest_seconds: number;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      workout_exercises: {
        Row: WorkoutExerciseRow;
        Insert: {
          id?: string;
          user_id: string;
          workout_id: string;
          exercise_library_id?: string | null;
          custom_exercise_id?: string | null;
          exercise_name_snapshot: string;
          primary_muscle_snapshot: WorkoutMuscleGroup;
          default_measurement_type_snapshot: ExerciseRow["default_measurement_type"];
          position: number;
          planned_rest_seconds?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          workout_id?: string;
          exercise_library_id?: string | null;
          custom_exercise_id?: string | null;
          exercise_name_snapshot?: string;
          primary_muscle_snapshot?: WorkoutMuscleGroup;
          default_measurement_type_snapshot?: ExerciseRow["default_measurement_type"];
          position?: number;
          planned_rest_seconds?: number | null;
          created_at?: string;
        };
        Relationships: [];
      };
      workout_sets: {
        Row: WorkoutSetRow;
        Insert: {
          id?: string;
          user_id: string;
          workout_exercise_id: string;
          set_number: number;
          repetitions: number;
          load_lb?: number | null;
          set_type?: WorkoutSetRow["set_type"];
          completed?: boolean;
          notes?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          workout_exercise_id?: string;
          set_number?: number;
          repetitions?: number;
          load_lb?: number | null;
          set_type?: WorkoutSetRow["set_type"];
          completed?: boolean;
          notes?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      food_items: {
        Row: FoodItemRow;
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          brand?: string | null;
          source?: "custom";
          source_food_id?: string | null;
          barcode?: string | null;
          serving_description: string;
          serving_size: number;
          serving_unit: "g" | "ml" | "piece";
          nutrient_basis?: "per_serving";
          basis_quantity?: number;
          basis_unit?: "serving";
          calories?: number | null;
          protein_g?: number | null;
          carbohydrates_g?: number | null;
          fat_g?: number | null;
          estimation_confidence?: FoodLogRow["estimation_confidence"];
          estimation_note?: string | null;
          image_url?: string | null;
          source_attribution?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          brand?: string | null;
          source?: "custom";
          source_food_id?: string | null;
          barcode?: string | null;
          serving_description?: string;
          serving_size?: number;
          serving_unit?: "g" | "ml" | "piece";
          nutrient_basis?: "per_serving";
          basis_quantity?: number;
          basis_unit?: "serving";
          calories?: number | null;
          protein_g?: number | null;
          carbohydrates_g?: number | null;
          fat_g?: number | null;
          estimation_confidence?: FoodLogRow["estimation_confidence"];
          estimation_note?: string | null;
          image_url?: string | null;
          source_attribution?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      food_favorites: {
        Row: {
          user_id: string;
          provider: "usda" | "open_food_facts" | "local" | "custom";
          provider_id: string;
          food_item_id: string | null;
          name: string;
          quantity: number;
          quantity_unit: "g" | "ml" | "serving";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          provider: "usda" | "open_food_facts" | "local" | "custom";
          provider_id: string;
          food_item_id?: string | null;
          name: string;
          quantity: number;
          quantity_unit: "g" | "ml" | "serving";
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          provider?: "usda" | "open_food_facts" | "local" | "custom";
          provider_id?: string;
          food_item_id?: string | null;
          name?: string;
          quantity?: number;
          quantity_unit?: "g" | "ml" | "serving";
          updated_at?: string;
        };
        Relationships: [];
      };
      meal_plans: {
        Row: {
          id: string;
          user_id: string;
          planned_date: string;
          meal_type: FoodLogRow["meal_type"];
          name: string;
          recipe_servings: number;
          planned_servings: number;
          ingredients: Json;
          created_at: string;
          copied_from_plan_id: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          planned_date: string;
          meal_type: FoodLogRow["meal_type"];
          name: string;
          recipe_servings: number;
          planned_servings: number;
          ingredients: Json;
          created_at?: string;
          copied_from_plan_id?: string | null;
        };
        Update: {
          planned_date?: string;
          meal_type?: FoodLogRow["meal_type"];
          planned_servings?: number;
        };
        Relationships: [];
      };
      saved_meals: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          servings: number;
          ingredients: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          servings: number;
          ingredients: Json;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      food_logs: {
        Row: FoodLogRow;
        Insert: {
          id?: string;
          user_id: string;
          food_item_id?: string | null;
          food_name_snapshot: string;
          brand_snapshot?: string | null;
          source: FoodLogRow["source"];
          data_type_snapshot?: string | null;
          source_food_id?: string | null;
          barcode?: string | null;
          source_attribution: string;
          meal_type: FoodLogRow["meal_type"];
          serving_description: string;
          serving_size?: number | null;
          serving_unit?: FoodLogRow["serving_unit"];
          nutrient_basis: FoodLogRow["nutrient_basis"];
          basis_quantity: number;
          basis_unit: FoodLogRow["basis_unit"];
          basis_calories?: number | null;
          basis_protein_g?: number | null;
          basis_carbohydrates_g?: number | null;
          basis_fat_g?: number | null;
          quantity: number;
          quantity_unit: FoodLogRow["quantity_unit"];
          calories?: number | null;
          protein_g?: number | null;
          carbohydrates_g?: number | null;
          fat_g?: number | null;
          estimation_confidence?: FoodLogRow["estimation_confidence"];
          estimation_note?: string | null;
          logged_at?: string;
          local_date: string;
          timezone: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          food_item_id?: string | null;
          food_name_snapshot?: string;
          brand_snapshot?: string | null;
          source?: FoodLogRow["source"];
          data_type_snapshot?: string | null;
          source_food_id?: string | null;
          barcode?: string | null;
          source_attribution?: string;
          meal_type?: FoodLogRow["meal_type"];
          serving_description?: string;
          serving_size?: number | null;
          serving_unit?: FoodLogRow["serving_unit"];
          nutrient_basis?: FoodLogRow["nutrient_basis"];
          basis_quantity?: number;
          basis_unit?: FoodLogRow["basis_unit"];
          basis_calories?: number | null;
          basis_protein_g?: number | null;
          basis_carbohydrates_g?: number | null;
          basis_fat_g?: number | null;
          quantity?: number;
          quantity_unit?: FoodLogRow["quantity_unit"];
          calories?: number | null;
          protein_g?: number | null;
          carbohydrates_g?: number | null;
          fat_g?: number | null;
          estimation_confidence?: FoodLogRow["estimation_confidence"];
          estimation_note?: string | null;
          logged_at?: string;
          local_date?: string;
          timezone?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      request_account_deletion: {
        Args: Record<PropertyKey, never>;
        Returns: { requested_at: string; delete_after: string }[];
      };
      cancel_account_deletion: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      purge_due_account_deletions: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      copy_meal_plan_week: { Args: { p_source_week_start: string; p_target_week_start: string }; Returns: number };
      copy_meal_plans: { Args: { p_source_date: string; p_target_date: string }; Returns: number };
      log_meal_plan: { Args: { p_plan_id: string }; Returns: number };
      start_scheduled_workout: {
        Args: { p_id: string };
        Returns: string;
      };
      save_workout_routine: {
        Args: {
          p_id: string | null;
          p_name: string;
          p_exercises: Json;
          p_expected_updated_at: string | null;
        };
        Returns: string;
      };
      start_workout_routine: {
        Args: { p_id: string };
        Returns: string;
      };
      consume_ai_quota: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      save_profile_and_goals: {
        Args: {
          p_display_name: string;
          p_age_years: number;
          p_height_cm: number;
          p_timezone: string;
          p_preferred_units: string;
          p_current_weight_kg: number;
          p_goal_type: string;
          p_target_weight_kg: number;
          p_goal_pace_kg_per_week: number;
          p_activity_level: string;
          p_target_calories: number;
          p_target_protein_g: number;
          p_target_carbohydrates_g: number;
          p_target_fat_g: number;
          p_target_source: string;
          p_calculation_method: string;
          p_calculation_inputs: Json;
        };
        Returns: undefined;
      };
      move_workout_exercise: {
        Args: {
          p_workout_id: string;
          p_exercise_id: string;
          p_direction: number;
        };
        Returns: boolean;
      };
      create_body_progress_checkin: {
        Args: {
          p_local_date: string;
          p_timezone: string;
          p_weight_kg: number;
          p_waist_cm: number | null;
          p_body_fat_percent: number | null;
          p_notes: string;
        };
        Returns: string;
      };
      update_body_progress_checkin: {
        Args: {
          p_check_in_id: string;
          p_local_date: string;
          p_timezone: string;
          p_weight_kg: number;
          p_waist_cm: number | null;
          p_body_fat_percent: number | null;
          p_notes: string;
        };
        Returns: undefined;
      };
      delete_body_progress_checkin: {
        Args: { p_check_in_id: string };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
