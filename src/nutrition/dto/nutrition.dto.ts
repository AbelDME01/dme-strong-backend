import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

export const MEAL_TYPES = ['breakfast', 'lunch', 'snack', 'dinner'] as const;
export type MealType = (typeof MEAL_TYPES)[number];

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export class QueryDayDto {
  @ApiProperty({ example: '2026-12-22', description: 'Local calendar day' })
  @Matches(DAY)
  @IsDateString({ strict: true })
  date: string;
}

export class RepeatMealDto extends QueryDayDto {
  @ApiProperty({ enum: MEAL_TYPES })
  @IsIn(MEAL_TYPES)
  mealType: MealType;
}

export class CreateFoodEntryDto extends RepeatMealDto {
  @ApiProperty({ example: 'Pechuga de pollo' })
  @IsString()
  @Length(1, 200)
  name: string;

  @ApiProperty({ example: 180 })
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0.1)
  @Max(5000)
  grams: number;

  @ApiProperty({ example: 165 })
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0)
  @Max(1000)
  kcal100g: number;

  @ApiPropertyOptional({ example: 31 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0)
  @Max(100)
  protein100g?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0)
  @Max(100)
  carbs100g?: number;

  @ApiPropertyOptional({ example: 3.6 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0)
  @Max(100)
  fat100g?: number;
}

export class UpdateFoodEntryDto {
  @ApiProperty({ example: 200 })
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0.1)
  @Max(5000)
  grams: number;
}

export class UpsertGoalsDto {
  @ApiProperty({ example: 2400 })
  @IsInt()
  @Min(500)
  @Max(10000)
  kcal: number;

  @ApiProperty({ example: 160 })
  @IsInt()
  @Min(0)
  @Max(1000)
  proteinG: number;

  @ApiProperty({ example: 270 })
  @IsInt()
  @Min(0)
  @Max(2000)
  carbsG: number;

  @ApiProperty({ example: 75 })
  @IsInt()
  @Min(0)
  @Max(1000)
  fatG: number;
}
