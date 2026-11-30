import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  bloque_turno,
  estado_asistencia,
} from '../../../generated/prisma/enums.js';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export class SucursalQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  sucursalId?: string;
}

export class ListEmployeesQueryDto extends SucursalQueryDto {
  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @Transform(({ value }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  activo?: boolean;
}

export class CreateEmployeeDto extends SucursalQueryDto {
  @ApiProperty({ example: 'Lucía Mendoza', maxLength: 120 })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nombre!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  rolId!: string;
}

export class UpdateEmployeeDto {
  @ApiPropertyOptional({ example: 'Lucía Mendoza', maxLength: 120 })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nombre?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  rolId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}

export class CreateRoleDto {
  @ApiProperty({ example: 'Parrillero', maxLength: 80 })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  nombre!: string;

  @ApiPropertyOptional({ example: 'Encargado de brasas y cortes', maxLength: 240 })
  @IsOptional()
  @IsString()
  @MaxLength(240)
  descripcion?: string;
}

export class UpdateRoleDto {
  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  nombre?: string;

  @ApiPropertyOptional({ maxLength: 240 })
  @IsOptional()
  @IsString()
  @MaxLength(240)
  descripcion?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}

export class ListDayQueryDto extends SucursalQueryDto {
  @ApiPropertyOptional({ example: '2026-11-06', description: 'Día en hora de Lima' })
  @IsOptional()
  @IsString()
  @Matches(FECHA, { message: 'fecha debe ser YYYY-MM-DD' })
  fecha?: string;
}

export class CreateShiftDto extends SucursalQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  empleadoId!: string;

  @ApiProperty({ example: '2026-11-07' })
  @IsString()
  @Matches(FECHA, { message: 'fecha debe ser YYYY-MM-DD' })
  fecha!: string;

  @ApiProperty({ enum: bloque_turno })
  @IsEnum(bloque_turno)
  bloque!: bloque_turno;
}

export class MarkAttendanceDto extends SucursalQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  empleadoId!: string;

  @ApiPropertyOptional({ example: '2026-11-06' })
  @IsOptional()
  @IsString()
  @Matches(FECHA, { message: 'fecha debe ser YYYY-MM-DD' })
  fecha?: string;

  @ApiProperty({ enum: estado_asistencia })
  @IsEnum(estado_asistencia)
  estado!: estado_asistencia;

  @ApiPropertyOptional({ example: '2026-11-06T13:02:00.000Z' })
  @IsOptional()
  @IsDateString()
  horaEntrada?: string;

  @ApiPropertyOptional({ example: '2026-11-06T22:30:00.000Z' })
  @IsOptional()
  @IsDateString()
  horaSalida?: string;

  @ApiPropertyOptional({ example: 'PIN', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  fuente?: string;
}

export class CalculateTipsDto extends SucursalQueryDto {
  @ApiPropertyOptional({ example: '2026-11-06', description: 'Por defecto, hoy en Lima' })
  @IsOptional()
  @IsString()
  @Matches(FECHA, { message: 'fecha debe ser YYYY-MM-DD' })
  fecha?: string;
}
