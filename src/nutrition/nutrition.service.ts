import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import {
  CreateFoodEntryDto,
  MealType,
  RepeatMealDto,
  UpsertGoalsDto,
} from './dto/nutrition.dto';

export interface FoodEntry {
  id: string;
  eaten_on: string;
  meal_type: MealType;
  name: string;
  grams: number;
  kcal_100g: number;
  protein_100g: number;
  carbs_100g: number;
  fat_100g: number;
}

const ENTRY_COLUMNS =
  'id, eaten_on, meal_type, name, grams, kcal_100g, protein_100g, carbs_100g, fat_100g';

/** Sums first and rounds once, so many small foods don't accumulate error. */
export function sumEntries(entries: FoodEntry[]) {
  const total = (
    key: 'kcal_100g' | 'protein_100g' | 'carbs_100g' | 'fat_100g',
  ) => Math.round(entries.reduce((acc, e) => acc + e.grams * e[key], 0) / 100);

  return {
    kcal: total('kcal_100g'),
    protein_g: total('protein_100g'),
    carbs_g: total('carbs_100g'),
    fat_g: total('fat_100g'),
  };
}

@Injectable()
export class NutritionService {
  constructor(private readonly supabaseService: SupabaseService) {}

  // Admin client bypasses RLS: every query below MUST filter by user_id.
  private get client() {
    return this.supabaseService.getAdminClient();
  }

  async getDay(userId: string, date: string) {
    const [entries, goals] = await Promise.all([
      this.client
        .from('food_entries')
        .select(ENTRY_COLUMNS)
        .eq('user_id', userId)
        .eq('eaten_on', date)
        .order('created_at', { ascending: true }),
      this.client
        .from('nutrition_goals')
        .select('kcal, protein_g, carbs_g, fat_g')
        .eq('user_id', userId)
        .maybeSingle(),
    ]);
    if (entries.error)
      throw new InternalServerErrorException(entries.error.message);
    if (goals.error)
      throw new InternalServerErrorException(goals.error.message);

    const rows = (entries.data ?? []) as FoodEntry[];
    return { date, goals: goals.data, entries: rows, totals: sumEntries(rows) };
  }

  async upsertGoals(userId: string, dto: UpsertGoalsDto) {
    const { data, error } = await this.client
      .from('nutrition_goals')
      .upsert({
        user_id: userId,
        kcal: dto.kcal,
        protein_g: dto.proteinG,
        carbs_g: dto.carbsG,
        fat_g: dto.fatG,
        updated_at: new Date().toISOString(),
      })
      .select('kcal, protein_g, carbs_g, fat_g')
      .single();
    if (error) throw new InternalServerErrorException(error.message);
    return data;
  }

  async createEntry(userId: string, dto: CreateFoodEntryDto) {
    const { data, error } = await this.client
      .from('food_entries')
      .insert({
        user_id: userId,
        eaten_on: dto.date,
        meal_type: dto.mealType,
        name: dto.name,
        grams: dto.grams,
        kcal_100g: dto.kcal100g,
        protein_100g: dto.protein100g ?? 0,
        carbs_100g: dto.carbs100g ?? 0,
        fat_100g: dto.fat100g ?? 0,
      })
      .select(ENTRY_COLUMNS)
      .single();
    if (error) throw new InternalServerErrorException(error.message);
    return data;
  }

  async updateEntry(id: string, userId: string, grams: number) {
    const { data, error } = await this.client
      .from('food_entries')
      .update({ grams })
      .eq('id', id)
      .eq('user_id', userId)
      .select(ENTRY_COLUMNS)
      .maybeSingle();
    if (error) throw new InternalServerErrorException(error.message);
    if (!data) throw new NotFoundException('Food entry not found');
    return data;
  }

  async removeEntry(id: string, userId: string) {
    const { data, error } = await this.client
      .from('food_entries')
      .delete()
      .eq('id', id)
      .eq('user_id', userId)
      .select('id')
      .maybeSingle();
    if (error) throw new InternalServerErrorException(error.message);
    if (!data) throw new NotFoundException('Food entry not found');
    return { message: 'Food entry deleted successfully' };
  }

  /** Copies the same meal from the most recent earlier day that has it. */
  async repeatMeal(userId: string, { date, mealType }: RepeatMealDto) {
    const { data: last, error: lastError } = await this.client
      .from('food_entries')
      .select('eaten_on')
      .eq('user_id', userId)
      .eq('meal_type', mealType)
      .lt('eaten_on', date)
      .order('eaten_on', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (lastError) throw new InternalServerErrorException(lastError.message);
    if (!last) throw new NotFoundException('No previous meal to repeat');

    const { data: source, error: sourceError } = await this.client
      .from('food_entries')
      .select('name, grams, kcal_100g, protein_100g, carbs_100g, fat_100g')
      .eq('user_id', userId)
      .eq('meal_type', mealType)
      .eq('eaten_on', last.eaten_on);
    if (sourceError)
      throw new InternalServerErrorException(sourceError.message);

    const { data, error } = await this.client
      .from('food_entries')
      .insert(
        (source ?? []).map((food) => ({
          ...food,
          user_id: userId,
          eaten_on: date,
          meal_type: mealType,
        })),
      )
      .select(ENTRY_COLUMNS);
    if (error) throw new InternalServerErrorException(error.message);
    return data;
  }
}
