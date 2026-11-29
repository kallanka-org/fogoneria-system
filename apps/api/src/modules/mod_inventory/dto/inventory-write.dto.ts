import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

const MANUAL_TYPES = ['ENTRADA', 'SALIDA', 'AJUSTE', 'MERMA'] as const;
export type TipoMovimientoManual = (typeof MANUAL_TYPES)[number];

export class CreateInventoryItemDto {
  @ApiProperty({ example: 'Pechuga de pollo' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nombre!: string;

  @ApiPropertyOptional({ example: 'Carnes' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  categoria?: string;

  @ApiProperty({ example: 'kg' })
  @IsString()
  @MinLength(1)
  @MaxLength(20)
  unidad!: string;

  @ApiPropertyOptional({ example: 18.5 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1_000_000)
  costoPromedio?: number;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1_000_000)
  stockInicial?: number;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1_000_000)
  stockMinimo?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  sucursalId?: string;
}

export class CreateManualMovementDto {
  @ApiProperty()
  @IsUUID()
  insumoId!: string;

  @ApiProperty({ enum: MANUAL_TYPES })
  @IsIn(MANUAL_TYPES)
  tipo!: TipoMovimientoManual;

  @ApiProperty({ example: 5 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1_000_000)
  cantidad!: number;

  @ApiProperty({ example: 'Compra a proveedor semanal' })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  motivo!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  sucursalId?: string;
}

export class RecipeLineDto {
  @ApiProperty()
  @IsUUID()
  insumoId!: string;

  @ApiProperty({ example: 0.25 })
  @Type(() => Number)
  @IsNumber()
  @Min(0.001)
  @Max(10_000)
  cantidadPorPlato!: number;

  @ApiPropertyOptional({ example: 'kg' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  unidad?: string;
}

export class SaveRecipeDto {
  @ApiProperty({ type: [RecipeLineDto] })
  @IsArray()
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => RecipeLineDto)
  lineas!: RecipeLineDto[];
}
