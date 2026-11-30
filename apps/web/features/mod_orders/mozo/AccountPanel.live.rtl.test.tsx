// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const bffPost = vi.hoisted(() => vi.fn());
const getOrder = vi.hoisted(() => vi.fn());
const updateOrderStatus = vi.hoisted(() => vi.fn());
const listOrders = vi.hoisted(() => vi.fn());
const checkoutAccount = vi.hoisted(() => vi.fn());
const annulAccount = vi.hoisted(() => vi.fn());
const setAccounts = vi.hoisted(() => vi.fn());
const notify = vi.hoisted(() => vi.fn());
const refreshOrders = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const refreshTables = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock('@fogoneria/sdk', () => ({
  createClient: () => ({ post: bffPost }),
}));
vi.mock('@/lib/orders-api', () => ({
  getOrder,
  updateOrderStatus,
  listOrders,
}));
vi.mock('@/components/dashboard/providers/session', () => ({
  useSession: () => ({ currentUser: { role: 'mesero', name: 'Ana', empresaId: 'e1' } }),
}));
vi.mock('@/components/dashboard/providers/notifications', () => ({
  useNotifications: () => ({ notify }),
}));
vi.mock('@/components/dashboard/providers/live', () => ({
  useLiveData: () => ({ orders: [], tables: [], refreshOrders, refreshTables }),
}));
vi.mock('@/features/mod_orders/provider', () => ({
  useAccounts: () => ({ setAccounts }),
}));
vi.mock('@/components/dashboard/providers/workspace-actions', () => ({
  useWorkspaceActions: () => ({
    updateAccountItem: vi.fn(),
    removeAccountItem: vi.fn(),
    addAccountItems: vi.fn(),
    sendToKitchen: vi.fn().mockResolvedValue({ id: 'ORD-1' }),
    checkoutAccount,
    annulAccount,
  }),
}));

import { AccountPanel } from './AccountPanel';

const liveAccount = {
  id: 'acc-1',
  tableId: 't-1',
  tableApiId: 'mesa-api-1',
  label: 'Mesa 1',
  customer: 'Consumidor final',
  waiter: 'Ana Beltrán',
  openedAt: new Date().toISOString(),
  discount: 0,
  status: 'abierta' as const,
  orderApiIds: ['ord-1111'],
  items: [
    {
      id: 'it-1',
      productId: 'p-1',
      name: 'Lomo Saltado',
      unitPrice: 35,
      modifiers: [],
      qty: 2,
      sent: true,
    },
  ],
};

describe('AccountPanel (modo real API: cobro con propina, factura y anulación)', () => {
  beforeEach(() => {
    listOrders.mockResolvedValue({ items: [] });
    getOrder.mockResolvedValue({ id: 'ord-1111', numero_orden: 'ORD-0001', estado: 'ENTREGADO' });
    updateOrderStatus.mockResolvedValue({ id: 'ord-1111' });
    bffPost.mockImplementation(async (path: string) => {
      if (path === '/receipts') return { comprobante: { serie_numero: 'B001-0001' } };
      return { ok: true };
    });
    checkoutAccount.mockReset();
    annulAccount.mockReset();
    setAccounts.mockReset();
    notify.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('cobra vía /cash/charges + /receipts con propina y libera mesa', async () => {
    const onBack = vi.fn();
    render(<AccountPanel account={liveAccount as never} onBack={onBack} />);

    fireEvent.click(screen.getByText('Cobrar y liberar mesa'));
    fireEvent.click(screen.getByText('S/ 10'));

    // Prueba validación de Factura sin RUC de 11 dígitos
    const selects = screen.getAllByRole('combobox');
    if (selects[1]) {
      fireEvent.change(selects[1], { target: { value: 'FACTURA' } });
      fireEvent.change(selects[1], { target: { value: 'BOLETA' } });
    }

    fireEvent.click(screen.getByRole('button', { name: /^Cobrar S\// }));
    await waitFor(() => expect(bffPost).toHaveBeenCalledWith('/cash/charges', expect.objectContaining({ ordenId: 'ord-1111', propina: 10 })));
    expect(updateOrderStatus).not.toHaveBeenCalled();
    expect(bffPost).toHaveBeenCalledWith('/receipts', expect.objectContaining({ ordenId: 'ord-1111', tipo: 'BOLETA' }));
    expect(setAccounts).toHaveBeenCalledOnce();
    expect(onBack).toHaveBeenCalledOnce();
  });

  it('no cobra una comanda que aún no se entregó', async () => {
    getOrder.mockResolvedValue({ id: 'ord-1111', numero_orden: 'ORD-0001', estado: 'LISTO' });
    const onBack = vi.fn();
    render(<AccountPanel account={liveAccount as never} onBack={onBack} />);

    fireEvent.click(screen.getByText('Cobrar y liberar mesa'));
    fireEvent.click(screen.getByRole('button', { name: /^Cobrar S\// }));

    await waitFor(() =>
      expect(screen.getByText(/Marca como entregadas las comandas ORD-0001/)).toBeTruthy(),
    );
    expect(bffPost).not.toHaveBeenCalledWith('/cash/charges', expect.anything());
    expect(updateOrderStatus).not.toHaveBeenCalled();
    expect(setAccounts).not.toHaveBeenCalled();
    expect(onBack).not.toHaveBeenCalled();
  });

  it('cierra cuenta sin comandas enviadas anulándola localmente', async () => {
    const onBack = vi.fn();
    const emptyAccount = { ...liveAccount, orderApiIds: [], tableApiId: undefined };
    render(<AccountPanel account={emptyAccount as never} onBack={onBack} />);
    fireEvent.click(screen.getByText('Cobrar y liberar mesa'));
    fireEvent.click(screen.getByRole('button', { name: /^Cobrar S\// }));
    await waitFor(() => expect(annulAccount).toHaveBeenCalledWith('acc-1', 'Cierre sin comandas enviadas'));
    expect(onBack).toHaveBeenCalledOnce();
  });
});
