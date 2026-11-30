"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Copy, Download, QrCode } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useNotifications } from "@/components/dashboard/providers/notifications";

/**
 * Modal con código QR imprimible para que el dueño/gerente de sucursal
 * lo descargue como imagen PNG y lo coloque en las mesas del local.
 */
export function ClubQrModal({
  empresaId,
  restaurantName,
  onClose,
}: {
  empresaId: string;
  restaurantName: string;
  onClose: () => void;
}) {
  const { notify } = useNotifications();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [url] = useState(() =>
    typeof window !== "undefined"
      ? `${window.location.origin}/club/${empresaId}`
      : `/club/${empresaId}`,
  );

  useEffect(() => {
    if (canvasRef.current) {
      void QRCode.toCanvas(canvasRef.current, url, {
        width: 240,
        margin: 2,
        color: { dark: "#292929", light: "#ffffff" },
      });
    }
  }, [url]);

  const downloadPng = async () => {
    const out = document.createElement("canvas");
    out.width = 800;
    out.height = 1040;
    const ctx = out.getContext("2d");
    if (!ctx) return;

    // Fondo limpio listo para imprimir
    ctx.fillStyle = "#fffdf9";
    ctx.fillRect(0, 0, out.width, out.height);

    // Marco sutil de marca
    ctx.strokeStyle = "#c13614";
    ctx.lineWidth = 8;
    ctx.strokeRect(28, 28, out.width - 56, out.height - 56);

    // Encabezado
    ctx.fillStyle = "#c13614";
    ctx.font = "600 24px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("CLUB DE FIDELIZACIÓN", out.width / 2, 108);

    ctx.fillStyle = "#292929";
    ctx.font = "700 40px Inter, system-ui, sans-serif";
    ctx.fillText(restaurantName.slice(0, 28), out.width / 2, 162);

    // QR de alta resolución
    const qrCanvas = document.createElement("canvas");
    await QRCode.toCanvas(qrCanvas, url, {
      width: 540,
      margin: 2,
      color: { dark: "#292929", light: "#ffffff" },
    });
    ctx.drawImage(qrCanvas, (out.width - 540) / 2, 210, 540, 540);

    // Instrucciones inferiores
    ctx.fillStyle = "#292929";
    ctx.font = "600 28px Inter, system-ui, sans-serif";
    ctx.fillText("Escanea para afiliarte", out.width / 2, 825);

    ctx.fillStyle = "#5d5d5d";
    ctx.font = "400 22px Inter, system-ui, sans-serif";
    ctx.fillText("Registra tu nombre y celular en 10 segundos", out.width / 2, 870);
    ctx.fillText("y acumula puntos en cada visita.", out.width / 2, 904);

    ctx.fillStyle = "#9e9e9e";
    ctx.font = "400 16px Inter, system-ui, sans-serif";
    ctx.fillText("Impulsado por Fogonería", out.width / 2, 972);

    const link = document.createElement("a");
    const slug = restaurantName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    link.download = `qr-afiliacion-${slug || "restaurante"}.png`;
    link.href = out.toDataURL("image/png");
    link.click();
    notify("QR descargado", "Imagen PNG lista para imprimir y colocar en tus mesas.");
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      notify("Enlace copiado", "Puedes compartirlo por WhatsApp o redes sociales.");
    } catch {
      notify("No se pudo copiar", url);
    }
  };

  return (
    <Modal
      onClose={onClose}
      title="QR de afiliación para mesas"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cerrar
          </Button>
          <Button variant="secondary" onClick={() => void copyLink()}>
            <Copy size={15} className="mr-1.5" />
            Copiar enlace
          </Button>
          <Button onClick={() => void downloadPng()}>
            <Download size={15} className="mr-1.5" />
            Descargar imagen (PNG)
          </Button>
        </>
      }
    >
      <div className="flex flex-col items-center text-center gap-4">
        <p className="text-sm text-ink-600">
          Descarga esta tarjeta e imprímela para colocarla en las mesas o caja. Tus comensales
          escanean el QR y se registran solos en tu base de clientes.
        </p>

        <div className="rounded-2xl border border-ink-900/10 bg-white p-4 flex flex-col items-center">
          <span className="text-xs font-medium uppercase text-primary mb-1 flex items-center gap-1">
            <QrCode size={14} /> Club {restaurantName}
          </span>
          <canvas ref={canvasRef} aria-label="Código QR de afiliación" />
          <span className="text-xs text-ink-600 mt-2">
            Escanea para acumular puntos
          </span>
        </div>

        <p className="text-xs text-ink-400 break-all">{url}</p>
      </div>
    </Modal>
  );
}
