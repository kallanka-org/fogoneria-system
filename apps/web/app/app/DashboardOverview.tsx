"use client";

import Link from "next/link";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { diaCorto } from "@fogoneria/kernel";
import { DIAS_VISTA_BI } from "@fogoneria/contracts/mod_bi";
import { useBi } from "@/features/mod_bi";
import { useLiveData } from "@/components/dashboard/providers/live";
import { useBranchScope } from "@/components/dashboard/hooks/use-branch-scope";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { KpiCard } from "@/components/ui/KpiCard";
import { ChartCard } from "@/components/dashboard/workspace-ui";
import { fmtMoney } from "@/lib/domain";

const tick = { fontSize: 12, fill: "var(--c-mute)" };
const tooltipStyle = {
  background: "var(--c-surface)",
  border: "1px solid rgba(128,128,128,0.2)",
  borderRadius: "12px",
  fontSize: "12px",
  color: "var(--c-strong)",
};

const QUICK_LINKS = [
  { href: "/app/mesas", title: "Mapa de mesas", desc: "Estado del salón y cuentas abiertas" },
  { href: "/app/ordenes", title: "Órdenes en vivo", desc: "Seguimiento KDS y alertas de SLA" },
  { href: "/app/caja", title: "Caja y cobros", desc: "Turno activo, arqueo y cuentas por cobrar" },
  { href: "/app/analiticas", title: "Analíticas P&L", desc: "Ventas, margen neto y platos top" },
];

/** Dashboard operativo real del restaurante (sin métricas ficticias de tráfico web). */
export function DashboardOverview() {
  const { activeBranch, activeBranchId } = useBranchScope();
  const { orders, tables, reservations } = useLiveData();
  // La vista `todas` (o un id que no es UUID) pide el agregado de la empresa;
  // con una sucursal concreta el BI se acota para que las cifras coincidan
  // con el nombre que se muestra en el encabezado.
  const biBranchId = activeBranchId && activeBranchId.length > 20 ? activeBranchId : undefined;
  const { pnl, serie, platos } = useBi(DIAS_VISTA_BI, biBranchId);

  const activeOrders = orders.filter(
    (o) => o.status === "pendiente" || o.status === "cocina" || o.status === "listo",
  );
  const inKitchen = orders.filter((o) => o.status === "cocina").length;
  const occupiedTables = tables.filter((t) => t.status === "ocupada").length;
  const pendingReservations = reservations.filter((r) => r.status === "por_confirmar").length;

  const ventas7d = pnl?.ventas ?? 0;
  const margen7d = pnl?.margen ?? 0;
  const chartData = serie.map((d) => ({ name: diaCorto(d.fecha), v: d.ventas }));

  return (
    <div className="animate-[fadeIn_0.3s_ease-out]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-section font-medium text-ink-900">
            Hoy en tu restaurante
          </h2>
          <p className="text-sm text-ink-400 mt-1">
            {activeBranch.name} · Resumen operativo en tiempo real y desempeño de los últimos 7 días.
          </p>
        </div>
        <Button href="/app/ordenes" className="w-max">
          Ver pedidos en vivo
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KpiCard
          label="Ventas 7 días"
          value={fmtMoney(ventas7d)}
          hint={`Margen ${fmtMoney(margen7d)}`}
        />
        <KpiCard
          label="Comandas activas"
          value={String(activeOrders.length)}
          hint={`${inKitchen} en cocina ahora`}
        />
        <KpiCard
          label="Mesas ocupadas"
          value={`${occupiedTables}/${tables.length}`}
          hint={`${tables.filter((t) => t.status === "libre").length} libres ahora`}
        />
        <KpiCard
          label="Reservas hoy"
          value={String(reservations.length)}
          hint={`${pendingReservations} por confirmar`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="lg:col-span-2">
          <ChartCard
            title="Ventas por día (últimos 7 días)"
            subtitle="Ingresos reales de comandas cobradas"
          >
            {chartData.length === 0 ? (
              <p className="text-sm text-ink-400 text-center py-12">
                Aún no hay ventas registradas en los últimos 7 días.
              </p>
            ) : (
              <div className="h-full w-full text-primary">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 5, right: 8, left: -8, bottom: 0 }}>
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={tick} dy={10} />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={tick}
                      width={52}
                      tickFormatter={(v) => `S/${v}`}
                    />
                    <Tooltip
                      formatter={(value) => [fmtMoney(Number(value)), "Ventas"]}
                      contentStyle={tooltipStyle}
                    />
                    <Bar dataKey="v" name="Ventas" fill="currentColor" radius={[4, 4, 0, 0]} barSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </ChartCard>
        </div>

        <Card>
          <h3 className="text-sm font-medium text-ink-900 mb-3">Platos más vendidos</h3>
          {platos.length === 0 ? (
            <p className="text-sm text-ink-400">Sin ventas registradas todavía.</p>
          ) : (
            <ul className="divide-y divide-ink-900/[0.06]">
              {platos.slice(0, 5).map((p) => (
                <li key={p.platoId} className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                  <span className="text-sm text-ink-900 truncate">{p.nombre}</span>
                  <span className="text-xs font-medium text-ink-600 tnum shrink-0">
                    {p.unidades} uds · {fmtMoney(p.ingresos)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {QUICK_LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="block rounded-2xl border border-ink-900/10 bg-surface p-4 hover:border-primary/40 transition-colors"
          >
            <p className="text-sm font-medium text-ink-900">{item.title}</p>
            <p className="text-xs text-ink-400 mt-1">{item.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
