// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/features/mod_bi', () => ({
  useBi: () => ({
    pnl: { ventas: 500, gastos: 200, margen: 300 },
    serie: [{ fecha: '2026-11-28', ventas: 500, gastos: 200, margen: 300 }],
    platos: [{ platoId: 'p1', nombre: 'Lomo Saltado', unidades: 5, ingresos: 200 }],
  }),
}));
vi.mock('@/components/dashboard/providers/live', () => ({
  useLiveData: () => ({
    orders: [{ id: 'o1', status: 'cocina', total: 80 }],
    tables: [{ id: 't1', status: 'ocupada' }],
    reservations: [{ id: 'r1', status: 'por_confirmar' }],
  }),
}));
vi.mock('@/components/dashboard/hooks/use-branch-scope', () => ({
  useBranchScope: () => ({ activeBranch: { id: 's1', name: 'Surco' } }),
}));
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  BarChart: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
}));

import { DashboardOverview } from './DashboardOverview';

describe('DashboardOverview', () => {
  afterEach(() => {
    cleanup();
  });

  it('pinta encabezado, KPIs operativos, gráfico y platos top', () => {
    render(<DashboardOverview />);
    expect(screen.getByRole('heading', { name: 'Hoy en tu restaurante' })).toBeTruthy();
    expect(screen.getByText(/Surco/)).toBeTruthy();
    expect(screen.getByText('Lomo Saltado')).toBeTruthy();
  });
});
