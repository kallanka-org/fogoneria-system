// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  stock: vi.fn(),
  listarRecetas: vi.fn(),
  crearInsumo: vi.fn(),
  registrarMovimiento: vi.fn(),
  guardarReceta: vi.fn(),
}));

const notify = vi.hoisted(() => vi.fn());

vi.mock('./api', () => ({ inventarioApi: api }));
vi.mock('@/components/dashboard/providers/session', () => ({
  useSession: () => ({ hasSession: true, currentUser: { role: 'admin' } }),
}));
vi.mock('@/components/dashboard/providers/notifications', () => ({
  useNotifications: () => ({ notify }),
}));
vi.mock('@/components/dashboard/hooks/use-branch-scope', () => ({
  useBranchScope: () => ({
    activeBranchId: '11111111-1111-4111-8111-111111111111',
    branches: [{ id: '11111111-1111-4111-8111-111111111111', name: 'Surco' }],
  }),
}));
vi.mock('@/features/mod_inventory/provider', () => ({
  useInventory: () => ({ ingredients: [], setIngredients: vi.fn(), movements: [], setMovements: vi.fn() }),
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}));

import { InventoryPage } from './InventoryPage';

describe('InventoryPage (modo real: stock, nuevo insumo, ajuste y escandallos)', () => {
  beforeEach(() => {
    notify.mockReset();
    api.stock.mockResolvedValue({
      sucursalId: '11111111-1111-4111-8111-111111111111',
      items: [
        {
          insumoId: 'i1',
          nombre: 'Carbón de algarrobo',
          unidad: 'kg',
          cantidad: 5,
          stockMinimo: 10,
          estado: 'BAJO',
          sucursalId: '11111111-1111-4111-8111-111111111111',
        },
        {
          insumoId: 'i2',
          nombre: 'Lomo fino',
          unidad: 'kg',
          cantidad: 20,
          stockMinimo: 5,
          estado: 'OPTIMO',
          sucursalId: '11111111-1111-4111-8111-111111111111',
        },
      ],
    });
    api.listarRecetas.mockResolvedValue({
      items: [
        {
          platoId: 'p1',
          sku: 'LOM',
          nombre: 'Lomo Saltado',
          activo: true,
          costoReal: 12,
          lineas: [
            { insumoId: 'i2', insumo: 'Lomo fino', unidad: 'kg', cantidadPorPlato: 0.25, costoPromedio: 48 },
          ],
        },
      ],
    });
    api.crearInsumo.mockResolvedValue({ id: 'i3' });
    api.registrarMovimiento.mockResolvedValue({ id: 'm1' });
    api.guardarReceta.mockResolvedValue({ platoId: 'p1', insumos: 1, costoReal: 12 });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('filtra stock crítico, crea un insumo, registra ajuste y edita escandallos', async () => {
    render(<InventoryPage />);
    await waitFor(() => expect(screen.getByText('Carbón de algarrobo')).toBeTruthy());

    // Filtro críticos
    fireEvent.click(screen.getByRole('button', { name: /Filtrar críticos/i }));
    expect(screen.queryByText('Lomo fino')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Solo críticos|Filtrar críticos/i }));

    // Crear nuevo insumo
    fireEvent.click(screen.getByRole('button', { name: /Nuevo insumo/i }));
    fireEvent.change(screen.getByPlaceholderText(/Ej\./i), { target: { value: 'Sal gruesa' } });
    fireEvent.click(screen.getByRole('button', { name: /Crear insumo|Guardar/i }));
    await waitFor(() => expect(api.crearInsumo).toHaveBeenCalledOnce());

    // Ajustar stock
    const adjustBtns = screen.getAllByRole('button', { name: 'Ajustar' });
    fireEvent.click(adjustBtns[0]!);
    const qtyInput = screen.getByRole('spinbutton');
    fireEvent.change(qtyInput, { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
    await waitFor(() => expect(api.registrarMovimiento).toHaveBeenCalledOnce());

    // Pestaña Escandallos (Recetas)
    fireEvent.click(screen.getByRole('button', { name: /Escandallos/i }));
    await waitFor(() => expect(screen.getByText('Lomo Saltado')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Editar escandallo/i }));
    fireEvent.click(screen.getByRole('button', { name: /Guardar escandallo|Guardar receta|Guardar/i }));
    await waitFor(() => expect(api.guardarReceta).toHaveBeenCalledOnce());
  });
});
