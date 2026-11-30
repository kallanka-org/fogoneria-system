import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcryptjs';
import { PrismaClient } from '../src/generated/prisma/client.js';

/** Contraseña única de los usuarios demo (ver README de la API). */
const DEMO_PASSWORD_HASH = bcrypt.hashSync('Fogoneria123!', 12);

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL no está definida');
}

const adapter = new PrismaPg(connectionString, { schema: 'fogoneria' });
const prisma = new PrismaClient({ adapter });

const now = new Date();
const day = (offset: number) =>
  new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + offset));
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000);
const timeOnly = (hours: number, minutes = 0) =>
  new Date(Date.UTC(1970, 0, 1, hours, minutes, 0, 0));

/** Generador determinista de UUID v4 RFC 4122 válidos para el seed. */
const mkUuid = (prefix8: string, mid4: string, seq: number): string =>
  `${prefix8}-${mid4}-4000-8000-${String(seq).padStart(12, '0')}`;

// ---------------------------------------------------------------------------
// IDs estables (RFC 4122 — preservan compatibilidad con tests y documentación)
// ---------------------------------------------------------------------------
const EMPRESA = '11111111-1111-4111-8111-111111111111';
const EMPRESA_CARBON = '11111111-1111-4111-8111-111111111112';
const EMPRESA_MECHE = '11111111-1111-4111-8111-111111111113';
const EMPRESA_NORTE = '11111111-1111-4111-8111-111111111114';

const MIRAFLORES = '22222222-2222-4222-8222-222222222222';
const SURCO = '33333333-3333-4333-8333-333333333333';
const SAN_ISIDRO = '44444444-4444-4444-8444-444444444444';
const BARRANCO_CARBON = '22222222-2222-4222-8222-222222222230';
const JESUS_MARIA_MECHE = '22222222-2222-4222-8222-222222222240';
const TRUJILLO_NORTE = '22222222-2222-4222-8222-222222222250';

const SUPERADMIN = '55555555-5555-4555-8555-555555555555';
const ADMIN = '55555555-5555-4555-8555-555555555556';
const GERENTE = '55555555-5555-4555-8555-555555555557';
const COCINERO = '55555555-5555-4555-8555-555555555558';
const MESERO = '55555555-5555-4555-8555-555555555559';
const CAJERO = '55555555-5555-4555-8555-555555555560';
const GERENTE_SURCO = '55555555-5555-4555-8555-555555555561';
const MESERO_SURCO = '55555555-5555-4555-8555-555555555562';
const CAJERO_SURCO = '55555555-5555-4555-8555-555555555563';
const ADMIN_CARBON = '55555555-5555-4555-8555-555555555570';
const ADMIN_MECHE = '55555555-5555-4555-8555-555555555571';
const ADMIN_NORTE = '55555555-5555-4555-8555-555555555572';

const CAT_ENTRADAS = '66666666-6666-4666-8666-666666666661';
const CAT_PARRILLAS = '66666666-6666-4666-8666-666666666662';
const CAT_BEBIDAS = '66666666-6666-4666-8666-666666666663';
const CAT_POSTRES = '66666666-6666-4666-8666-666666666664';
const CAT_CARBON_BRASA = '66666666-6666-4666-8666-666666666671';

const ANTICUCHOS = '88888888-8888-4888-8888-888888888881';
const TEQUENOS = '88888888-8888-4888-8888-888888888882';
const CHORIZO = '88888888-8888-4888-8888-888888888883';
const BIFE = '88888888-8888-4888-8888-888888888884';
const COSTILLAR = '88888888-8888-4888-8888-888888888885';
const LOMO = '88888888-8888-4888-8888-888888888886';
const POLLO_BRASA = '88888888-8888-4888-8888-888888888887';
const AJI = '88888888-8888-4888-8888-888888888888';
const PISCO = '88888888-8888-4888-8888-888888888889';
const CHICHA = '88888888-8888-4888-8888-888888888890';
const SUSPIRO = '88888888-8888-4888-8888-888888888891';
const PICARONES = '88888888-8888-4888-8888-888888888892';
const CARBON_PARRILLA = '88888888-8888-4888-8888-888888888899';

const CARTA = '99999999-9999-4999-8999-999999999991';
const DELIVERY = '99999999-9999-4999-8999-999999999992';
const EVENTOS = '99999999-9999-4999-8999-999999999993';
const CARTA_CARBON = '99999999-9999-4999-8999-999999999995';

const GRUPO_COCCION = '77777777-7777-4777-8777-777777777771';
const GRUPO_GUARNICION = '77777777-7777-4777-8777-777777777772';
const GRUPO_EXTRAS = '77777777-7777-4777-8777-777777777773';

const OPT_JUGOSO = '77777777-7777-4777-8777-777777777801';
const OPT_TRES_CUARTOS = '77777777-7777-4777-8777-777777777802';
const OPT_BIEN_COCIDO = '77777777-7777-4777-8777-777777777803';
const OPT_PAPAS = '77777777-7777-4777-8777-777777777804';
const OPT_ENSALADA = '77777777-7777-4777-8777-777777777805';
const OPT_ARROZ = '77777777-7777-4777-8777-777777777806';
const OPT_CHIMICHURRI = '77777777-7777-4777-8777-777777777807';
const OPT_HUEVO = '77777777-7777-4777-8777-777777777808';
const OPT_QUESO = '77777777-7777-4777-8777-777777777809';

const COMBO_PARRILLA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01';
const COMBO_DUO = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02';
const COMBO_EJECUTIVO = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03';

const CUPON_BRASA10 = 'cccccccc-cccc-4ccc-8ccc-cccccccccc01';
const CUPON_PISCO5 = 'cccccccc-cccc-4ccc-8ccc-cccccccccc02';
const CUPON_PARRILLA20 = 'cccccccc-cccc-4ccc-8ccc-cccccccccc03';

const PROV_CARNES = 'dddddddd-dddd-4ddd-8ddd-dddddddddd01';
const PROV_AGRO = 'dddddddd-dddd-4ddd-8ddd-dddddddddd02';
const PROV_CARBON = 'dddddddd-dddd-4ddd-8ddd-dddddddddd03';
const PROV_LICORES = 'dddddddd-dddd-4ddd-8ddd-dddddddddd04';

const INS_BIFE = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1';
const INS_LOMO = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2';
const INS_CORAZON = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee3';
const INS_COSTILLA = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee4';
const INS_POLLO = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee5';
const INS_CARBON = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee6';
const INS_PAPA = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee7';
const INS_AJI = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee8';
const INS_LIMON = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee9';
const INS_PISCO = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee10';
const INS_MAIZ = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee11';
const INS_LECHE = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee12';

const ROL_GERENTE = '10101010-1010-4010-8010-101010101009';
const ROL_MOZO = '10101010-1010-4010-8010-101010101010';
const ROL_COCINERO = '20202020-2020-4020-8020-202020202020';
const ROL_BARMAN = '30303030-3030-4030-8030-303030303030';
const ROL_CAJERO = '40404040-4040-4040-8040-404040404040';
const ROL_ANFITRION = '50505050-5050-4050-8050-505050505050';

const EMP_ROSA = '11111111-2222-4333-8444-555555555551';
const EMP_LUIS = '11111111-2222-4333-8444-555555555552';
const EMP_ANA = '11111111-2222-4333-8444-555555555553';
const EMP_PEDRO = '11111111-2222-4333-8444-555555555554';
const EMP_MATEO = '11111111-2222-4333-8444-555555555555';
const EMP_ELENA = '11111111-2222-4333-8444-555555555556';
const EMP_SURCO_1 = '11111111-2222-4333-8444-555555555561';
const EMP_SURCO_2 = '11111111-2222-4333-8444-555555555562';
const EMP_SURCO_3 = '11111111-2222-4333-8444-555555555563';

const MESA_M = (n: number) => mkUuid('20000000', '0000', n);
const MESA_S = (n: number) => mkUuid('20000000', '0001', n);
const MESA_C = (n: number) => mkUuid('20000000', '0002', n);

const LEGACY_EMPRESA_ID = '11111111-1111-1111-1111-111111111111';

/**
 * Seed limpio solo con tablas maestras y estructurales (0 datos transaccionales):
 * empresas, sucursales, usuarios, catálogo, precios, promociones base,
 * proveedores/insumos/recetas/stocks, configuración CRM, roles/empleados y mesas LIBRE.
 */
async function main() {
  const legacy = await prisma.empresas.findUnique({
    where: { id: LEGACY_EMPRESA_ID },
    select: { id: true },
  });
  if (legacy) {
    throw new Error(
      [
        'Se detectó el dataset demo con UUIDs legacy (no RFC 4122).',
        'Para evitar duplicados, recrea la base de datos:',
        '  pnpm --filter api db:reset',
        '  o, si usas Docker: docker compose down -v && docker compose up --build',
      ].join('\n'),
    );
  }

  // 1. EMPRESAS
  await prisma.empresas.createMany({
    data: [
      {
        id: EMPRESA,
        nombre_legal: 'La Fogonería Brasa & Parrilla S.A.C.',
        nombre_comercial: 'Fogoneria Demo',
        ruc: '20123456786',
        limite_sucursales: 3,
        modulos_habilitados: [
          'pedidos',
          'carta',
          'inventario',
          'caja',
          'comprobantes',
          'gastos',
          'crm',
          'promociones',
          'asistencia',
          'roles',
          'analiticas',
        ],
        estado: 'ACTIVE',
        plan_actual: 'PROFESIONAL',
        mrr_monto: 299,
        trial_inicio: daysAgo(45),
        trial_fin: daysAgo(31),
      },
      {
        id: EMPRESA_CARBON,
        nombre_legal: 'Parrilladas El Carbón E.I.R.L.',
        nombre_comercial: 'El Carbón Barranco',
        ruc: '20601234561',
        limite_sucursales: 1,
        modulos_habilitados: ['pedidos', 'carta', 'caja', 'comprobantes'],
        estado: 'TRIAL',
        plan_actual: 'TRIAL',
        mrr_monto: 0,
        trial_inicio: daysAgo(5),
        trial_fin: daysAgo(-9),
      },
      {
        id: EMPRESA_MECHE,
        nombre_legal: 'Anticuchería Doña Meche S.R.L.',
        nombre_comercial: 'Doña Meche',
        ruc: '20548791234',
        limite_sucursales: 2,
        modulos_habilitados: ['pedidos', 'carta', 'caja', 'comprobantes', 'inventario'],
        estado: 'ACTIVE',
        plan_actual: 'BASICO',
        mrr_monto: 149,
        trial_inicio: daysAgo(60),
        trial_fin: daysAgo(46),
      },
      {
        id: EMPRESA_NORTE,
        nombre_legal: 'Brasas del Norte S.A.C.',
        nombre_comercial: 'Brasas del Norte',
        ruc: '20609876543',
        limite_sucursales: 3,
        modulos_habilitados: ['pedidos', 'carta', 'caja', 'inventario'],
        estado: 'SUSPENDED',
        plan_actual: 'PROFESIONAL',
        mrr_monto: 0,
        trial_inicio: daysAgo(90),
        trial_fin: daysAgo(76),
      },
    ],
    skipDuplicates: true,
  });

  // 2. SUCURSALES
  await prisma.sucursales.createMany({
    data: [
      {
        id: MIRAFLORES,
        empresa_id: EMPRESA,
        nombre: 'Miraflores · Matriz',
        nombre_corto: 'Miraflores',
        direccion: 'Av. José Pardo 456, Miraflores',
        telefono: '+51 987 654 321',
        aforo: 80,
        es_matriz: true,
        estado: 'ABIERTA',
      },
      {
        id: SURCO,
        empresa_id: EMPRESA,
        nombre: 'Surco · El Polo',
        nombre_corto: 'Surco',
        direccion: 'Av. Encalada 1420, Santiago de Surco',
        telefono: '+51 955 231 884',
        aforo: 60,
        es_matriz: false,
        estado: 'ABIERTA',
      },
      {
        id: SAN_ISIDRO,
        empresa_id: EMPRESA,
        nombre: 'San Isidro · En remodelación',
        nombre_corto: 'San Isidro',
        direccion: 'Av. Conquistadores 890, San Isidro',
        telefono: '+51 944 102 330',
        aforo: 50,
        es_matriz: false,
        estado: 'CERRADA',
      },
      {
        id: BARRANCO_CARBON,
        empresa_id: EMPRESA_CARBON,
        nombre: 'Barranco · Matriz',
        nombre_corto: 'Barranco',
        direccion: 'Jr. Unión 215, Barranco',
        telefono: '+51 991 200 310',
        aforo: 45,
        es_matriz: true,
        estado: 'ABIERTA',
      },
      {
        id: JESUS_MARIA_MECHE,
        empresa_id: EMPRESA_MECHE,
        nombre: 'Jesús María · Matriz',
        nombre_corto: 'Jesús María',
        direccion: 'Av. Garzón 1120, Jesús María',
        telefono: '+51 982 310 445',
        aforo: 40,
        es_matriz: true,
        estado: 'ABIERTA',
      },
      {
        id: TRUJILLO_NORTE,
        empresa_id: EMPRESA_NORTE,
        nombre: 'Trujillo Centro',
        nombre_corto: 'Trujillo',
        direccion: 'Jr. Pizarro 540, Trujillo',
        telefono: '+51 949 777 112',
        aforo: 70,
        es_matriz: true,
        estado: 'CERRADA',
      },
    ],
    skipDuplicates: true,
  });

  // 3. USUARIOS
  await prisma.usuarios.createMany({
    data: [
      { id: SUPERADMIN, empresa_id: null, sucursal_id: null, nombre: 'Superadmin Fogonería', email: 'super@fogoneria.com', password_hash: DEMO_PASSWORD_HASH, rol: 'SUPERADMIN', estado: 'ACTIVO' },
      { id: ADMIN, empresa_id: EMPRESA, sucursal_id: null, nombre: 'Carlos Mendoza (Dueño)', email: 'admin@mirestaurante.com', password_hash: DEMO_PASSWORD_HASH, rol: 'ADMIN_GLOBAL', estado: 'ACTIVO' },
      { id: GERENTE, empresa_id: EMPRESA, sucursal_id: MIRAFLORES, nombre: 'Rosa Quispe', email: 'sucursal@mirestaurante.com', password_hash: DEMO_PASSWORD_HASH, rol: 'GERENTE_SUCURSAL', estado: 'ACTIVO' },
      { id: COCINERO, empresa_id: EMPRESA, sucursal_id: MIRAFLORES, nombre: 'Luis Paredes', email: 'cocina@mirestaurante.com', password_hash: DEMO_PASSWORD_HASH, rol: 'COCINERO', estado: 'ACTIVO' },
      { id: MESERO, empresa_id: EMPRESA, sucursal_id: MIRAFLORES, nombre: 'Ana Beltrán', email: 'mesero@mirestaurante.com', password_hash: DEMO_PASSWORD_HASH, rol: 'MESERO', estado: 'ACTIVO' },
      { id: CAJERO, empresa_id: EMPRESA, sucursal_id: MIRAFLORES, nombre: 'Pedro Salas', email: 'caja@mirestaurante.com', password_hash: DEMO_PASSWORD_HASH, rol: 'CAJERO', estado: 'ACTIVO' },
      { id: GERENTE_SURCO, empresa_id: EMPRESA, sucursal_id: SURCO, nombre: 'Fernando Ruiz', email: 'surco.gerente@mirestaurante.com', password_hash: DEMO_PASSWORD_HASH, rol: 'GERENTE_SUCURSAL', estado: 'ACTIVO' },
      { id: MESERO_SURCO, empresa_id: EMPRESA, sucursal_id: SURCO, nombre: 'Claudia Vega', email: 'surco.mesero@mirestaurante.com', password_hash: DEMO_PASSWORD_HASH, rol: 'MESERO', estado: 'ACTIVO' },
      { id: CAJERO_SURCO, empresa_id: EMPRESA, sucursal_id: SURCO, nombre: 'Marco Díaz', email: 'surco.caja@mirestaurante.com', password_hash: DEMO_PASSWORD_HASH, rol: 'CAJERO', estado: 'ACTIVO' },
      { id: ADMIN_CARBON, empresa_id: EMPRESA_CARBON, sucursal_id: null, nombre: 'Diego Chávez', email: 'admin@elcarbon.pe', password_hash: DEMO_PASSWORD_HASH, rol: 'ADMIN_GLOBAL', estado: 'ACTIVO' },
      { id: ADMIN_MECHE, empresa_id: EMPRESA_MECHE, sucursal_id: null, nombre: 'Mercedes Flores', email: 'admin@donameche.pe', password_hash: DEMO_PASSWORD_HASH, rol: 'ADMIN_GLOBAL', estado: 'ACTIVO' },
      { id: ADMIN_NORTE, empresa_id: EMPRESA_NORTE, sucursal_id: null, nombre: 'Héctor Vargas', email: 'admin@brasasdelnorte.pe', password_hash: DEMO_PASSWORD_HASH, rol: 'ADMIN_GLOBAL', estado: 'ACTIVO' },
    ],
    skipDuplicates: true,
  });

  // 4. CATÁLOGO (categorías, platos y modificadores)
  await prisma.categorias.createMany({
    data: [
      { id: CAT_ENTRADAS, empresa_id: EMPRESA, nombre: 'Entradas', posicion: 1 },
      { id: CAT_PARRILLAS, empresa_id: EMPRESA, nombre: 'Parrillas y Fondos', posicion: 2 },
      { id: CAT_BEBIDAS, empresa_id: EMPRESA, nombre: 'Bebidas', posicion: 3 },
      { id: CAT_POSTRES, empresa_id: EMPRESA, nombre: 'Postres', posicion: 4 },
      { id: CAT_CARBON_BRASA, empresa_id: EMPRESA_CARBON, nombre: 'Parrillas', posicion: 1 },
    ],
    skipDuplicates: true,
  });

  await prisma.platos.createMany({
    data: [
      { id: ANTICUCHOS, empresa_id: EMPRESA, categoria_id: CAT_ENTRADAS, sku: 'ENT-001', nombre: 'Anticuchos de Corazón', descripcion: 'Dos palitos a la brasa con papa dorada, choclo y ají de la casa.', costo_real: 9.5 },
      { id: TEQUENOS, empresa_id: EMPRESA, categoria_id: CAT_ENTRADAS, sku: 'ENT-002', nombre: 'Tequeños de Lomo', descripcion: 'Seis unidades rellenas de lomo saltado con salsa guacamole.', costo_real: 7.2 },
      { id: CHORIZO, empresa_id: EMPRESA, categoria_id: CAT_ENTRADAS, sku: 'ENT-003', nombre: 'Chorizo Artesanal a la Parrilla', descripcion: 'Chorizo finas hierbas a la brasa con chimichurri y pan campesino.', costo_real: 8.4 },
      { id: BIFE, empresa_id: EMPRESA, categoria_id: CAT_PARRILLAS, sku: 'PAR-001', nombre: 'Bife Angosto 300g', descripcion: 'Corte argentino a las brasas de algarrobo con guarnición a elección.', costo_real: 24.5 },
      { id: COSTILLAR, empresa_id: EMPRESA, categoria_id: CAT_PARRILLAS, sku: 'PAR-002', nombre: 'Costillar BBQ a las Brasas', descripcion: 'Costillas de cerdo glaseadas en salsa BBQ artesanal con papas nativas.', costo_real: 21.0 },
      { id: LOMO, empresa_id: EMPRESA, categoria_id: CAT_PARRILLAS, sku: 'PAR-003', nombre: 'Lomo Saltado al Wok', descripcion: 'Lomo fino flambeado al wok con cebolla, tomate, papas amarillas y arroz.', costo_real: 15.8 },
      { id: POLLO_BRASA, empresa_id: EMPRESA, categoria_id: CAT_PARRILLAS, sku: 'PAR-004', nombre: 'Pollo a la Brasa 1/4 + Papas', descripcion: 'Cuarto de pollo marinado 24h con papas fritas y ensalada clásica.', costo_real: 9.8 },
      { id: AJI, empresa_id: EMPRESA, categoria_id: CAT_PARRILLAS, sku: 'PAR-005', nombre: 'Ají de Gallina', descripcion: 'Pechuga deshilachada en crema de ají amarillo, pecanas y arroz.', costo_real: 10.5 },
      { id: PISCO, empresa_id: EMPRESA, categoria_id: CAT_BEBIDAS, sku: 'BEB-001', nombre: 'Pisco Sour Clásico', descripcion: 'Pisco Quebranta, limón sutil recién exprimido y amargo de angostura.', costo_real: 6.2 },
      { id: CHICHA, empresa_id: EMPRESA, categoria_id: CAT_BEBIDAS, sku: 'BEB-002', nombre: 'Chicha Morada Jarra', descripcion: 'Jarra de 1 litro preparada con maíz morado, piña, canela y limón.', costo_real: 3.5 },
      { id: SUSPIRO, empresa_id: EMPRESA, categoria_id: CAT_POSTRES, sku: 'POS-001', nombre: 'Suspiro a la Limeña', descripcion: 'Manjar de yemas con merengue al oporto y canela.', costo_real: 4.8 },
      { id: PICARONES, empresa_id: EMPRESA, categoria_id: CAT_POSTRES, sku: 'POS-002', nombre: 'Picarones con Miel de Chancaca', descripcion: 'Porción de 4 picarones calientes bañados en miel aromática.', costo_real: 3.9 },
      { id: CARBON_PARRILLA, empresa_id: EMPRESA_CARBON, categoria_id: CAT_CARBON_BRASA, sku: 'CAR-001', nombre: 'Parrilla Mixta El Carbón', descripcion: 'Bife, chuleta, chorizo y anticucho con papas doradas.', costo_real: 32.0 },
    ],
    skipDuplicates: true,
  });

  await prisma.grupos_modificadores.createMany({
    data: [
      { id: GRUPO_COCCION, empresa_id: EMPRESA, nombre: 'Término de cocción', obligatorio: true, permite_multiple: false },
      { id: GRUPO_GUARNICION, empresa_id: EMPRESA, nombre: 'Guarnición', obligatorio: true, permite_multiple: false },
      { id: GRUPO_EXTRAS, empresa_id: EMPRESA, nombre: 'Extras de parrilla', obligatorio: false, permite_multiple: true },
    ],
    skipDuplicates: true,
  });

  await prisma.opciones_modificadores.createMany({
    data: [
      { id: OPT_JUGOSO, grupo_id: GRUPO_COCCION, nombre: 'Jugoso', precio_extra: 0 },
      { id: OPT_TRES_CUARTOS, grupo_id: GRUPO_COCCION, nombre: '3/4 (Al punto)', precio_extra: 0 },
      { id: OPT_BIEN_COCIDO, grupo_id: GRUPO_COCCION, nombre: 'Bien cocido', precio_extra: 0 },
      { id: OPT_PAPAS, grupo_id: GRUPO_GUARNICION, nombre: 'Papas nativas fritas', precio_extra: 0 },
      { id: OPT_ENSALADA, grupo_id: GRUPO_GUARNICION, nombre: 'Ensalada fresca', precio_extra: 0 },
      { id: OPT_ARROZ, grupo_id: GRUPO_GUARNICION, nombre: 'Arroz con choclo', precio_extra: 0 },
      { id: OPT_CHIMICHURRI, grupo_id: GRUPO_EXTRAS, nombre: 'Extra chimichurri artesanal', precio_extra: 3 },
      { id: OPT_HUEVO, grupo_id: GRUPO_EXTRAS, nombre: 'Huevo montado', precio_extra: 4 },
      { id: OPT_QUESO, grupo_id: GRUPO_EXTRAS, nombre: 'Queso fundido a la brasa', precio_extra: 6 },
    ],
    skipDuplicates: true,
  });

  await prisma.platos_grupos_modificadores.createMany({
    data: [
      { plato_id: BIFE, grupo_id: GRUPO_COCCION },
      { plato_id: BIFE, grupo_id: GRUPO_GUARNICION },
      { plato_id: BIFE, grupo_id: GRUPO_EXTRAS },
      { plato_id: COSTILLAR, grupo_id: GRUPO_GUARNICION },
      { plato_id: COSTILLAR, grupo_id: GRUPO_EXTRAS },
      { plato_id: LOMO, grupo_id: GRUPO_COCCION },
      { plato_id: LOMO, grupo_id: GRUPO_EXTRAS },
      { plato_id: POLLO_BRASA, grupo_id: GRUPO_GUARNICION },
    ],
    skipDuplicates: true,
  });

  // 5. LISTAS DE PRECIOS
  await prisma.listas_precios.createMany({
    data: [
      { id: CARTA, empresa_id: EMPRESA, nombre: 'Carta Salón', activa: true, vigencia_desde: day(-90), vigencia_hasta: day(275) },
      { id: DELIVERY, empresa_id: EMPRESA, nombre: 'Delivery y Apps', activa: false, vigencia_desde: day(-90), vigencia_hasta: day(275) },
      { id: EVENTOS, empresa_id: EMPRESA, nombre: 'Eventos Corporativos', activa: false, vigencia_desde: day(-30), vigencia_hasta: day(180) },
      { id: CARTA_CARBON, empresa_id: EMPRESA_CARBON, nombre: 'Carta Principal', activa: true, vigencia_desde: day(-30), vigencia_hasta: day(330) },
    ],
    skipDuplicates: true,
  });

  const PRECIOS_CARTA: Record<string, number> = {
    [ANTICUCHOS]: 26,
    [TEQUENOS]: 22,
    [CHORIZO]: 24,
    [BIFE]: 68,
    [COSTILLAR]: 58,
    [LOMO]: 42,
    [POLLO_BRASA]: 28,
    [AJI]: 32,
    [PISCO]: 24,
    [CHICHA]: 18,
    [SUSPIRO]: 18,
    [PICARONES]: 16,
  };

  await prisma.precios_platos.createMany({
    data: [
      ...Object.entries(PRECIOS_CARTA).flatMap(([plato_id, precio]) => [
        { lista_id: CARTA, plato_id, precio },
        { lista_id: DELIVERY, plato_id, precio: Math.round(precio * 1.08) },
        { lista_id: EVENTOS, plato_id, precio: Math.round(precio * 0.92) },
      ]),
      { lista_id: CARTA_CARBON, plato_id: CARBON_PARRILLA, precio: 89 },
    ],
    skipDuplicates: true,
  });

  // 6. PROMOCIONES BASE (combos, reglas horarias y cupones con 0 usos)
  await prisma.combos.createMany({
    data: [
      { id: COMBO_PARRILLA, empresa_id: EMPRESA, nombre: 'Parrilla para Dos', descripcion: 'Bife Angosto + Costillar BBQ + Jarra de Chicha Morada.', precio_fijo: 124 },
      { id: COMBO_DUO, empresa_id: EMPRESA, nombre: 'Dúo Criollo', descripcion: 'Lomo Saltado al Wok + Anticuchos + Jarra de Chicha.', precio_fijo: 76 },
      { id: COMBO_EJECUTIVO, empresa_id: EMPRESA, nombre: 'Almuerzo Ejecutivo', descripcion: 'Pollo a la Brasa 1/4 + Chicha Morada + Suspiro a la Limeña.', precio_fijo: 54 },
    ],
    skipDuplicates: true,
  });

  await prisma.combos_platos.createMany({
    data: [
      { combo_id: COMBO_PARRILLA, plato_id: BIFE, cantidad: 1 },
      { combo_id: COMBO_PARRILLA, plato_id: COSTILLAR, cantidad: 1 },
      { combo_id: COMBO_PARRILLA, plato_id: CHICHA, cantidad: 1 },
      { combo_id: COMBO_DUO, plato_id: LOMO, cantidad: 1 },
      { combo_id: COMBO_DUO, plato_id: ANTICUCHOS, cantidad: 1 },
      { combo_id: COMBO_DUO, plato_id: CHICHA, cantidad: 1 },
      { combo_id: COMBO_EJECUTIVO, plato_id: POLLO_BRASA, cantidad: 1 },
      { combo_id: COMBO_EJECUTIVO, plato_id: CHICHA, cantidad: 1 },
      { combo_id: COMBO_EJECUTIVO, plato_id: SUSPIRO, cantidad: 1 },
    ],
    skipDuplicates: true,
  });

  await prisma.reglas_horarias_promos.createMany({
    data: [
      { id: mkUuid('bbbbbbbb', 'bbbb', 1), empresa_id: EMPRESA, nombre: 'Happy Hour Pisco Sour', beneficio: '2x1 en barra de Pisco Sour Clásico', dias_semana: [2, 3, 4, 5], hora_inicio: timeOnly(18, 0), hora_fin: timeOnly(20, 30), activa: true },
      { id: mkUuid('bbbbbbbb', 'bbbb', 2), empresa_id: EMPRESA, nombre: 'Almuerzo Parrillero', beneficio: 'S/ 8.00 de descuento en Combos Ejecutivos', dias_semana: [1, 2, 3, 4, 5], hora_inicio: timeOnly(12, 0), hora_fin: timeOnly(15, 30), activa: true },
    ],
    skipDuplicates: true,
  });

  await prisma.cupones.createMany({
    data: [
      { id: CUPON_BRASA10, empresa_id: EMPRESA, codigo: 'BRASA10', tipo_descuento: 'PORCENTAJE', valor: 10, limite_usos: 100, usos_actuales: 0, vencimiento: day(60), activo: true },
      { id: CUPON_PISCO5, empresa_id: EMPRESA, codigo: 'PISCO5', tipo_descuento: 'MONTO', valor: 5, limite_usos: 80, usos_actuales: 0, vencimiento: day(45), activo: true },
      { id: CUPON_PARRILLA20, empresa_id: EMPRESA, codigo: 'PARRILLA20', tipo_descuento: 'PORCENTAJE', valor: 20, limite_usos: 50, usos_actuales: 0, vencimiento: day(30), activo: true },
    ],
    skipDuplicates: true,
  });

  // 7. INVENTARIO MAESTRO (proveedores, insumos, escandallos y stock inicial)
  await prisma.proveedores.createMany({
    data: [
      { id: PROV_CARNES, empresa_id: EMPRESA, nombre: 'Frigorífico del Sur S.A.C.', ruc: '20511223344', telefono: '+51 998 441 200', rubro: 'Carnes y Cortes Premium' },
      { id: PROV_AGRO, empresa_id: EMPRESA, nombre: 'AgroAndina Distribuidora', ruc: '20499887766', telefono: '+51 987 110 220', rubro: 'Verduras, Papas y Ajíes' },
      { id: PROV_CARBON, empresa_id: EMPRESA, nombre: 'Carbón Algarrobo Piura E.I.R.L.', ruc: '20602334455', telefono: '+51 945 889 123', rubro: 'Carbón y Leña' },
      { id: PROV_LICORES, empresa_id: EMPRESA, nombre: 'Bodega Viña Quebranta', ruc: '20503445566', telefono: '+51 991 334 556', rubro: 'Piscos y Bebidas' },
    ],
    skipDuplicates: true,
  });

  await prisma.insumos.createMany({
    data: [
      { id: INS_BIFE, empresa_id: EMPRESA, proveedor_id: PROV_CARNES, nombre: 'Bife angosto importado', categoria: 'Carnes', unidad: 'kg', costo_promedio: 58.0 },
      { id: INS_LOMO, empresa_id: EMPRESA, proveedor_id: PROV_CARNES, nombre: 'Lomo fino nacional', categoria: 'Carnes', unidad: 'kg', costo_promedio: 46.0 },
      { id: INS_CORAZON, empresa_id: EMPRESA, proveedor_id: PROV_CARNES, nombre: 'Corazón de res limpio', categoria: 'Carnes', unidad: 'kg', costo_promedio: 26.0 },
      { id: INS_COSTILLA, empresa_id: EMPRESA, proveedor_id: PROV_CARNES, nombre: 'Costillar de cerdo', categoria: 'Carnes', unidad: 'kg', costo_promedio: 28.0 },
      { id: INS_POLLO, empresa_id: EMPRESA, proveedor_id: PROV_CARNES, nombre: 'Pollo entero beneficiado', categoria: 'Aves', unidad: 'kg', costo_promedio: 11.5 },
      { id: INS_CARBON, empresa_id: EMPRESA, proveedor_id: PROV_CARBON, nombre: 'Carbón de algarrobo', categoria: 'Combustible', unidad: 'kg', costo_promedio: 4.5 },
      { id: INS_PAPA, empresa_id: EMPRESA, proveedor_id: PROV_AGRO, nombre: 'Papa amarilla tumbay', categoria: 'Verduras', unidad: 'kg', costo_promedio: 3.8 },
      { id: INS_AJI, empresa_id: EMPRESA, proveedor_id: PROV_AGRO, nombre: 'Ají amarillo fresco', categoria: 'Verduras', unidad: 'kg', costo_promedio: 6.5 },
      { id: INS_LIMON, empresa_id: EMPRESA, proveedor_id: PROV_AGRO, nombre: 'Limón sutil', categoria: 'Verduras', unidad: 'kg', costo_promedio: 5.2 },
      { id: INS_PISCO, empresa_id: EMPRESA, proveedor_id: PROV_LICORES, nombre: 'Pisco Quebranta', categoria: 'Bebidas', unidad: 'lt', costo_promedio: 48.0 },
      { id: INS_MAIZ, empresa_id: EMPRESA, proveedor_id: PROV_AGRO, nombre: 'Maíz morado', categoria: 'Abarrotes', unidad: 'kg', costo_promedio: 5.8 },
      { id: INS_LECHE, empresa_id: EMPRESA, proveedor_id: PROV_AGRO, nombre: 'Leche evaporada', categoria: 'Lácteos', unidad: 'lt', costo_promedio: 7.5 },
    ],
    skipDuplicates: true,
  });

  await prisma.escandallos_recetas.createMany({
    data: [
      { plato_id: BIFE, insumo_id: INS_BIFE, cantidad_por_plato: 0.32, unidad: 'kg' },
      { plato_id: BIFE, insumo_id: INS_PAPA, cantidad_por_plato: 0.25, unidad: 'kg' },
      { plato_id: BIFE, insumo_id: INS_CARBON, cantidad_por_plato: 0.35, unidad: 'kg' },
      { plato_id: COSTILLAR, insumo_id: INS_COSTILLA, cantidad_por_plato: 0.45, unidad: 'kg' },
      { plato_id: COSTILLAR, insumo_id: INS_PAPA, cantidad_por_plato: 0.25, unidad: 'kg' },
      { plato_id: COSTILLAR, insumo_id: INS_CARBON, cantidad_por_plato: 0.3, unidad: 'kg' },
      { plato_id: LOMO, insumo_id: INS_LOMO, cantidad_por_plato: 0.22, unidad: 'kg' },
      { plato_id: LOMO, insumo_id: INS_PAPA, cantidad_por_plato: 0.25, unidad: 'kg' },
      { plato_id: LOMO, insumo_id: INS_AJI, cantidad_por_plato: 0.04, unidad: 'kg' },
      { plato_id: ANTICUCHOS, insumo_id: INS_CORAZON, cantidad_por_plato: 0.22, unidad: 'kg' },
      { plato_id: ANTICUCHOS, insumo_id: INS_PAPA, cantidad_por_plato: 0.15, unidad: 'kg' },
      { plato_id: POLLO_BRASA, insumo_id: INS_POLLO, cantidad_por_plato: 0.4, unidad: 'kg' },
      { plato_id: POLLO_BRASA, insumo_id: INS_PAPA, cantidad_por_plato: 0.25, unidad: 'kg' },
      { plato_id: AJI, insumo_id: INS_POLLO, cantidad_por_plato: 0.22, unidad: 'kg' },
      { plato_id: AJI, insumo_id: INS_AJI, cantidad_por_plato: 0.08, unidad: 'kg' },
      { plato_id: AJI, insumo_id: INS_LECHE, cantidad_por_plato: 0.12, unidad: 'lt' },
      { plato_id: PISCO, insumo_id: INS_PISCO, cantidad_por_plato: 0.09, unidad: 'lt' },
      { plato_id: PISCO, insumo_id: INS_LIMON, cantidad_por_plato: 0.06, unidad: 'kg' },
      { plato_id: CHICHA, insumo_id: INS_MAIZ, cantidad_por_plato: 0.18, unidad: 'kg' },
      { plato_id: CHICHA, insumo_id: INS_LIMON, cantidad_por_plato: 0.05, unidad: 'kg' },
      { plato_id: SUSPIRO, insumo_id: INS_LECHE, cantidad_por_plato: 0.18, unidad: 'lt' },
    ],
    skipDuplicates: true,
  });

  await prisma.stocks_sucursal.createMany({
    data: [
      { sucursal_id: MIRAFLORES, insumo_id: INS_BIFE, empresa_id: EMPRESA, cantidad: 20.0, stock_minimo: 6 },
      { sucursal_id: MIRAFLORES, insumo_id: INS_LOMO, empresa_id: EMPRESA, cantidad: 15.0, stock_minimo: 5 },
      { sucursal_id: MIRAFLORES, insumo_id: INS_CORAZON, empresa_id: EMPRESA, cantidad: 12.0, stock_minimo: 4 },
      { sucursal_id: MIRAFLORES, insumo_id: INS_COSTILLA, empresa_id: EMPRESA, cantidad: 15.0, stock_minimo: 5 },
      { sucursal_id: MIRAFLORES, insumo_id: INS_POLLO, empresa_id: EMPRESA, cantidad: 20.0, stock_minimo: 8 },
      { sucursal_id: MIRAFLORES, insumo_id: INS_CARBON, empresa_id: EMPRESA, cantidad: 40.0, stock_minimo: 15 },
      { sucursal_id: MIRAFLORES, insumo_id: INS_PAPA, empresa_id: EMPRESA, cantidad: 35.0, stock_minimo: 12 },
      { sucursal_id: MIRAFLORES, insumo_id: INS_AJI, empresa_id: EMPRESA, cantidad: 8.0, stock_minimo: 3 },
      { sucursal_id: MIRAFLORES, insumo_id: INS_LIMON, empresa_id: EMPRESA, cantidad: 10.0, stock_minimo: 4 },
      { sucursal_id: MIRAFLORES, insumo_id: INS_PISCO, empresa_id: EMPRESA, cantidad: 8.0, stock_minimo: 3 },
      { sucursal_id: MIRAFLORES, insumo_id: INS_MAIZ, empresa_id: EMPRESA, cantidad: 10.0, stock_minimo: 3 },
      { sucursal_id: MIRAFLORES, insumo_id: INS_LECHE, empresa_id: EMPRESA, cantidad: 12.0, stock_minimo: 4 },
      // Surco
      { sucursal_id: SURCO, insumo_id: INS_BIFE, empresa_id: EMPRESA, cantidad: 12.0, stock_minimo: 4 },
      { sucursal_id: SURCO, insumo_id: INS_LOMO, empresa_id: EMPRESA, cantidad: 10.0, stock_minimo: 4 },
      { sucursal_id: SURCO, insumo_id: INS_CORAZON, empresa_id: EMPRESA, cantidad: 8.0, stock_minimo: 3 },
      { sucursal_id: SURCO, insumo_id: INS_COSTILLA, empresa_id: EMPRESA, cantidad: 10.0, stock_minimo: 4 },
      { sucursal_id: SURCO, insumo_id: INS_POLLO, empresa_id: EMPRESA, cantidad: 14.0, stock_minimo: 6 },
      { sucursal_id: SURCO, insumo_id: INS_CARBON, empresa_id: EMPRESA, cantidad: 30.0, stock_minimo: 15 },
      { sucursal_id: SURCO, insumo_id: INS_PAPA, empresa_id: EMPRESA, cantidad: 25.0, stock_minimo: 10 },
      { sucursal_id: SURCO, insumo_id: INS_AJI, empresa_id: EMPRESA, cantidad: 6.0, stock_minimo: 2.5 },
      { sucursal_id: SURCO, insumo_id: INS_LIMON, empresa_id: EMPRESA, cantidad: 8.0, stock_minimo: 3 },
      { sucursal_id: SURCO, insumo_id: INS_PISCO, empresa_id: EMPRESA, cantidad: 6.0, stock_minimo: 2 },
      { sucursal_id: SURCO, insumo_id: INS_MAIZ, empresa_id: EMPRESA, cantidad: 8.0, stock_minimo: 2 },
      { sucursal_id: SURCO, insumo_id: INS_LECHE, empresa_id: EMPRESA, cantidad: 8.0, stock_minimo: 3 },
    ],
    skipDuplicates: true,
  });

  // 8. CONFIGURACIÓN CRM (regla de puntos; 0 clientes transaccionales)
  await prisma.config_lealtad.createMany({
    data: [
      { empresa_id: EMPRESA, puntos_por_moneda: 1, caducidad_meses: 12, umbral_frecuente: 5, umbral_vip: 15 },
      { empresa_id: EMPRESA_CARBON, puntos_por_moneda: 1, caducidad_meses: 12, umbral_frecuente: 5, umbral_vip: 20 },
    ],
    skipDuplicates: true,
  });

  // 9. RRHH MAESTRO (roles y directorio de empleados)
  await prisma.roles_empresa.createMany({
    data: [
      { id: ROL_GERENTE, empresa_id: EMPRESA, nombre: 'Gerente de Local', descripcion: 'Dirección operativa de sucursal' },
      { id: ROL_MOZO, empresa_id: EMPRESA, nombre: 'Mozo', descripcion: 'Atención de mesas y toma de comandas' },
      { id: ROL_COCINERO, empresa_id: EMPRESA, nombre: 'Parrillero / Cocinero', descripcion: 'Producción en parrilla y cocina caliente' },
      { id: ROL_BARMAN, empresa_id: EMPRESA, nombre: 'Barman', descripcion: 'Barra de piscos y bebidas' },
      { id: ROL_CAJERO, empresa_id: EMPRESA, nombre: 'Cajero', descripcion: 'Cobros, arqueo de caja y comprobantes' },
      { id: ROL_ANFITRION, empresa_id: EMPRESA, nombre: 'Anfitrión', descripcion: 'Recepción y control de reservas' },
    ],
    skipDuplicates: true,
  });

  await prisma.empleados.createMany({
    data: [
      { id: EMP_ROSA, empresa_id: EMPRESA, sucursal_id: MIRAFLORES, usuario_id: GERENTE, nombre: 'Rosa Quispe', rol_id: ROL_GERENTE, en_turno: true, fecha_ingreso: day(-320) },
      { id: EMP_LUIS, empresa_id: EMPRESA, sucursal_id: MIRAFLORES, usuario_id: COCINERO, nombre: 'Luis Paredes', rol_id: ROL_COCINERO, en_turno: true, fecha_ingreso: day(-280) },
      { id: EMP_ANA, empresa_id: EMPRESA, sucursal_id: MIRAFLORES, usuario_id: MESERO, nombre: 'Ana Beltrán', rol_id: ROL_MOZO, en_turno: true, fecha_ingreso: day(-210) },
      { id: EMP_PEDRO, empresa_id: EMPRESA, sucursal_id: MIRAFLORES, usuario_id: CAJERO, nombre: 'Pedro Salas', rol_id: ROL_CAJERO, en_turno: true, fecha_ingreso: day(-190) },
      { id: EMP_MATEO, empresa_id: EMPRESA, sucursal_id: MIRAFLORES, usuario_id: null, nombre: 'Mateo Ríos', rol_id: ROL_BARMAN, en_turno: true, fecha_ingreso: day(-140) },
      { id: EMP_ELENA, empresa_id: EMPRESA, sucursal_id: MIRAFLORES, usuario_id: null, nombre: 'Elena Torres', rol_id: ROL_ANFITRION, en_turno: false, fecha_ingreso: day(-95) },
      { id: EMP_SURCO_1, empresa_id: EMPRESA, sucursal_id: SURCO, usuario_id: GERENTE_SURCO, nombre: 'Fernando Ruiz', rol_id: ROL_GERENTE, en_turno: true, fecha_ingreso: day(-240) },
      { id: EMP_SURCO_2, empresa_id: EMPRESA, sucursal_id: SURCO, usuario_id: MESERO_SURCO, nombre: 'Claudia Vega', rol_id: ROL_MOZO, en_turno: true, fecha_ingreso: day(-150) },
      { id: EMP_SURCO_3, empresa_id: EMPRESA, sucursal_id: SURCO, usuario_id: CAJERO_SURCO, nombre: 'Marco Díaz', rol_id: ROL_CAJERO, en_turno: true, fecha_ingreso: day(-120) },
    ],
    skipDuplicates: true,
  });

  // 10. MESAS (todas en estado LIBRE)
  await prisma.mesas.createMany({
    data: [
      { id: MESA_M(1), empresa_id: EMPRESA, sucursal_id: MIRAFLORES, numero: 'Mesa 1', capacidad: 4, zona: 'Salón', forma: 'RECTANGULAR', estado: 'LIBRE' },
      { id: MESA_M(2), empresa_id: EMPRESA, sucursal_id: MIRAFLORES, numero: 'Mesa 2', capacidad: 4, zona: 'Salón', forma: 'RECTANGULAR', estado: 'LIBRE' },
      { id: MESA_M(3), empresa_id: EMPRESA, sucursal_id: MIRAFLORES, numero: 'Mesa 3', capacidad: 6, zona: 'Salón', forma: 'RECTANGULAR', estado: 'LIBRE' },
      { id: MESA_M(4), empresa_id: EMPRESA, sucursal_id: MIRAFLORES, numero: 'Mesa 4', capacidad: 2, zona: 'Salón', forma: 'REDONDA', estado: 'LIBRE' },
      { id: MESA_M(5), empresa_id: EMPRESA, sucursal_id: MIRAFLORES, numero: 'Mesa 5', capacidad: 4, zona: 'Terraza', forma: 'RECTANGULAR', estado: 'LIBRE' },
      { id: MESA_M(6), empresa_id: EMPRESA, sucursal_id: MIRAFLORES, numero: 'Mesa 6', capacidad: 4, zona: 'Terraza', forma: 'RECTANGULAR', estado: 'LIBRE' },
      { id: MESA_M(7), empresa_id: EMPRESA, sucursal_id: MIRAFLORES, numero: 'Mesa 7', capacidad: 6, zona: 'Terraza', forma: 'RECTANGULAR', estado: 'LIBRE' },
      { id: MESA_M(8), empresa_id: EMPRESA, sucursal_id: MIRAFLORES, numero: 'Mesa 8', capacidad: 8, zona: 'Salón VIP', forma: 'RECTANGULAR', estado: 'LIBRE' },
      { id: MESA_M(9), empresa_id: EMPRESA, sucursal_id: MIRAFLORES, numero: 'Barra 1', capacidad: 2, zona: 'Barra', forma: 'REDONDA', estado: 'LIBRE' },
      { id: MESA_M(10), empresa_id: EMPRESA, sucursal_id: MIRAFLORES, numero: 'Barra 2', capacidad: 2, zona: 'Barra', forma: 'REDONDA', estado: 'LIBRE' },
      // Surco
      { id: MESA_S(1), empresa_id: EMPRESA, sucursal_id: SURCO, numero: 'Mesa 1', capacidad: 4, zona: 'Salón', forma: 'RECTANGULAR', estado: 'LIBRE' },
      { id: MESA_S(2), empresa_id: EMPRESA, sucursal_id: SURCO, numero: 'Mesa 2', capacidad: 4, zona: 'Salón', forma: 'RECTANGULAR', estado: 'LIBRE' },
      { id: MESA_S(3), empresa_id: EMPRESA, sucursal_id: SURCO, numero: 'Mesa 3', capacidad: 6, zona: 'Terraza', forma: 'RECTANGULAR', estado: 'LIBRE' },
      { id: MESA_S(4), empresa_id: EMPRESA, sucursal_id: SURCO, numero: 'Mesa 4', capacidad: 4, zona: 'Terraza', forma: 'RECTANGULAR', estado: 'LIBRE' },
      { id: MESA_S(5), empresa_id: EMPRESA, sucursal_id: SURCO, numero: 'Mesa 5', capacidad: 2, zona: 'Barra', forma: 'REDONDA', estado: 'LIBRE' },
      { id: MESA_S(6), empresa_id: EMPRESA, sucursal_id: SURCO, numero: 'Mesa 6', capacidad: 8, zona: 'Salón', forma: 'RECTANGULAR', estado: 'LIBRE' },
      // Tenant 2 (El Carbón - Barranco)
      { id: MESA_C(1), empresa_id: EMPRESA_CARBON, sucursal_id: BARRANCO_CARBON, numero: 'Mesa 1', capacidad: 4, zona: 'Salón', forma: 'RECTANGULAR', estado: 'LIBRE' },
      { id: MESA_C(2), empresa_id: EMPRESA_CARBON, sucursal_id: BARRANCO_CARBON, numero: 'Mesa 2', capacidad: 4, zona: 'Salón', forma: 'RECTANGULAR', estado: 'LIBRE' },
      { id: MESA_C(3), empresa_id: EMPRESA_CARBON, sucursal_id: BARRANCO_CARBON, numero: 'Mesa 3', capacidad: 6, zona: 'Patio', forma: 'RECTANGULAR', estado: 'LIBRE' },
      { id: MESA_C(4), empresa_id: EMPRESA_CARBON, sucursal_id: BARRANCO_CARBON, numero: 'Mesa 4', capacidad: 2, zona: 'Barra', forma: 'REDONDA', estado: 'LIBRE' },
    ],
    skipDuplicates: true,
  });

  console.log(
    'Seed maestro completado: empresas, sucursales, usuarios, catálogo, listas de precios, promociones base, inventario/recetas/stocks, configuración CRM, roles/empleados y mesas LIBRE (0 datos transaccionales).',
  );
}

main()
  .catch((err) => {
    console.error('Error al ejecutar el seed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
