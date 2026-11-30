"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { limaTodayKey } from "@/lib/table-mapping";

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const MONTHS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

function parseIsoDay(iso: string): { year: number; month: number } {
  const [y, m] = iso.split("-").map(Number);
  const now = new Date();
  return {
    year: y && !Number.isNaN(y) ? y : now.getFullYear(),
    month: m && !Number.isNaN(m) ? m - 1 : now.getMonth(),
  };
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Calendario mensual interactivo para la agenda de reservas.
 * Permite navegar meses, saltar a Hoy y seleccionar cualquier día para filtrar o agendar.
 */
export function ReservationCalendar({
  value,
  onChange,
  countsByDay,
}: {
  value: string;
  onChange: (isoDate: string) => void;
  countsByDay?: Map<string, number>;
}) {
  const today = limaTodayKey();
  const initial = parseIsoDay(value || today);
  const [cursor, setCursor] = useState(initial);

  const cells = useMemo(() => {
    const first = new Date(cursor.year, cursor.month, 1);
    const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
    // Lunes = 0 .. Domingo = 6
    const startOffset = (first.getDay() + 6) % 7;
    const result: Array<{ iso: string; day: number } | null> = [];
    for (let i = 0; i < startOffset; i += 1) result.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      result.push({ iso: toIsoDate(cursor.year, cursor.month, d), day: d });
    }
    return result;
  }, [cursor]);

  const shiftMonth = (delta: number) => {
    setCursor((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const goToday = () => {
    const t = parseIsoDay(today);
    setCursor(t);
    onChange(today);
  };

  return (
    <Card className="mb-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Mes anterior"
            className="w-8 h-8 inline-flex items-center justify-center rounded-full border border-ink-900/15 text-ink-600 hover:text-ink-900 hover:border-ink-900/30 cursor-pointer"
          >
            <ChevronLeft size={16} />
          </button>
          <h3 className="text-sm font-medium text-ink-900 min-w-36 text-center">
            {MONTHS[cursor.month]} {cursor.year}
          </h3>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Mes siguiente"
            className="w-8 h-8 inline-flex items-center justify-center rounded-full border border-ink-900/15 text-ink-600 hover:text-ink-900 hover:border-ink-900/30 cursor-pointer"
          >
            <ChevronRight size={16} />
          </button>
        </div>
        <Button variant="secondary" onClick={goToday} className="h-8 px-3 text-xs">
          Hoy
        </Button>
      </div>

      <div className="grid grid-cols-7 gap-1 mb-1">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="text-center text-xs font-medium text-ink-400 py-1"
          >
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell, idx) => {
          if (!cell) return <div key={`empty-${idx}`} className="h-10" />;
          const selected = cell.iso === value;
          const isToday = cell.iso === today;
          const count = countsByDay?.get(cell.iso) ?? 0;

          return (
            <button
              key={cell.iso}
              type="button"
              onClick={() => onChange(cell.iso)}
              aria-pressed={selected}
              className={`h-10 rounded-xl flex flex-col items-center justify-center text-sm transition-colors cursor-pointer relative ${
                selected
                  ? "bg-primary text-white font-medium"
                  : isToday
                    ? "bg-primary/10 text-primary font-medium hover:bg-primary/15"
                    : "text-ink-900 hover:bg-primary/[0.06]"
              }`}
            >
              <span className="leading-none tnum">{cell.day}</span>
              {count > 0 && (
                <span
                  className={`mt-1 w-1.5 h-1.5 rounded-full ${
                    selected ? "bg-white" : "bg-primary"
                  }`}
                  title={`${count} reserva(s)`}
                />
              )}
            </button>
          );
        })}
      </div>
    </Card>
  );
}
