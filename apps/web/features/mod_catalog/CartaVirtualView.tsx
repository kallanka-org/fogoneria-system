"use client";

import { useMemo } from "react";
import type { MenuItem } from "@/lib/dashboard";
import { MenuPreview } from "@/components/dashboard/MenuPreview";
import { useCatalogoState } from "@/components/dashboard/providers/catalog";

/**
 * Carta Virtual (solo lectura): deriva los platos del maestro
 * + la lista de precios activa. Vive dentro de Platos, no es ruta propia.
 */
export function CartaVirtualView() {
  const {
    products,
    priceLists,
    priceOf,
    categoryNameOf,
  } = useCatalogoState();

  const activeListName = priceLists.find((l) => l.active)?.name ?? "—";

  const menuItems: MenuItem[] = useMemo(
    () =>
      products
        .filter((p) => p.status === "Activo")
        .map((p) => ({
          id: p.id,
          name: p.name,
          description: p.description,
          price: priceOf(p.id).toFixed(2),
          category: categoryNameOf(p.categoryId),
          image: p.image,
          status: p.status,
        })),
    [products, priceOf, categoryNameOf],
  );

  return (
    <div>
      <p className="text-nav text-ink-400 mb-4">
        Precios de la lista activa: <strong className="text-ink-900">{activeListName}</strong> ·{" "}
        {menuItems.length} platos activos
      </p>
      <MenuPreview menuItems={menuItems} />
    </div>
  );
}
