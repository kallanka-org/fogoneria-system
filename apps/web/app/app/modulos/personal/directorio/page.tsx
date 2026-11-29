import { ModuleGuard } from "@/components/dashboard/ModuleGate";
import { DirectoryPage } from "@/features/mod_staff";

export default function PersonalDirectorioPage() {
  return (
    <ModuleGuard id="personal">
      <div>
        <div className="mb-6">
          <h2 className="text-section font-medium text-ink-900">Directorio</h2>
          <p className="text-sm text-ink-400 mt-1">Equipo, roles operativos y estado de turno.</p>
        </div>
        <DirectoryPage />
      </div>
    </ModuleGuard>
  );
}
