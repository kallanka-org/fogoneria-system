import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';

export class CreateBranchDto {
  @ApiProperty({ example: 'Barranco · Malecón' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nombre!: string;

  @ApiPropertyOptional({ example: 'Barranco' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  nombreCorto?: string;

  @ApiPropertyOptional({ example: 'Av. Pedro de Osma 320, Barranco' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  direccion?: string;

  @ApiPropertyOptional({ example: '+51 987 111 222' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  telefono?: string;

  @ApiPropertyOptional({ example: 50, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  aforo?: number;
}
