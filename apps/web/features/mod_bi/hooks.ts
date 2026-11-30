'use client';

/**
 * Datos de la vista de analíticas (AYCDS-45): P&L, serie diaria, ranking de
 * platos, cobros por método e indicadores extendidos (horas pico, categorías,
 * canales, gastos por categoría, meseros y mermas).
 */

import { useCallback, useEffect, useState } from 'react';
import {
  DIAS_VISTA_BI,
  type BiInsights,
  type CobroMetodo,
  type Pnl,
  type PnlDia,
  type PlatoTop,
  type RangoBi,
} from '@fogoneria/contracts/mod_bi';
import { useSession } from '@/components/dashboard/providers/session';
import { biApi, rangoVista } from './api';

export type BiData = {
  pnl: Pnl | null;
  serie: PnlDia[];
  platos: PlatoTop[];
  metodos: CobroMetodo[];
  insights: BiInsights | null;
};

const VACIO: BiData = {
  pnl: null,
  serie: [],
  platos: [],
  metodos: [],
  insights: null,
};

function mensaje(error: unknown): string {
  return error instanceof Error ? error.message : 'No se pudieron cargar las analíticas.';
}

export type UseBiInput = number | RangoBi;

export function useBi(input: UseBiInput = DIAS_VISTA_BI, branchId?: string | null) {
  const { hasSession } = useSession();
  const [datos, setDatos] = useState<BiData>(VACIO);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isNumber = typeof input === 'number';
  const dias = isNumber ? input : DIAS_VISTA_BI;
  const desdeParam = isNumber ? undefined : input.desde;
  const hastaParam = isNumber ? undefined : input.hasta;
  const sucursalParam = isNumber ? (branchId ?? undefined) : (input.sucursalId ?? undefined);

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      if (!hasSession) return;
      const rango: RangoBi =
        desdeParam && hastaParam
          ? { desde: desdeParam, hasta: hastaParam, sucursalId: sucursalParam }
          : { ...rangoVista(dias), sucursalId: sucursalParam };

      setLoading(true);
      try {
        const [pnl, serie, platos, metodos, insights] = await Promise.all([
          biApi.pnl(rango, signal),
          biApi.serie(rango, signal),
          biApi.platosTop({ ...rango, limit: 10 }, signal),
          biApi.cobrosPorMetodo(rango, signal),
          biApi.insights ? biApi.insights(rango, signal).catch(() => null) : Promise.resolve(null),
        ]);
        if (signal?.aborted) return;
        setDatos({ pnl, serie, platos, metodos, insights });
        setError(null);
      } catch (problema: unknown) {
        if (signal?.aborted) return;
        setError(mensaje(problema));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [hasSession, dias, desdeParam, hastaParam, sucursalParam],
  );

  useEffect(() => {
    if (!hasSession) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void refresh(controller.signal);
    }, 0);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [hasSession, refresh]);

  return { ...datos, loading, error, refresh };
}
