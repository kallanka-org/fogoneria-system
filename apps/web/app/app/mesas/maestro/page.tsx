import { SalonTablesPage } from "@/features/mod_tables";

/**
 * El acceso a esta ruta lo controla `proxy.ts` con `canViewPath` (solo
 * `sucursal`). No se lee aquí la cookie plana `fogoneria.role`: ya no existe y
 * duplicar el chequeo creaba una falsa sensación de seguridad.
 */
export default function MesasMaestroPage() {
  return (
    <div>
      <div className="mb-6">
        <h2 className="text-section font-medium text-ink-900">Maestro de mesas</h2>
        <p className="text-sm text-ink-400 mt-1">Estructura del salón: el mapa la refleja al instante.</p>
      </div>
      <SalonTablesPage />
    </div>
  );
}
