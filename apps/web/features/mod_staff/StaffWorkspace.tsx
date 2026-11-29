"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarClock,
  ClipboardCheck,
  Coins,
  ShieldCheck,
  Users,
} from "lucide-react";
import { diaLima } from "@fogoneria/kernel";
import type { Asistencia, Empleado, PropinasDiaResumen } from "@fogoneria/contracts/mod_staff";
import { initialAttendance, initialEmployees } from "@/lib/erp";
import { KpiCard } from "@/components/ui/KpiCard";
import { useSession } from "@/components/dashboard/providers/session";
import { useActiveBranchId } from "@/components/dashboard/hooks/use-active-branch";
import { WaiterPermissionsCard } from "./WaiterPermissionsCard";
import { rrhhApi } from "./api";

const quickCards = [
  {
    label: "Marcar asistencia",
    description: "Registra entradas, salidas y revisa el cumplimiento semanal del equipo.",
    href: "/app/modulos/personal/asistencia",
    icon: ClipboardCheck,
  },
  {
    label: "Repartir propinas",
    description: "Consulta el acumulado de propinas por trabajador y gestiona su entrega.",
    href: "/app/modulos/personal/propinas",
    icon: Coins,
  },
] as const;

const masterCards = [
  {
    label: "Directorio",
    description: "Listado de colaboradores activos, roles asignados y estado en turno.",
    href: "/app/modulos/personal/directorio",
    icon: Users,
  },
  {
    label: "Roles y accesos",
    description: "Administra perfiles, puestos operativos y niveles de acceso por sede.",
    href: "/app/modulos/personal/roles",
    icon: ShieldCheck,
  },
  {
    label: "Turnos",
    description: "Programa bloques de mañana, tarde, noche o descanso por colaborador.",
    href: "/app/modulos/personal/turnos",
    icon: CalendarClock,
  },
] as const;

/** Workspace Personal: KPIs reales + permisos del mesero + tarjetas de acceso. */
export function StaffWorkspace() {
  const { hasSession } = useSession();
  const activeBranchId = useActiveBranchId();

  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [asistencias, setAsistencias] = useState<Asistencia[]>([]);
  const [propinas, setPropinas] = useState<PropinasDiaResumen | null>(null);

  useEffect(() => {
    if (!hasSession) return;
    const controller = new AbortController();
    const sucursalId = activeBranchId ?? undefined;
    const hoy = diaLima();
    const timer = setTimeout(() => {
      Promise.all([
        rrhhApi.listEmpleados({ sucursalId, signal: controller.signal }),
        sucursalId
          ? rrhhApi.listAsistencias({ sucursalId, fecha: hoy, signal: controller.signal })
          : Promise.resolve([] as Asistencia[]),
        rrhhApi.listPropinasPorTrabajador({ sucursalId, fecha: hoy, signal: controller.signal }),
      ])
        .then(([emps, asis, tips]) => {
          setEmpleados(emps);
          setAsistencias(asis);
          setPropinas(tips);
        })
        .catch(() => {
          // El detalle muestra el error si falla la red.
        });
    }, 0);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [hasSession, activeBranchId]);

  const demoOnShift = initialEmployees.filter((e) => e.onShift);
  const demoMarks = initialAttendance.length;
  const demoPresent = initialAttendance.filter((a) => a.present).length;
  const demoRate = demoMarks === 0 ? 0 : Math.round((demoPresent / demoMarks) * 100);

  const presentToday = asistencias.filter(
    (a) => a.estado === "PRESENTE" || a.estado === "TARDANZA",
  ).length;
  const liveOnShift = empleados.filter((e) => e.enTurno).length || presentToday;
  const liveRate =
    empleados.length === 0 ? 0 : Math.round((presentToday / empleados.length) * 100);
  const liveTips = propinas?.total ?? 0;
  const liveWorkersWithTips = propinas?.items.length ?? 0;

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <KpiCard
          label="En turno ahora"
          value={
            hasSession
              ? `${liveOnShift}/${empleados.length}`
              : `${demoOnShift.length}/${initialEmployees.length}`
          }
          hint="colaboradores activos"
        />
        <KpiCard
          label={hasSession ? "Asistencia de hoy" : "Asistencia semanal"}
          value={`${hasSession ? liveRate : demoRate}%`}
          hint={
            hasSession
              ? `${presentToday} de ${empleados.length} presentes hoy`
              : "presentes sobre turnos"
          }
        />
        <KpiCard
          label="Propinas de hoy"
          value={hasSession ? `S/ ${liveTips.toFixed(2)}` : "S/ 38.00"}
          hint={
            hasSession
              ? liveWorkersWithTips > 0
                ? `${liveWorkersWithTips} trabajador(es) con propina`
                : "sin propinas cobradas aún"
              : "acumulado de hoy"
          }
        />
      </div>

      <WaiterPermissionsCard />

      <div className="mb-6">
        <h3 className="text-lg font-semibold text-ink-900 mb-4">Acceso rápido</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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

      <div>
        <h3 className="text-lg font-semibold text-ink-900 mb-4">Gestión del equipo</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {masterCards.map(({ label, description, href, icon: Icon }) => (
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
