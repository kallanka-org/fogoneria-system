// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const notify = vi.hoisted(() => vi.fn());
const exportCsv = vi.hoisted(() => vi.fn());
const exportExcel = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

const biState = vi.hoisted(() => ({
  pnl: {
    desde: '2026-11-22',
    hasta: '2026-11-28',
    sucursalId: null,
    ventas: 1000,
    comprobado: 800,
    ventaSinComprobante: 200,
    gastos: 300,
    margen: 700,
    propinas: 50,
  },
  serie: [{ fecha: '2026-11-28', ventas: 1000, gastos: 300, margen: 700 }],
  platos: [{ platoId: 'p1', sku: 'LOM', nombre: 'Lomo Saltado', unidades: 10, ingresos: 400, costo: 150, margen: 250 }],
  metodos: [
    { metodo: 'EFECTIVO', cobros: 5, monto: 600 },
    { metodo: 'YAPE', cobros: 3, monto: 400 },
  ],
  insights: {
    desde: '2026-11-22',
    hasta: '2026-11-28',
    sucursalId: null,
    ordenes: 8,
    ticketPromedio: 125,
    mermasCosto: 15,
    porHora: [{ hora: 13, ordenes: 4, ventas: 500 }],
    porCategoria: [{ categoria: 'Parrillas', unidades: 10, ingresos: 400 }],
    porCanal: [{ canal: 'MESA', ordenes: 8, ventas: 1000 }],
    gastosPorCategoria: [{ categoria: 'INSUMOS', monto: 300 }],
    porMesero: [{ meseroId: 'u1', nombre: 'Ana', ordenes: 8, ventas: 1000, ticketPromedio: 125, propinas: 50 }],
  },
  loading: false,
  error: null as string | null,
}));

vi.mock('./hooks', () => ({ useBi: () => biState }));
vi.mock('./export-bi', () => ({ exportBiCsv: exportCsv, exportBiExcel: exportExcel }));
vi.mock('@/components/dashboard/providers/session', () => ({
  useSession: () => ({ hasSession: true, currentUser: { role: 'admin' } }),
}));
vi.mock('@/components/dashboard/providers/notifications', () => ({
  useNotifications: () => ({ notify }),
}));
vi.mock('@/components/dashboard/hooks/use-branch-scope', () => ({
  useBranchScope: () => ({
    activeBranchId: 'all',
    branches: [
      { id: 'all', name: 'Todas las sucursales' },
      { id: '11111111-1111-4111-8111-111111111111', name: 'Surco' },
    ],
  }),
}));
vi.mock('@/components/dashboard/hooks/use-demo-expenses', () => ({
  useExpenses: () => ({ expenses: [] }),
}));
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  BarChart: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  PieChart: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Bar: () => null,
  Pie: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Cell: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
  Legend: () => null,
}));

import { AnaliticasPage } from './AnaliticasPage';

describe('AnaliticasPage (interacción de filtros, sucursal y exportaciones)', () => {
  beforeEach(() => {
    notify.mockReset();
    exportCsv.mockReset();
    exportExcel.mockClear();
  });

  afterEach(() => {
    cleanup();
  });

  it('cambia presets de fecha, filtra por sucursal y dispara exportaciones CSV y Excel', async () => {
    render(<AnaliticasPage />);
    expect(screen.getByText('Lomo Saltado')).toBeTruthy();
    expect(screen.getByText('Ana')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Hoy' }));
    fireEvent.click(screen.getByRole('button', { name: '30 días' }));
    fireEvent.click(screen.getByRole('button', { name: 'Este mes' }));
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-11-01' } });
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-11-28' } });
    fireEvent.change(screen.getByLabelText('Filtrar por sucursal'), {
      target: { value: '11111111-1111-4111-8111-111111111111' },
    });

    fireEvent.click(screen.getByRole('button', { name: /CSV/i }));
    expect(exportCsv).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole('button', { name: /Excel/i }));
    await waitFor(() => expect(exportExcel).toHaveBeenCalledOnce());
  });

  it('muestra estados vacíos y alerta de error cuando no hay datos en el rango', () => {
    const prevPnl = biState.pnl;
    const prevSerie = biState.serie;
    const prevPlatos = biState.platos;
    const prevMetodos = biState.metodos;
    const prevInsights = biState.insights;
    biState.pnl = { ...prevPnl, ventas: 0, comprobado: 0, ventaSinComprobante: 0, gastos: 0, margen: 0, propinas: 0 };
    biState.serie = [];
    biState.platos = [];
    biState.metodos = [];
    biState.insights = {
      ...prevInsights,
      ordenes: 0,
      ticketPromedio: 0,
      mermasCosto: 0,
      porHora: [],
      porCategoria: [],
      porCanal: [],
      gastosPorCategoria: [],
      porMesero: [],
    };
    biState.error = 'Error temporal de BI';

    render(<AnaliticasPage />);
    expect(screen.getByRole('alert').textContent).toContain('Error temporal de BI');
    expect(screen.getByText(/Sin ventas ni gastos registrados/i)).toBeTruthy();

    biState.pnl = prevPnl;
    biState.serie = prevSerie;
    biState.platos = prevPlatos;
    biState.metodos = prevMetodos;
    biState.insights = prevInsights;
    biState.error = null;
  });
});
