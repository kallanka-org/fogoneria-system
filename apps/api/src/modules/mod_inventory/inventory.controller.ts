import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { InventoryService } from './inventory.service.js';
import { StockAlertsService } from './stock-alerts.service.js';
import { StockStatusQueryDto } from './dto/stock-alerts.dto.js';
import { MovementsQueryDto } from './dto/movements-query.dto.js';
import {
  CreateInventoryItemDto,
  CreateManualMovementDto,
  SaveRecipeDto,
} from './dto/inventory-write.dto.js';

@ApiTags('inventory')
@ApiBearerAuth()
@Controller('inventory')
export class InventoryController {
  constructor(
    private readonly stockAlerts: StockAlertsService,
    private readonly inventory: InventoryService,
  ) {}

  @Get('stock')
  @ApiOperation({ summary: 'Semáforo de stock por insumo y sucursal' })
  status(@Query() query: StockStatusQueryDto) {
    return this.stockAlerts.status(query);
  }

  @Post('items')
  @Roles('ADMIN_GLOBAL', 'GERENTE_SUCURSAL')
  @HttpCode(201)
  @ApiOperation({ summary: 'Crea un insumo y su stock inicial en la sucursal' })
  createItem(@Body() dto: CreateInventoryItemDto) {
    return this.inventory.createItem(dto);
  }

  @Get('movements')
  @ApiOperation({ summary: 'Kardex: entradas, salidas, ajustes y mermas' })
  movements(@Query() query: MovementsQueryDto) {
    return this.inventory.listMovements(query);
  }

  @Post('movements')
  @Roles('ADMIN_GLOBAL', 'GERENTE_SUCURSAL')
  @HttpCode(201)
  @ApiOperation({ summary: 'Registra una entrada, salida, merma o ajuste de stock' })
  createMovement(@Body() dto: CreateManualMovementDto) {
    return this.inventory.createManualMovement(dto);
  }

  @Get('recipes')
  @ApiOperation({ summary: 'Lista platos activos con sus escandallos (recetas)' })
  recipes() {
    return this.inventory.listRecipes();
  }

  @Put('recipes/:platoId')
  @Roles('ADMIN_GLOBAL', 'GERENTE_SUCURSAL')
  @ApiOperation({ summary: 'Guarda la receta (escandallo) de un plato y recalcula su costo' })
  saveRecipe(
    @Param('platoId', ParseUUIDPipe) platoId: string,
    @Body() dto: SaveRecipeDto,
  ) {
    return this.inventory.saveRecipe(platoId, dto);
  }

  @Post('alerts/check')
  @Roles('ADMIN_GLOBAL', 'GERENTE_SUCURSAL')
  @ApiOperation({ summary: 'Recalcula y envía las alertas de stock (manual)' })
  check(@Query() query: StockStatusQueryDto) {
    return this.stockAlerts.checkAlerts(query);
  }
}
