// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./api', () => ({
  rrhhApi: {
    listEmpleados: vi.fn().mockResolvedValue([
      { id: 'e1', nombre: 'Ana', sucursalId: 's1', activo: true, rol: 'Mesero', enTurno: true },
    ]),
    listAsistencias: vi.fn().mockResolvedValue([
      { id: 'a1', empleadoId: 'e1', empleado: 'Ana', fecha: '2026-11-28', estado: 'PRESENTE', horaEntrada: null, horaSalida: null, fuente: 'PIN' },
    ]),
    listPropinasPorTrabajador: vi.fn().mockResolvedValue({
      fecha: '2026-11-28',
      total: 30,
      items: [{ meseroId: 'u1', nombre: 'Ana', monto: 30, ordenes: 2 }],
    }),
  },
}));
vi.mock('@/components/dashboard/providers/session', () => ({
  useSession: () => ({ hasSession: true, currentUser: { role: 'admin', empresaId: 'e1' } }),
}));
vi.mock('@/components/dashboard/providers/notifications', () => ({
  useNotifications: () => ({ notify: vi.fn() }),
}));
vi.mock('@/components/dashboard/hooks/use-active-branch', () => ({
  useActiveBranchId: () => '11111111-1111-4111-8111-111111111111',
}));

import { StaffWorkspace } from './StaffWorkspace';

describe('StaffWorkspace (modo real API)', () => {
  afterEach(() => {
    cleanup();
  });

  it('carga KPIs reales de empleados, asistencia y propinas', async () => {
    render(<StaffWorkspace />);
    await waitFor(() => expect(screen.getByText('S/ 30.00')).toBeTruthy());
    expect(screen.getByText('1/1')).toBeTruthy();
    expect(screen.getByText('100%')).toBeTruthy();
  });
});
