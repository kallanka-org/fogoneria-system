// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('exceljs', () => {
  const makeCell = () => ({ font: {}, fill: {}, alignment: {}, border: {}, numFmt: '' });
  const makeRow = () => ({
    height: 0,
    font: {},
    eachCell: (fn: (c: ReturnType<typeof makeCell>) => void) => fn(makeCell()),
    getCell: () => makeCell(),
  });
  const makeSheet = () => ({
    columns: [] as unknown[],
    views: [] as unknown[],
    autoFilter: null as unknown,
    mergeCells: vi.fn(),
    getCell: () => makeCell(),
    getRow: () => makeRow(),
    addRow: () => makeRow(),
  });
  class Workbook {
    creator = '';
    created = new Date();
    xlsx = { writeBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(8)) };
    addWorksheet() {
      return makeSheet();
    }
  }
  return { default: { Workbook }, Workbook };
});

import { exportBiCsv, exportBiExcel, type BiExportPayload } from './export-bi';

const payload: BiExportPayload = {
  desde: '2026-11-22',
  hasta: '2026-11-28',
  sucursalLabel: 'Todas las sucursales',
  pnl: {
    desde: '2026-11-22',
    hasta: '2026-11-28',
    sucursalId: null,
    ventas: 1200,
    comprobado: 1000,
    ventaSinComprobante: 200,
    gastos: 400,
    margen: 800,
    propinas: 60,
  },
  serie: [
    { fecha: '2026-11-27', ventas: 500, gastos: 150, margen: 350 },
    { fecha: '2026-11-28', ventas: 700, gastos: 250, margen: 450 },
  ],
  platos: [
    { platoId: 'p1', sku: 'LOM', nombre: 'Lomo, "Especial"', unidades: 10, ingresos: 400, costo: 150, margen: 250 },
  ],
  metodos: [
    { metodo: 'EFECTIVO', cobros: 8, monto: 700 },
    { metodo: 'YAPE', cobros: 5, monto: 500 },
  ],
  insights: {
    desde: '2026-11-22',
    hasta: '2026-11-28',
    sucursalId: null,
    ordenes: 13,
    ticketPromedio: 92.31,
    mermasCosto: 25,
    porHora: [{ hora: 13, ordenes: 6, ventas: 600 }],
    porCategoria: [{ categoria: 'Parrillas', unidades: 10, ingresos: 400 }],
    porCanal: [{ canal: 'MESA', ordenes: 13, ventas: 1200 }],
    gastosPorCategoria: [{ categoria: 'INSUMOS', monto: 400 }],
    porMesero: [
      { meseroId: 'u1', nombre: 'Ana', ordenes: 10, ventas: 900, ticketPromedio: 90, propinas: 45 },
    ],
  },
};

describe('export-bi (CSV y Excel)', () => {
  const createObjectURL = vi.fn(() => 'blob:bi');
  const revokeObjectURL = vi.fn();
  const clickSpy = vi.fn();

  beforeEach(() => {
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(clickSpy);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
    clickSpy.mockClear();
  });

  it('exporta serie diaria BI a CSV', () => {
    exportBiCsv(payload);
    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(clickSpy).toHaveBeenCalledOnce();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:bi');
  });

  it('exporta reporte completo BI a Excel multi-hoja', async () => {
    await exportBiExcel(payload);
    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(clickSpy).toHaveBeenCalledOnce();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:bi');
  });
});
