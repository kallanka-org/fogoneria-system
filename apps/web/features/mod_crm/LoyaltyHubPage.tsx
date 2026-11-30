"use client";

import Link from "next/link";
import { ArrowUpRight, Sparkles, Ticket, Users } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { KpiCard } from "@/components/ui/KpiCard";
import { useLoyaltyData } from "@/components/dashboard/hooks/use-loyalty-data";
import { ChartCard } from "@/components/dashboard/workspace-ui";

const tick = { fontSize: 12, fill: "var(--c-mute)" };

const quickCards = [
  {
    label: "Crear cupón",
    description: "Configura descuentos por porcentaje o monto fijo para campañas activas.",
    href: "/app/promociones?nuevo=1",
    icon: Ticket,
  },
  {
    label: "Regla de puntos",
    description: "Define cuántos puntos acumula cada comensal por cada sol consumido.",
    href: "/app/modulos/fidelizacion/regla",
    icon: Sparkles,
  },
  {
    label: "Clientes por segmento",
    description: "Filtra comensales Nuevos, Frecuentes y VIP para acciones dirigidas.",
    href: "/app/clientes?segmento=todos",
    icon: Users,
  },
] as const;

/** Workspace Fidelización: KPIs + gráfico de canjes + tarjetas de acceso directo. */
export function LoyaltyHubPage() {
  const { customers, coupons } = useLoyaltyData();
  const points = customers.reduce((s, c) => s + c.points, 0);
  const redeemed = coupons.reduce((s, c) => s + c.used, 0);
  const chartData = coupons.slice(0, 5).map((c) => ({ name: c.code.slice(0, 8), v: c.used }));

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
        <KpiCard
          label="Puntos circulando"
          value={points.toLocaleString("es-PE")}
          hint={`en ${customers.length} clientes`}
        />
        <KpiCard label="Cupones canjeados" value={String(redeemed)} hint="acumulados" />
        <KpiCard label="Clientes frecuentes" value={String(customers.length)} hint="registrados" />
      </div>

      <ChartCard title="Canjes por cupón" subtitle="Uso real del maestro">
        <div className="h-full w-full text-primary">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={tick} dy={8} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={tick} width={32} />
              <Tooltip
                cursor={{ fill: "var(--c-ink-900)", fillOpacity: 0.04 }}
                contentStyle={{
                  background: "var(--c-surface)",
                  border: "1px solid var(--c-border)",
                  borderRadius: 12,
                  fontSize: 12,
                }}
                formatter={(val) => [`${val} canjes`, "Uso"]}
              />
              <Bar dataKey="v" fill="currentColor" radius={[6, 6, 0, 0]} barSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      <div>
        <h3 className="text-lg font-semibold text-ink-900 mb-4">Acciones de fidelización</h3>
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
