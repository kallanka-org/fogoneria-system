import { ModuleGuard } from "@/components/dashboard/ModuleGate";
import { TipsPage } from "@/features/mod_staff";

export default function PersonalPropinasPage() {
  return (
    <ModuleGuard id="personal">
      <div>
        <div className="mb-6">
          <h2 className="text-section font-medium text-ink-900">Propinas</h2>
          <p className="text-sm text-ink-400 mt-1">
            Acumulado por trabajador desde Caja y reparto de pozos por fecha.
          </p>
        </div>
        <TipsPage />
      </div>
    </ModuleGuard>
  );
}
