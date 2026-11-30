import type { Receipt, ReceiptType } from "@/lib/erp";

function receiptTypeLabel(type: ReceiptType): string {
  if (type === "01") return "Factura";
  if (type === "07") return "Nota de crédito";
  return "Boleta";
}

function docLabel(r: Receipt): string {
  if (r.docType === "1") return `DNI ${r.docNumber}`;
  if (r.docType === "6") return `RUC ${r.docNumber}`;
  return r.docNumber ? r.docNumber : "Consumidor final";
}

function isActive(status: Receipt["status"]): boolean {
  return status === "Pagada" || status === "Emitida";
}

function dateParts(at: string, fallback: string): { fecha: string; hora: string } {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) {
    return { fecha: fallback, hora: "" };
  }
  const fecha = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
  const hora = new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
  return { fecha, hora };
}

type ExportRow = {
  serie: string;
  tipo: string;
  fecha: string;
  hora: string;
  cliente: string;
  documento: string;
  orden: string;
  opGravada: number;
  igv: number;
  total: number;
  moneda: string;
  estado: string;
  motivoAnulacion: string;
};

function toExportRows(rows: Receipt[]): ExportRow[] {
  return rows.map((r) => {
    const { fecha, hora } = dateParts(r.at, r.date);
    return {
      serie: r.id,
      tipo: receiptTypeLabel(r.type),
      fecha,
      hora,
      cliente: r.customer,
      documento: docLabel(r),
      orden: r.source || "",
      opGravada: Number(r.subtotal.toFixed(2)),
      igv: Number(r.igv.toFixed(2)),
      total: Number(r.total.toFixed(2)),
      moneda: "PEN",
      estado: r.status,
      motivoAnulacion: r.motivoAnulacion ?? "",
    };
  });
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function csvCell(value: string | number): string {
  const text = String(value);
  // Neutraliza fórmulas de hoja de cálculo (CSV injection) sin cambiar el dato visible.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Exporta una tabla plana y limpia en CSV (UTF-8 con BOM), ideal para
 * Power BI, Looker Studio, Python/Pandas o importadores contables.
 */
export function exportReceiptsCsv(rows: Receipt[]): void {
  const data = toExportRows(rows);
  const header = [
    "Serie",
    "Tipo",
    "Fecha",
    "Hora",
    "Cliente",
    "Documento",
    "Orden",
    "Op_Gravada",
    "IGV",
    "Total",
    "Moneda",
    "Estado",
    "Motivo_Anulacion",
  ];
  const lines = [
    header.map(csvCell).join(","),
    ...data.map((r) =>
      [
        r.serie,
        r.tipo,
        r.fecha,
        r.hora,
        r.cliente,
        r.documento,
        r.orden,
        r.opGravada.toFixed(2),
        r.igv.toFixed(2),
        r.total.toFixed(2),
        r.moneda,
        r.estado,
        r.motivoAnulacion,
      ]
        .map(csvCell)
        .join(","),
    ),
  ];
  const blob = new Blob(["\uFEFF" + lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  triggerDownload(blob, `comprobantes-${new Date().toISOString().slice(0, 10)}.csv`);
}

/**
 * Exporta un libro Excel (.xlsx) formateado con dos hojas:
 * - `Comprobantes`: tabla con filtros, cabeceras estilizadas, formato S/ y fila de totales.
 * - `Resumen`: tabla ejecutiva agrupada por tipo y estado.
 */
export async function exportReceiptsExcel(rows: Receipt[]): Promise<void> {
  const ExcelJSModule = await import("exceljs");
  const ExcelJS = ExcelJSModule.default ?? ExcelJSModule;
  const wb = new ExcelJS.Workbook();
  wb.creator = "La Fogonería ERP";
  wb.created = new Date();

  const data = toExportRows(rows);
  const currencyFmt = '"S/ "#,##0.00';

  // --- Hoja 1: Comprobantes ---
  const ws = wb.addWorksheet("Comprobantes", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  ws.columns = [
    { header: "Serie", key: "serie", width: 15 },
    { header: "Tipo", key: "tipo", width: 16 },
    { header: "Fecha", key: "fecha", width: 13 },
    { header: "Hora", key: "hora", width: 9 },
    { header: "Cliente", key: "cliente", width: 24 },
    { header: "Documento", key: "documento", width: 19 },
    { header: "Orden", key: "orden", width: 14 },
    { header: "Op. Gravada", key: "opGravada", width: 15 },
    { header: "IGV (18%)", key: "igv", width: 14 },
    { header: "Total", key: "total", width: 15 },
    { header: "Moneda", key: "moneda", width: 10 },
    { header: "Estado", key: "estado", width: 13 },
    { header: "Motivo anulación", key: "motivoAnulacion", width: 26 },
  ];

  const headerRow = ws.getRow(1);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFB83B1D" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = {
      bottom: { style: "thin", color: { argb: "FF8C2A12" } },
    };
  });

  data.forEach((row, idx) => {
    const excelRow = ws.addRow(row);
    excelRow.height = 20;
    const isEven = idx % 2 === 1;
    const isAnulada = row.estado === "Anulada";

    excelRow.eachCell((cell, colNumber) => {
      if (isEven) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFFAF7F2" },
        };
      }
      cell.border = {
        bottom: { style: "hair", color: { argb: "FFE5DFD5" } },
      };
      cell.alignment = {
        vertical: "middle",
        horizontal: colNumber >= 8 && colNumber <= 10 ? "right" : "left",
      };
      if (isAnulada) {
        cell.font = { color: { argb: "FFB91C1C" } };
      }
    });

    excelRow.getCell("opGravada").numFmt = currencyFmt;
    excelRow.getCell("igv").numFmt = currencyFmt;
    excelRow.getCell("total").numFmt = currencyFmt;
  });

  // Fila de totales (solo vigentes)
  const activeRows = rows.filter((r) => isActive(r.status));
  const totalSubtotal = Number(activeRows.reduce((s, r) => s + r.subtotal, 0).toFixed(2));
  const totalIgv = Number(activeRows.reduce((s, r) => s + r.igv, 0).toFixed(2));
  const totalGeneral = Number(activeRows.reduce((s, r) => s + r.total, 0).toFixed(2));

  const totalsRow = ws.addRow({
    serie: "TOTAL VIGENTES",
    tipo: `${activeRows.length} comprobante(s)`,
    fecha: "",
    hora: "",
    cliente: "",
    documento: "",
    orden: "",
    opGravada: totalSubtotal,
    igv: totalIgv,
    total: totalGeneral,
    moneda: "PEN",
    estado: "",
    motivoAnulacion: "",
  });
  totalsRow.height = 24;
  totalsRow.eachCell((cell, colNumber) => {
    cell.font = { bold: true, size: 11 };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF3EDE4" },
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FFB83B1D" } },
      bottom: { style: "double", color: { argb: "FFB83B1D" } },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: colNumber >= 8 && colNumber <= 10 ? "right" : "left",
    };
  });
  totalsRow.getCell("opGravada").numFmt = currencyFmt;
  totalsRow.getCell("igv").numFmt = currencyFmt;
  totalsRow.getCell("total").numFmt = currencyFmt;

  ws.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, data.length + 1), column: 13 },
  };

  // --- Hoja 2: Resumen ---
  const summaryWs = wb.addWorksheet("Resumen");
  summaryWs.columns = [
    { header: "Categoría", key: "cat", width: 24 },
    { header: "Cantidad", key: "count", width: 14 },
    { header: "Op. Gravada", key: "sub", width: 16 },
    { header: "IGV (18%)", key: "igv", width: 15 },
    { header: "Total", key: "total", width: 16 },
  ];
  const sHeader = summaryWs.getRow(1);
  sHeader.height = 24;
  sHeader.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFB83B1D" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });

  const groups: { label: string; items: Receipt[] }[] = [
    { label: "Boletas vigentes", items: activeRows.filter((r) => r.type === "03") },
    { label: "Facturas vigentes", items: activeRows.filter((r) => r.type === "01") },
    { label: "Notas de crédito", items: activeRows.filter((r) => r.type === "07") },
    { label: "Comprobantes anulados", items: rows.filter((r) => r.status === "Anulada") },
  ];

  for (const g of groups) {
    const r = summaryWs.addRow({
      cat: g.label,
      count: g.items.length,
      sub: Number(g.items.reduce((s, x) => s + x.subtotal, 0).toFixed(2)),
      igv: Number(g.items.reduce((s, x) => s + x.igv, 0).toFixed(2)),
      total: Number(g.items.reduce((s, x) => s + x.total, 0).toFixed(2)),
    });
    r.height = 20;
    r.getCell("sub").numFmt = currencyFmt;
    r.getCell("igv").numFmt = currencyFmt;
    r.getCell("total").numFmt = currencyFmt;
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  triggerDownload(blob, `comprobantes-${new Date().toISOString().slice(0, 10)}.xlsx`);
}
