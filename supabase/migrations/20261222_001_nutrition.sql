-- Nutrition: daily goals and food diary.

CREATE TABLE IF NOT EXISTS public.nutrition_goals (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  kcal INTEGER NOT NULL CHECK (kcal BETWEEN 500 AND 10000),
  protein_g INTEGER NOT NULL CHECK (protein_g BETWEEN 0 AND 1000),
  carbs_g INTEGER NOT NULL CHECK (carbs_g BETWEEN 0 AND 2000),
  fat_g INTEGER NOT NULL CHECK (fat_g BETWEEN 0 AND 1000),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One row per food. A "meal" is every row sharing (user_id, eaten_on, meal_type).
-- Values are a per-100 g snapshot, so changing the grams never needs the source.
CREATE TABLE IF NOT EXISTS public.food_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- DATE in the user's own calendar, sent by the client: no time zone maths.
  eaten_on DATE NOT NULL,
  meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'snack', 'dinner')),
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200),
  grams NUMERIC(6,1) NOT NULL CHECK (grams > 0 AND grams <= 5000),
  kcal_100g NUMERIC(5,1) NOT NULL CHECK (kcal_100g BETWEEN 0 AND 1000),
  protein_100g NUMERIC(4,1) NOT NULL DEFAULT 0 CHECK (protein_100g BETWEEN 0 AND 100),
  carbs_100g NUMERIC(4,1) NOT NULL DEFAULT 0 CHECK (carbs_100g BETWEEN 0 AND 100),
  fat_100g NUMERIC(4,1) NOT NULL DEFAULT 0 CHECK (fat_100g BETWEEN 0 AND 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_food_entries_user_day
  ON public.food_entries(user_id, eaten_on DESC);

ALTER TABLE public.nutrition_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "nutrition_goals_own" ON public.nutrition_goals
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "food_entries_own" ON public.food_entries
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Explicit: new tables are not always exposed to the Data API by default.
GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.nutrition_goals, public.food_entries
  TO authenticated, service_role;
