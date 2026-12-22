import { NotFoundException, ValidationPipe } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { CreateFoodEntryDto, QueryDayDto } from './dto/nutrition.dto';
import { FoodEntry, NutritionService, sumEntries } from './nutrition.service';

const USER = 'user-123';
const food = (over: Partial<FoodEntry> = {}): FoodEntry => ({
  id: 'e1',
  eaten_on: '2026-12-22',
  meal_type: 'lunch',
  name: 'Pollo',
  grams: 180,
  kcal_100g: 165,
  protein_100g: 31,
  carbs_100g: 0,
  fat_100g: 3.6,
  ...over,
});

/** Chainable query builder; awaiting any query yields the next queued result. */
function setup(...results: { data: unknown; error?: unknown }[]) {
  const qb: any = {};
  for (const m of [
    'select',
    'insert',
    'update',
    'upsert',
    'delete',
    'eq',
    'lt',
    'order',
    'limit',
    'single',
    'maybeSingle',
  ])
    qb[m] = jest.fn().mockReturnValue(qb);
  qb.then = (resolve: any) => resolve({ error: null, ...results.shift() });
  const service = new NutritionService({
    getAdminClient: () => ({ from: () => qb }),
  } as unknown as SupabaseService);
  return { service, qb };
}

describe('sumEntries', () => {
  it('adds up a whole plate', () => {
    expect(
      sumEntries([
        food(),
        food({
          grams: 200,
          kcal_100g: 130,
          protein_100g: 2.7,
          carbs_100g: 28,
          fat_100g: 0.3,
        }),
      ]),
    ).toEqual({ kcal: 557, protein_g: 61, carbs_g: 56, fat_g: 7 });
  });

  it('rounds the total, not each food', () => {
    const tiny = food({ grams: 1, kcal_100g: 40 }); // 0.4 kcal each
    expect(sumEntries(Array<FoodEntry>(10).fill(tiny)).kcal).toBe(4);
  });

  it('is zero for an empty day', () => {
    expect(sumEntries([]).kcal).toBe(0);
  });
});

describe('NutritionService', () => {
  it('getDay returns entries, totals and null goals when unset', async () => {
    const { service, qb } = setup({ data: [food()] }, { data: null });
    const day = await service.getDay(USER, '2026-12-22');
    expect(day.goals).toBeNull();
    expect(day.totals.kcal).toBe(297);
    expect(qb.eq).toHaveBeenCalledWith('user_id', USER);
  });

  it.each([
    ['updateEntry', (s: NutritionService) => s.updateEntry('e1', USER, 50)],
    ['removeEntry', (s: NutritionService) => s.removeEntry('e1', USER)],
  ])('%s is scoped to the owner and 404s otherwise', async (_n, call) => {
    const { service, qb } = setup({ data: null });
    await expect(call(service)).rejects.toThrow(NotFoundException);
    expect(qb.eq).toHaveBeenCalledWith('user_id', USER);
  });

  it('repeatMeal copies the last meal onto the new day', async () => {
    const source = { name: 'Avena', grams: 60, kcal_100g: 370 };
    const { service, qb } = setup(
      { data: { eaten_on: '2026-12-20' } },
      { data: [source] },
      { data: [food()] },
    );
    await service.repeatMeal(USER, {
      date: '2026-12-22',
      mealType: 'breakfast',
    });
    expect(qb.lt).toHaveBeenCalledWith('eaten_on', '2026-12-22');
    expect(qb.insert).toHaveBeenCalledWith([
      {
        ...source,
        user_id: USER,
        eaten_on: '2026-12-22',
        meal_type: 'breakfast',
      },
    ]);
  });

  it('repeatMeal 404s when there is nothing to copy', async () => {
    const { service, qb } = setup({ data: null });
    await expect(
      service.repeatMeal(USER, { date: '2026-12-22', mealType: 'dinner' }),
    ).rejects.toThrow(NotFoundException);
    expect(qb.insert).not.toHaveBeenCalled();
  });
});

describe('nutrition DTOs', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const valid = {
    date: '2026-12-22',
    mealType: 'lunch',
    name: 'Pollo',
    grams: 180,
    kcal100g: 165,
  };
  const check = (value: unknown, metatype: any = CreateFoodEntryDto) =>
    pipe.transform(value, { type: 'body', metatype });

  it('accepts a valid entry', async () => {
    await expect(check(valid)).resolves.toMatchObject(valid);
  });

  it.each([
    ['an impossible date', { date: '2026-02-31' }],
    ['a date with time', { date: '2026-12-22T10:00:00Z' }],
    ['an unknown meal', { mealType: 'brunch' }],
    ['zero grams', { grams: 0 }],
    ['more than 100 g of protein per 100 g', { protein100g: 101 }],
    ['a user_id override', { user_id: 'other' }],
  ])('rejects %s', async (_n, over) => {
    await expect(check({ ...valid, ...over })).rejects.toThrow();
  });

  it('requires the day in the query', async () => {
    await expect(check({}, QueryDayDto)).rejects.toThrow();
  });
});
