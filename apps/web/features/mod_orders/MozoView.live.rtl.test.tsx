// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const listTables = vi.hoisted(() => vi.fn());
const openAccount = vi.hoisted(() => vi.fn());
const advanceOrder = vi.hoisted(() => vi.fn());
const notify = vi.hoisted(() => vi.fn());
const refreshOrders = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock('@/lib/tables-api', () => ({ listTables }));
vi.mock('@/lib/orders-realtime', () => ({
  useOrdersRealtime: () => ({ status: 'connected' }),
}));
vi.mock('@/components/dashboard/providers/session', () => ({
  useSession: () => ({ currentUser: { id: 'u1', role: 'mesero', name: 'Ana', empresaId: 'e1' } }),
}));
vi.mock('@/components/dashboard/providers/notifications', () => ({
  useNotifications: () => ({ notify }),
}));
vi.mock('@/components/dashboard/providers/live', () => ({
  useLiveData: () => ({
    orders: [
      {
        id: 'ORD-1',
        waiterId: 'u1',
        waiter: 'Ana',
        customer: 'Carlos',
        status: 'listo',
        amount: 35,
        createdAt: new Date().toISOString(),
        items: [{ name: 'Lomo Saltado', qty: 1 }],
      },
    ],
    ordersLoading: false,
    ordersError: null,
    refreshOrders,
    tables: [],
  }),
}));
vi.mock('@/components/dashboard/providers/catalog', () => ({
  useCatalogoState: () => ({
    products: [{ id: 1, name: 'Lomo Saltado' }],
    priceOf: () => 35,
  }),
}));
vi.mock('@/components/dashboard/providers/workspace-actions', () => ({
  useWorkspaceActions: () => ({ openAccount, advanceOrder }),
}));
vi.mock('@/components/dashboard/hooks/use-accounts-scope', () => ({
  useAccountsScope: () => [],
}));
vi.mock('@/lib/waiter-permissions', () => ({
  useWaiterPermissions: () => ({ permissions: { canCheckout: true, canAnnul: true } }),
}));
vi.mock('./mozo/AccountPanel', () => ({
  AccountPanel: ({ onBack }: { onBack: () => void }) => (
    <button type="button" onClick={onBack}>
      MockAccountPanel
    </button>
  ),
}));

import { MozoView } from './MozoView';

describe('MozoView (modo real API: mesas y afiliación rápida)', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    listTables.mockResolvedValue([
      { id: 'm1', numero: '4', estado: 'LIBRE', capacidad: 4 },
      { id: 'm2', numero: '5', estado: 'RESERVADA', capacidad: 4 },
      { id: 'm3', numero: '6', estado: 'OCUPADA', capacidad: 4 },
    ]);
    openAccount.mockReturnValue('acc-new');
    advanceOrder.mockResolvedValue(true);
    notify.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    fetchMock.mockReset();
    vi.clearAllMocks();
  });

  it('valida mesa reservada/ocupada y abre cuenta en mesa libre desde API', async () => {
    render(<MozoView />);
    fireEvent.click(screen.getByRole('button', { name: /\+ Nueva cuenta/i }));
    await waitFor(() => expect(listTables).toHaveBeenCalledOnce());

    const select = screen.getByRole('combobox');
    // Intenta mesa reservada
    fireEvent.change(select, { target: { value: 'm2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Abrir cuenta' }));
    expect(notify).toHaveBeenCalledWith('Mesa reservada', expect.any(String));

    // Intenta mesa ocupada
    fireEvent.change(select, { target: { value: 'm3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Abrir cuenta' }));
    expect(notify).toHaveBeenCalledWith('Mesa ocupada', expect.any(String));

    // Abre mesa libre
    fireEvent.change(select, { target: { value: 'm1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Abrir cuenta' }));
    expect(openAccount).toHaveBeenCalledWith(expect.objectContaining({ tableApiId: 'm1', label: 'Mesa 4' }));
    expect(notify).toHaveBeenCalledWith('Cuenta abierta', expect.stringContaining('Mesa 4'));
  });

  it('afilia comensal al Club desde el modal rápido y cambia a pestaña Mis comandas', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 'c1' }),
    });
    render(<MozoView />);

    fireEvent.click(screen.getByRole('button', { name: 'Afiliar cliente' }));
    const inputs = screen.getAllByRole('textbox');
    fireEvent.change(inputs[0]!, { target: { value: 'Lucía' } });
    fireEvent.change(inputs[1]!, { target: { value: '999111222' } });
    const submitBtns = screen.getAllByRole('button', { name: 'Afiliar cliente' });
    fireEvent.click(submitBtns[submitBtns.length - 1]!);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/backend/crm/customers', expect.any(Object)));
    expect(notify).toHaveBeenCalledWith('Cliente afiliado', expect.any(String));

    // Pestaña Mis comandas
    fireEvent.click(screen.getByRole('tab', { name: 'Mis comandas' }));
    expect(screen.getByText(/Lomo Saltado/)).toBeTruthy();
  });
});
