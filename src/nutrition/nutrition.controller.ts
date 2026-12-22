import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import {
  CreateFoodEntryDto,
  QueryDayDto,
  RepeatMealDto,
  UpdateFoodEntryDto,
  UpsertGoalsDto,
} from './dto/nutrition.dto';
import { NutritionService } from './nutrition.service';

interface AuthUser {
  userId: string;
  email: string;
  role: string;
}

@ApiTags('nutrition')
@ApiBearerAuth()
@Controller('nutrition')
export class NutritionController {
  constructor(private readonly nutritionService: NutritionService) {}

  @Get('day')
  @ApiOperation({ summary: 'Food entries, totals and goals for one day' })
  getDay(@CurrentUser() user: AuthUser, @Query() query: QueryDayDto) {
    return this.nutritionService.getDay(user.userId, query.date);
  }

  @Put('goals')
  @ApiOperation({ summary: 'Set daily kcal and macro goals' })
  upsertGoals(@CurrentUser() user: AuthUser, @Body() dto: UpsertGoalsDto) {
    return this.nutritionService.upsertGoals(user.userId, dto);
  }

  @Post('entries')
  @ApiOperation({ summary: 'Log a food' })
  createEntry(@CurrentUser() user: AuthUser, @Body() dto: CreateFoodEntryDto) {
    return this.nutritionService.createEntry(user.userId, dto);
  }

  @Patch('entries/:id')
  @ApiOperation({ summary: 'Change the grams of a logged food' })
  updateEntry(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFoodEntryDto,
  ) {
    return this.nutritionService.updateEntry(id, user.userId, dto.grams);
  }

  @Delete('entries/:id')
  @ApiOperation({ summary: 'Delete a logged food' })
  removeEntry(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.nutritionService.removeEntry(id, user.userId);
  }

  @Post('repeat')
  @ApiOperation({ summary: 'Copy a meal from the last day that has it' })
  repeatMeal(@CurrentUser() user: AuthUser, @Body() dto: RepeatMealDto) {
    return this.nutritionService.repeatMeal(user.userId, dto);
  }
}
