// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_WAITER_PERMISSIONS,
  readWaiterPermissions,
  useWaiterPermissions,
  writeWaiterPermissions,
} from './waiter-permissions';

describe('waiter-permissions', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('lee defaults, persiste cambios y alterna permisos con el hook', () => {
    expect(readWaiterPermissions('emp-1')).toEqual(DEFAULT_WAITER_PERMISSIONS);

    writeWaiterPermissions({ canCheckout: false, canAnnul: true }, 'emp-1');
    expect(readWaiterPermissions('emp-1')).toEqual({ canCheckout: false, canAnnul: true });

    window.localStorage.setItem('fogoneria:waiter-perms:emp-bad', '{bad-json');
    expect(readWaiterPermissions('emp-bad')).toEqual(DEFAULT_WAITER_PERMISSIONS);

    const { result } = renderHook(() => useWaiterPermissions('emp-1'));
    expect(result.current.permissions.canCheckout).toBe(false);

    act(() => {
      result.current.togglePermission('canCheckout');
    });
    expect(result.current.permissions.canCheckout).toBe(true);

    act(() => {
      result.current.togglePermission('canAnnul');
    });
    expect(result.current.permissions.canAnnul).toBe(false);
  });
});
