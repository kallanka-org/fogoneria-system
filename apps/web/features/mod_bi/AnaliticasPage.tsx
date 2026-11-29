'use client';

import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileSpreadsheet } from 'lucide-react';
import { calcularMargen, etiquetaMetodoPago, type PnlDia } from '@fogoneria/contracts/mod_bi';
import { diaCorto, diaLima, ultimosDias } from '@fogoneria/kernel';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Select, TextInput } from '@/components/ui/fields';
import { KpiCard } from '@/components/ui/KpiCard';
import { TableCard, THead, TH, TR, TD } from '@/components/ui/data-table';
import { ChartCard } from '@/components/dashboard/workspace-ui';
import { useExpenses } from '@/components/dashboard/hooks/use-demo-expenses';
import { useBranchScope } from '@/components/dashboard/hooks/use-branch-scope';
import { useSession } from '@/components/dashboard/providers/session';
import { useNotifications } from '@/components/dashboard/providers/notifications';
import { fmtMoney } from '@/lib/domain';
import { useBi } from './hooks';
import { exportBiCsv, exportBiExcel } from './export-bi';

const ventasPorDiaDemo: PnlDia[] = [
  { fecha: '2026-11-16', ventas: 320, gastos: 120, margen: 200 },
  { fecha: '2026-11-17', ventas: 410, gastos: 140, margen: 270 },
  { fecha: '2026-11-18', ventas: 380, gastos: 110, margen: 270 },
  { fecha: '2026-11-19', ventas: 520, gastos: 160, margen: 360 },
  { fecha: '2026-11-20', ventas: 740, gastos: 210, margen: 530 },
  { fecha: '2026-11-21', ventas: 890, gastos: 250, margen: 640 },
  { fecha: '2026-11-22', ventas: 610, gastos: 180, margen: 430 },
];

const platosDemo = [
  { nombre: 'Lomo Saltado', unidades: 86, ingresos: 2752, margen: 1650 },
  { nombre: 'Ceviche Clásico', unidades: 74, ingresos: 2220, margen: 1330 },
  { nombre: 'Ají de Gallina', unidades: 51, ingresos: 1428, margen: 880 },
  { nombre: 'Pisco Sour', unidades: 47, ingresos: 940, margen: 690 },
];

const tick = { fontSize: 12, fill: 'var(--c-mute)' };
const tooltipStyle = {
  background: 'var(--c-surface)',
  border: '1px solid rgba(128,128,128,0.2)',
  borderRadius: '12px',
  fontSize: '12px',
  color: 'var(--c-strong)',
};
const DONUT_COLORS = ['#9a3412', '#d97706', '#0f766e', '#2563eb', '#7c3aed'];

const ETIQUETA_CANAL: Record<string, string> = {
  MESA: 'Salón (Mesa)',
  BARRA: 'Barra',
  DELIVERY: 'Delivery',
  WEB: 'Web / Llevar',
};

const ETIQUETA_GASTO: Record<string, string> = {
  INSUMOS: 'Insumos',
  PERSONAL: 'Personal',
  SERVICIOS: 'Servicios',
  ALQUILER: 'Alquiler',
  MARKETING: 'Marketing',
  OTROS: 'Otros',
};

type PresetKey = 'hoy' | '7d' | '30d' | 'mes' | 'custom';

function rangoPreset(preset: Exclude<PresetKey, 'custom'>): { desde: string; hasta: string } {
  const hoy = diaLima();
  if (preset === 'hoy') return { desde: hoy, hasta: hoy };
  if (preset === '7d') return ultimosDias(7);
  if (preset === '30d') return ultimosDias(30);
  return { desde: `${hoy.slice(0, 7)}-01`, hasta: hoy };
}

function zeroFillSerie(serie: PnlDia[], desde: string, hasta: string): PnlDia[] {
  const byDate = new Map(serie.map((d) => [d.fecha, d]));
  const start = new Date(`${desde}T00:00:00Z`);
  const end = new Date(`${hasta}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return serie;
  }
  const days = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
  if (days > 62) return serie; // En rangos largos dejamos solo días con movimiento
  const result: PnlDia[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10);
    result.push(byDate.get(d) ?? { fecha: d, ventas: 0, gastos: 0, margen: 0 });
  }
  return result;
}

/** Analíticas BI: filtros por fecha/sucursal, KPIs ejecutivos, gráficos Recharts y exportación Excel/CSV. */
export function AnaliticasPage() {
  const { hasSession, currentUser } = useSession();
  const { activeBranchId, branches } = useBranchScope();
  const { expenses } = useExpenses();
  const { notify } = useNotifications();

  const [preset, setPreset] = useState<PresetKey>('7d');
  const [rango, setRango] = useState(() => rangoPreset('7d'));
  const [branchFilter, setBranchFilter] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const isAdmin = currentUser?.role === 'admin';
  const branchList = useMemo(
    () => (branches ?? []).filter((b) => b.id.length > 20),
    [branches],
  );

  // Si el admin eligió una sede en el filtro local, se usa esa; si no, respeta la del sidebar si es un UUID válido.
  const effectiveSucursalId = useMemo(() => {
    if (!isAdmin) return undefined;
    if (branchFilter === 'ALL') return undefined;
    if (branchFilter) return branchFilter;
    return activeBranchId && activeBranchId.length > 20 ? activeBranchId : undefined;
  }, [isAdmin, branchFilter, activeBranchId]);

  const { pnl, serie, platos, metodos, insights, loading, error } = useBi({
    desde: rango.desde,
    hasta: rango.hasta,
    sucursalId: effectiveSucursalId,
  });

  const isLive = Boolean(hasSession || pnl);

  const gastosDemo = useMemo(
    () =>
      (expenses ?? []).reduce(
        (total, gasto) => total + (Number(gasto.amount.replace(/S\/\.?|[$,\s]/g, '')) || 0),
        0,
      ),
    [expenses],
  );

  const ventas = isLive
    ? (pnl?.ventas ?? 0)
    : ventasPorDiaDemo.reduce((suma, dia) => suma + dia.ventas, 0);
  const gastos = isLive ? (pnl?.gastos ?? 0) : gastosDemo;
  const margen = isLive ? (pnl?.margen ?? 0) : calcularMargen(ventas, gastos);
  const margenPct = ventas > 0 ? Math.round((margen / ventas) * 100) : 0;
  const propinas = isLive ? (pnl?.propinas ?? 0) : 0;
  const ordenes = insights?.ordenes ?? 0;
  const ticketPromedio = insights?.ticketPromedio ?? (ordenes > 0 ? ventas / ordenes : 0);
  const mermasCosto = insights?.mermasCosto ?? 0;

  const serieCompleta = useMemo(() => {
    if (!isLive) return ventasPorDiaDemo;
    if (serie.length === 0 && ventas === 0 && gastos === 0) return [];
    return zeroFillSerie(serie, rango.desde, rango.hasta);
  }, [isLive, serie, ventas, gastos, rango.desde, rango.hasta]);

  const chartDiario = useMemo(
    () =>
      serieCompleta.map((dia) => ({
        name: serieCompleta.length <= 10 ? diaCorto(dia.fecha) : dia.fecha.slice(5),
        ventas: dia.ventas,
        gastos: dia.gastos,
        margen: dia.margen,
      })),
    [serieCompleta],
  );

  const topPlatos = isLive
    ? platos.map((p) => ({
        name: p.nombre,
        qty: p.unidades,
        ingresos: p.ingresos,
        margen: p.margen ?? p.ingresos,
      }))
    : platosDemo.map((p) => ({
        name: p.nombre,
        qty: p.unidades,
        ingresos: p.ingresos,
        margen: p.margen,
      }));

  const horasData = useMemo(
    () =>
      (insights?.porHora ?? []).map((h) => ({
        name: `${String(h.hora).padStart(2, '0')}h`,
        ventas: h.ventas,
        ordenes: h.ordenes,
      })),
    [insights],
  );

  const totalMetodos = useMemo(
    () => metodos.reduce((acc, m) => acc + m.monto, 0),
    [metodos],
  );

  const metodosPie = useMemo(
    () =>
      metodos.map((m) => ({
        name: etiquetaMetodoPago(m.metodo),
        value: m.monto,
        cobros: m.cobros,
        pct: totalMetodos > 0 ? Math.round((m.monto / totalMetodos) * 100) : 0,
      })),
    [metodos, totalMetodos],
  );

  const categoriasData = useMemo(
    () =>
      (insights?.porCategoria ?? []).slice(0, 6).map((c) => ({
        name: c.categoria,
        ingresos: c.ingresos,
        unidades: c.unidades,
      })),
    [insights],
  );

  const gastosCatData = useMemo(
    () =>
      (insights?.gastosPorCategoria ?? []).map((g) => ({
        name: ETIQUETA_GASTO[g.categoria] ?? g.categoria,
        monto: g.monto,
      })),
    [insights],
  );

  const canalesData = insights?.porCanal ?? [];
  const meserosData = insights?.porMesero ?? [];

  const sucursalLabel = useMemo(() => {
    if (!effectiveSucursalId) return 'Todas las sucursales';
    return branchList.find((b) => b.id === effectiveSucursalId)?.name ?? 'Sucursal actual';
  }, [effectiveSucursalId, branchList]);

  const applyPreset = (next: Exclude<PresetKey, 'custom'>) => {
    setPreset(next);
    setRango(rangoPreset(next));
  };

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      await exportBiExcel({
        desde: rango.desde,
        hasta: rango.hasta,
        sucursalLabel,
        pnl,
        serie: serieCompleta,
        platos,
        metodos,
        insights,
      });
      notify?.('Excel exportado', `Analíticas (${rango.desde} a ${rango.hasta}) descargadas.`);
    } catch {
      notify?.('Error al exportar', 'No se pudo generar el archivo Excel.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportCsv = () => {
    exportBiCsv({
      desde: rango.desde,
      hasta: rango.hasta,
      sucursalLabel,
      pnl,
      serie: serieCompleta,
      platos,
      metodos,
      insights,
    });
    notify?.('CSV exportado', `Serie diaria (${rango.desde} a ${rango.hasta}) descargada.`);
  };

  return (
    <div className="space-y-6">
      {/* Barra de filtros de fecha, sucursal y exportación BI */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['hoy', 'Hoy'],
                ['7d', '7 días'],
                ['30d', '30 días'],
                ['mes', 'Este mes'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => applyPreset(key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  preset === key
                    ? 'bg-primary text-white'
                    : 'border border-ink-900/15 bg-surface text-ink-600 hover:border-primary/40 hover:text-primary'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={exporting}
              onClick={handleExportCsv}
            >
              <Download size={14} className="mr-1.5 inline" />
              CSV
            </Button>
            <Button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportExcel()}
            >
              <FileSpreadsheet size={14} className="mr-1.5 inline" />
              {exporting ? 'Exportando...' : 'Excel'}
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-ink-900/[0.06]">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-ink-400">Periodo</span>
            <TextInput
              type="date"
              aria-label="Desde"
              value={rango.desde}
              onChange={(e) => {
                setPreset('custom');
                setRango((prev) => ({ ...prev, desde: e.target.value }));
              }}
              className="w-auto tnum text-xs"
            />
            <span className="text-xs text-ink-400">a</span>
            <TextInput
              type="date"
              aria-label="Hasta"
              value={rango.hasta}
              onChange={(e) => {
                setPreset('custom');
                setRango((prev) => ({ ...prev, hasta: e.target.value }));
              }}
              className="w-auto tnum text-xs"
            />
          </div>

          {isAdmin && branchList.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-ink-400">Sucursal</span>
              <Select
                aria-label="Filtrar por sucursal"
                value={effectiveSucursalId ?? 'ALL'}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="w-auto text-xs"
              >
                <option value="ALL">Todas las sucursales</option>
                {branchList.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>
      </Card>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"
        >
          {error}
        </div>
      )}

      {/* 5 KPIs ejecutivos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard
          label="Ventas del periodo"
          value={fmtMoney(ventas)}
          hint={pnl ? `comprobado ${fmtMoney(pnl.comprobado)}` : isLive ? 'cargando…' : 'demo'}
        />
        <KpiCard
          label="Ticket promedio"
          value={fmtMoney(ticketPromedio)}
          hint={`${ordenes} ${ordenes === 1 ? 'orden pagada' : 'órdenes pagadas'}`}
        />
        <KpiCard
          label="Gastos operativos"
          value={fmtMoney(gastos)}
          hint="egresos pagados"
        />
        <KpiCard
          label="Margen neto"
          value={fmtMoney(margen)}
          hint={`${margenPct}% sobre ventas`}
        />
        <KpiCard
          label="Propinas"
          value={fmtMoney(propinas)}
          hint={
            mermasCosto > 0
              ? `mermas ${fmtMoney(mermasCosto)}`
              : 'traspaso al personal, no es ingreso'
          }
        />
      </div>

      {/* Gráfico 1: Ventas vs Gastos por día */}
      <ChartCard
        title="Ventas vs Gastos por día"
        subtitle={`${rango.desde} a ${rango.hasta} · ${sucursalLabel}${loading ? ' · actualizando…' : ''}`}
      >
        {chartDiario.length === 0 ? (
          <EmptyChart message="Sin ventas ni gastos registrados en el rango seleccionado." />
        ) : (
          <div className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartDiario} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={tick} dy={8} />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={tick}
                  width={56}
                  tickFormatter={(v) => `S/${v}`}
                />
                <Tooltip
                  formatter={(value, name) => [fmtMoney(Number(value)), String(name)]}
                  contentStyle={tooltipStyle}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="ventas" name="Ventas" fill="#9a3412" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="gastos" name="Gastos" fill="#d97706" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>

      {/* Fila 2 de gráficos: Horas pico + Mix de medios de pago */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard
          title="Horas pico de demanda"
          subtitle="Ventas por hora (hora de Lima)"
        >
          {horasData.length === 0 ? (
            <EmptyChart message="Aún no hay órdenes pagadas para calcular horas pico." />
          ) : (
            <div className="h-full w-full text-primary">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={horasData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={tick} dy={6} />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={tick}
                    width={52}
                    tickFormatter={(v) => `S/${v}`}
                  />
                  <Tooltip
                    formatter={(value) => [fmtMoney(Number(value)), 'Ventas']}
                    contentStyle={tooltipStyle}
                  />
                  <Bar dataKey="ventas" name="Ventas" fill="currentColor" radius={[4, 4, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="Cobros por método de pago"
          subtitle="Participación porcentual sobre cobros"
        >
          {metodosPie.length === 0 ? (
            <EmptyChart message="Sin cobros registrados en el rango." />
          ) : (
            <div className="h-full w-full flex flex-col sm:flex-row items-center gap-4">
              <div className="h-44 w-full sm:w-1/2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={metodosPie}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={44}
                      outerRadius={72}
                      paddingAngle={3}
                    >
                      {metodosPie.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => [fmtMoney(Number(value)), 'Monto']}
                      contentStyle={tooltipStyle}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full sm:w-1/2 space-y-2 text-xs">
                {metodosPie.map((m, idx) => (
                  <div key={m.name} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-ink-700 truncate">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                      />
                      {m.name} ({m.pct}%)
                    </span>
                    <span className="font-medium tnum text-ink-900">{fmtMoney(m.value)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </ChartCard>
      </div>

      {/* Fila 3 de gráficos: Ventas por categoría + Gastos por categoría */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard
          title="Ventas por categoría de carta"
          subtitle="Ingresos por familia de platos"
        >
          {categoriasData.length === 0 ? (
            <EmptyChart message="Sin platos vendidos en este periodo." />
          ) : (
            <div className="h-full w-full text-primary">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoriasData}
                  layout="vertical"
                  margin={{ top: 4, right: 12, left: 12, bottom: 0 }}
                >
                  <XAxis
                    type="number"
                    axisLine={false}
                    tickLine={false}
                    tick={tick}
                    tickFormatter={(v) => `S/${v}`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={tick}
                    width={96}
                  />
                  <Tooltip
                    formatter={(value) => [fmtMoney(Number(value)), 'Ingresos']}
                    contentStyle={tooltipStyle}
                  />
                  <Bar dataKey="ingresos" name="Ingresos" fill="currentColor" radius={[0, 4, 4, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="Gastos por categoría"
          subtitle="Distribución de egresos operativos"
        >
          {gastosCatData.length === 0 ? (
            <EmptyChart message="Sin gastos registrados en este periodo." />
          ) : (
            <div className="h-full w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={gastosCatData}
                  layout="vertical"
                  margin={{ top: 4, right: 12, left: 12, bottom: 0 }}
                >
                  <XAxis
                    type="number"
                    axisLine={false}
                    tickLine={false}
                    tick={tick}
                    tickFormatter={(v) => `S/${v}`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={tick}
                    width={96}
                  />
                  <Tooltip
                    formatter={(value) => [fmtMoney(Number(value)), 'Gastos']}
                    contentStyle={tooltipStyle}
                  />
                  <Bar dataKey="monto" name="Gastos" fill="#d97706" radius={[0, 4, 4, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>
      </div>

      {/* Tablas ejecutivas: Top Platos + Rendimiento por Mesero */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <h3 className="text-sm font-medium text-ink-900 mb-3">Platos más vendidos</h3>
          <TableCard>
            <THead>
              <tr>
                <TH>Plato</TH>
                <TH right>Porciones</TH>
                <TH right>Ingresos</TH>
                <TH right>Margen est.</TH>
              </tr>
            </THead>
            <tbody>
              {topPlatos.length === 0 ? (
                <TR>
                  <TD colSpan={4} tone="muted" className="text-center py-6">
                    Sin platos vendidos en el rango seleccionado.
                  </TD>
                </TR>
              ) : (
                topPlatos.map((plato) => (
                  <TR key={plato.name}>
                    <TD tone="strong">{plato.name}</TD>
                    <TD right className="tnum">{plato.qty}</TD>
                    <TD right className="tnum">{fmtMoney(plato.ingresos)}</TD>
                    <TD right className="tnum">{fmtMoney(plato.margen)}</TD>
                  </TR>
                ))
              )}
            </tbody>
          </TableCard>
        </div>

        <div>
          <h3 className="text-sm font-medium text-ink-900 mb-3">Rendimiento por mesero</h3>
          <TableCard>
            <THead>
              <tr>
                <TH>Mesero</TH>
                <TH right>Órdenes</TH>
                <TH right>Ventas</TH>
                <TH right>Ticket</TH>
                <TH right>Propinas</TH>
              </tr>
            </THead>
            <tbody>
              {meserosData.length === 0 ? (
                <TR>
                  <TD colSpan={5} tone="muted" className="text-center py-6">
                    Sin ventas asignadas a meseros en este rango.
                  </TD>
                </TR>
              ) : (
                meserosData.map((m) => (
                  <TR key={m.meseroId ?? m.nombre}>
                    <TD tone="strong">{m.nombre}</TD>
                    <TD right className="tnum">{m.ordenes}</TD>
                    <TD right className="tnum">{fmtMoney(m.ventas)}</TD>
                    <TD right className="tnum">{fmtMoney(m.ticketPromedio)}</TD>
                    <TD right className="tnum">{fmtMoney(m.propinas)}</TD>
                  </TR>
                ))
              )}
            </tbody>
          </TableCard>
        </div>

        {/* Resumen P&L y Canales */}
        <div>
          <h3 className="text-sm font-medium text-ink-900 mb-3">Gastos vs ingresos</h3>
          <TableCard>
            <THead>
              <tr>
                <TH>Concepto</TH>
                <TH right>Monto</TH>
              </tr>
            </THead>
            <tbody>
              <TR>
                <TD>Ventas del periodo</TD>
                <TD tone="strong" right className="tnum">{fmtMoney(ventas)}</TD>
              </TR>
              <TR>
                <TD>Gastos registrados</TD>
                <TD tone="strong" right className="tnum">-{fmtMoney(gastos)}</TD>
              </TR>
              {pnl && pnl.ventaSinComprobante > 0 && (
                <TR>
                  <TD>Venta sin comprobante</TD>
                  <TD right className="tnum">{fmtMoney(pnl.ventaSinComprobante)}</TD>
                </TR>
              )}
              {mermasCosto > 0 && (
                <TR>
                  <TD>Costo estimado de mermas</TD>
                  <TD right className="tnum">-{fmtMoney(mermasCosto)}</TD>
                </TR>
              )}
              <TR>
                <TD tone="strong">Margen</TD>
                <TD tone="strong" right className="tnum">{fmtMoney(margen)}</TD>
              </TR>
            </tbody>
          </TableCard>
        </div>

        <div>
          <h3 className="text-sm font-medium text-ink-900 mb-3">
            Cobros por método {canalesData.length > 0 ? 'y canal' : ''}
          </h3>
          <TableCard>
            <THead>
              <tr>
                <TH>Método</TH>
                <TH right>Cobros</TH>
                <TH right>Monto</TH>
              </tr>
            </THead>
            <tbody>
              {metodos.length === 0 ? (
                <TR>
                  <TD tone="muted">Sin cobros en el rango.</TD>
                  <TD right>—</TD>
                  <TD right>—</TD>
                </TR>
              ) : (
                metodos.map((metodo) => (
                  <TR key={metodo.metodo}>
                    <TD tone="strong">{etiquetaMetodoPago(metodo.metodo)}</TD>
                    <TD right className="tnum">{metodo.cobros}</TD>
                    <TD right className="tnum">{fmtMoney(metodo.monto)}</TD>
                  </TR>
                ))
              )}
            </tbody>
          </TableCard>
          {canalesData.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {canalesData.map((c) => (
                <span
                  key={c.canal}
                  className="inline-flex items-center gap-1.5 rounded-full border border-ink-900/10 bg-surface px-3 py-1 text-xs text-ink-600"
                >
                  <strong className="font-medium text-ink-900">
                    {ETIQUETA_CANAL[c.canal] ?? c.canal}:
                  </strong>
                  {c.ordenes} órd. · {fmtMoney(c.ventas)}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="h-full w-full flex items-center justify-center text-center px-4">
      <p className="text-sm text-ink-400">{message}</p>
    </div>
  );
}
