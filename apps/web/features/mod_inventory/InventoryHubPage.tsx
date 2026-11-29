"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeftRight, ArrowUpRight, ChefHat, Package } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { KpiCard } from "@/components/ui/KpiCard";
import { useBranchScope } from "@/components/dashboard/hooks/use-branch-scope";
import { useSession } from "@/components/dashboard/providers/session";
import { useInventory } from "@/features/mod_inventory/provider";
import { ChartCard } from "@/components/dashboard/workspace-ui";
import { inventarioApi, type InsumoStock } from "./api";

const tick = { fontSize: 12, fill: "var(--c-mute)" };

const quickCards = [
  {
    label: "Stock por sucursal",
    description: "Controla existencias, crea insumos nuevos y registra entradas, mermas o ajustes.",
    href: "/app/modulos/inventario/stock",
    icon: Package,
  },
  {
    label: "Escandallos y recetas",
    description: "Define qué insumos descuenta cada plato automáticamente al entregarse en salón.",
    href: "/app/modulos/inventario/stock?tab=escandallos",
    icon: ChefHat,
  },
  {
    label: "Kardex de movimientos",
    description: "Audita entradas de compra, consumos automáticos por comanda, mermas y reversiones.",
    href: "/app/modulos/inventario/movimientos",
    icon: ArrowLeftRight,
  },
] as const;

/** Workspace Inventario: KPIs reales + gráfico de estado + tarjetas visuales de acceso directo. */
export function InventoryHubPage() {
  const { hasSession, currentUser } = useSession();
  const { activeBranchId } = useBranchScope();
  const { ingredients, movements } = useInventory();

  const [apiStock, setApiStock] = useState<InsumoStock[]>([]);
  const [apiMovCount, setApiMovCount] = useState(0);

  const sucursalQuery =
    currentUser?.role === "admin" && activeBranchId && activeBranchId.length > 20
      ? activeBranchId
      : undefined;

  useEffect(() => {
    if (!hasSession) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      Promise.all([
        inventarioApi.stock({ sucursalId: sucursalQuery, signal: controller.signal }),
        inventarioApi.movimientos({
          sucursalId: sucursalQuery,
          limit: 200,
          signal: controller.signal,
        }),
      ])
        .then(([stock, movs]) => {
          setApiStock(stock.items);
          setApiMovCount(movs.items.length);
        })
        .catch(() => {
          // El hub degrada a ceros si falla la red; el detalle muestra el error completo.
        });
    }, 0);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [hasSession, sucursalQuery]);

  const totalInsumos = hasSession ? apiStock.length : ingredients.length;
  const totalMovimientos = hasSession ? apiMovCount : movements.length;
  const critical = hasSession
    ? apiStock.filter((i) => i.estado !== "OPTIMO").length
    : ingredients.filter((i) => i.state !== "Óptimo").length;

  const chartData = useMemo(() => {
    if (hasSession) {
      const optimo = apiStock.filter((i) => i.estado === "OPTIMO").length;
      const bajo = apiStock.filter((i) => i.estado === "BAJO").length;
      const agotado = apiStock.filter((i) => i.estado === "AGOTADO").length;
      return [
        { name: "Óptimo", v: optimo },
        { name: "Stock bajo", v: bajo },
        { name: "Agotado", v: agotado },
      ];
    }
    const byCategory = ingredients.reduce<Record<string, number>>((acc, i) => {
      acc[i.category] = (acc[i.category] ?? 0) + 1;
      return acc;
    }, {});
    return Object.entries(byCategory).map(([name, v]) => ({ name, v }));
  }, [hasSession, apiStock, ingredients]);

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
        <KpiCard
          label="Insumos registrados"
          value={String(totalInsumos)}
          hint={`${critical} en nivel crítico`}
        />
        <KpiCard
          label="Movimientos registrados"
          value={String(totalMovimientos)}
          hint="entradas, consumos y ajustes"
        />
        <KpiCard
          label="En crítico"
          value={String(critical)}
          hint={critical > 0 ? "requieren reposición" : "stock saludable"}
        />
      </div>

      {critical > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/70 bg-amber-50/70 px-4 py-3 dark:border-amber-800/60 dark:bg-amber-950/30">
          <p className="text-sm text-amber-900 dark:text-amber-200">
            Tienes <strong className="font-semibold">{critical}</strong> insumo(s) con stock bajo o
            agotado.
          </p>
          <Link
            href="/app/modulos/inventario/stock?filtro=critico"
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-700/20 bg-surface px-3.5 py-1.5 text-xs font-medium text-ink-900 hover:border-primary/40 hover:text-primary transition-colors"
          >
            Ver stock crítico
            <ArrowUpRight size={13} />
          </Link>
        </div>
      )}

      <ChartCard
        title={hasSession ? "Salud del inventario" : "Insumos por categoría"}
        subtitle={hasSession ? "Distribución actual por semáforo de stock" : "Maestro actual"}
      >
        <div className="h-full w-full text-primary">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={tick} dy={8} interval={0} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={tick} width={32} />
              <Tooltip
                cursor={{ fill: "var(--c-ink-900)", fillOpacity: 0.04 }}
                contentStyle={{
                  background: "var(--c-surface)",
                  border: "1px solid var(--c-border)",
                  borderRadius: 12,
                  fontSize: 12,
                }}
                formatter={(val) => [`${val} insumos`, "Cantidad"]}
              />
              <Bar dataKey="v" fill="currentColor" radius={[6, 6, 0, 0]} barSize={32} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      <div>
        <h3 className="text-lg font-semibold text-ink-900 mb-4">Gestión de inventario</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {quickCards.map(({ label, description, href, icon: Icon }) => (
            <Link
              key={label}
              href={href}
              className="group flex items-start gap-4 rounded-2xl border border-ink-900/10 bg-surface p-5 transition-all hover:border-primary/40 hover:shadow-sm"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-white">
                <Icon size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-ink-900 group-hover:text-primary transition-colors">
                    {label}
                  </span>
                  <ArrowUpRight
                    size={16}
                    className="shrink-0 text-ink-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
                  />
                </div>
                <p className="mt-1 text-xs leading-relaxed text-ink-500">{description}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
