// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('exceljs', () => {
  const makeCell = () => ({ font: {}, fill: {}, alignment: {}, border: {}, numFmt: '', value: '' });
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

import type { Receipt } from '@/lib/erp';
import { exportReceiptsCsv, exportReceiptsExcel } from './export-receipts';

const sampleReceipts: Receipt[] = [
  {
    id: 'B001-0001',
    type: '03',
    at: '2026-11-28T18:30:00.000Z',
    date: 'Hoy',
    customer: 'Ana, "La Clienta"',
    docType: '1',
    docNumber: '12345678',
    subtotal: 100,
    igv: 18,
    total: 118,
    status: 'Pagada',
    source: 'Mesa 1',
    estadoSunat: 'aceptado',
    intentosEnvio: 1,
  },
  {
    id: 'F001-0001',
    type: '01',
    at: '2026-11-28T19:00:00.000Z',
    date: 'Hoy',
    customer: 'Empresa SAC',
    docType: '6',
    docNumber: '20123456789',
    subtotal: 200,
    igv: 36,
    total: 236,
    status: 'Emitida',
    source: 'Mesa 2',
    estadoSunat: 'aceptado',
    intentosEnvio: 1,
  },
  {
    id: 'NC01-0001',
    type: '07',
    at: 'invalid-date',
    date: 'Ayer',
    customer: 'Luis',
    docType: '',
    docNumber: '',
    subtotal: 50,
    igv: 9,
    total: 59,
    status: 'Anulada',
    source: 'Mesa 3',
    estadoSunat: 'anulado',
    intentosEnvio: 0,
    motivoAnulacion: 'Error de monto',
  },
];

describe('export-receipts (CSV y Excel)', () => {
  const createObjectURL = vi.fn(() => 'blob:test');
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

  it('exporta comprobantes a CSV disparando descarga', () => {
    exportReceiptsCsv(sampleReceipts);
    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(clickSpy).toHaveBeenCalledOnce();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:test');
  });

  it('exporta comprobantes a Excel multi-hoja (Comprobantes + Resumen)', async () => {
    await exportReceiptsExcel(sampleReceipts);
    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(clickSpy).toHaveBeenCalledOnce();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:test');
  });
});
