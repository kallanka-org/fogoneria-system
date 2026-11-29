// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./api', () => ({
  inventarioApi: {
    stock: vi.fn().mockResolvedValue({
      sucursalId: '11111111-1111-4111-8111-111111111111',
      items: [
        { insumoId: 'i1', nombre: 'Ají', unidad: 'kg', cantidad: 1, stockMinimo: 2, estado: 'BAJO', sucursalId: 's1' },
        { insumoId: 'i2', nombre: 'Lomo', unidad: 'kg', cantidad: 10, stockMinimo: 2, estado: 'OPTIMO', sucursalId: 's1' },
        { insumoId: 'i3', nombre: 'Sal', unidad: 'kg', cantidad: 0, stockMinimo: 2, estado: 'AGOTADO', sucursalId: 's1' },
      ],
    }),
    movimientos: vi.fn().mockResolvedValue({ items: [{ id: 'm1' }, { id: 'm2' }] }),
  },
}));
vi.mock('@/components/dashboard/providers/session', () => ({
  useSession: () => ({ hasSession: true, currentUser: { role: 'admin' } }),
}));
vi.mock('@/components/dashboard/hooks/use-branch-scope', () => ({
  useBranchScope: () => ({ activeBranchId: '11111111-1111-4111-8111-111111111111' }),
}));
vi.mock('@/features/mod_inventory/provider', () => ({
  useInventory: () => ({ ingredients: [], movements: [] }),
}));
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  BarChart: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
}));

import { InventoryHubPage } from './InventoryHubPage';

describe('InventoryHubPage (modo real API)', () => {
  afterEach(() => {
    cleanup();
  });

  it('muestra KPIs reales de stock, movimientos y alerta de críticos', async () => {
    render(<InventoryHubPage />);
    await waitFor(() => expect(screen.getByText(/Ver stock crítico/i)).toBeTruthy());
    expect(screen.getByText('3')).toBeTruthy();
  });
});
