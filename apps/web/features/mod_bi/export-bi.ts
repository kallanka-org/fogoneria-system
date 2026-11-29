"use client";

import {
  etiquetaMetodoPago,
  type BiInsights,
  type CobroMetodo,
  type Pnl,
  type PnlDia,
  type PlatoTop,
} from "@fogoneria/contracts/mod_bi";

export type BiExportPayload = {
  desde: string;
  hasta: string;
  sucursalLabel: string;
  pnl: Pnl | null;
  serie: PnlDia[];
  platos: PlatoTop[];
  metodos: CobroMetodo[];
  insights: BiInsights | null;
};

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function csvCell(val: string | number): string {
  const str = String(val);
  return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

export function exportBiCsv(data: BiExportPayload) {
  const lines: string[] = [
    ["Fecha", "Ventas (S/)", "Gastos (S/)", "Margen (S/)"].join(","),
    ...data.serie.map((d) =>
      [d.fecha, d.ventas.toFixed(2), d.gastos.toFixed(2), d.margen.toFixed(2)]
        .map(csvCell)
        .join(","),
    ),
  ];
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  triggerDownload(blob, `analiticas_${data.desde}_a_${data.hasta}.csv`);
}

export async function exportBiExcel(data: BiExportPayload) {
  const ExcelJS = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  wb.creator = "La Fogonería ERP";
  wb.created = new Date();

  const headerStyle = {
    font: { bold: true, color: { argb: "FFFFFFFF" } },
    fill: { type: "pattern" as const, pattern: "solid" as const, fgColor: { argb: "FF8C2D19" } },
  };
  const moneyFmt = '"S/ "#,##0.00';

  // 1. Resumen P&L
  const wsRes = wb.addWorksheet("Resumen");
  wsRes.columns = [
    { header: "Indicador", key: "k", width: 28 },
    { header: "Valor", key: "v", width: 22 },
  ];
  wsRes.getRow(1).eachCell((c) => Object.assign(c, headerStyle));
  const ventas = data.pnl?.ventas ?? 0;
  const gastos = data.pnl?.gastos ?? 0;
  const margen = data.pnl?.margen ?? 0;
  const rowsRes: Array<{ k: string; v: string | number; isMoney?: boolean }> = [
    { k: "Rango de fechas", v: `${data.desde} a ${data.hasta}` },
    { k: "Sucursal", v: data.sucursalLabel },
    { k: "Ventas totales", v: ventas, isMoney: true },
    { k: "Ventas comprobadas", v: data.pnl?.comprobado ?? 0, isMoney: true },
    { k: "Gastos operativos", v: gastos, isMoney: true },
    { k: "Margen neto", v: margen, isMoney: true },
    { k: "Órdenes pagadas", v: data.insights?.ordenes ?? 0 },
    { k: "Ticket promedio", v: data.insights?.ticketPromedio ?? 0, isMoney: true },
    { k: "Mermas de inventario", v: data.insights?.mermasCosto ?? 0, isMoney: true },
    { k: "Propinas (traspaso personal)", v: data.pnl?.propinas ?? 0, isMoney: true },
  ];
  for (const r of rowsRes) {
    const row = wsRes.addRow({ k: r.k, v: r.v });
    if (r.isMoney) row.getCell("v").numFmt = moneyFmt;
  }

  // 2. Serie diaria
  const wsDia = wb.addWorksheet("Diario");
  wsDia.columns = [
    { header: "Fecha", key: "fecha", width: 14 },
    { header: "Ventas", key: "ventas", width: 16 },
    { header: "Gastos", key: "gastos", width: 16 },
    { header: "Margen", key: "margen", width: 16 },
  ];
  wsDia.getRow(1).eachCell((c) => Object.assign(c, headerStyle));
  for (const d of data.serie) {
    const row = wsDia.addRow(d);
    row.getCell("ventas").numFmt = moneyFmt;
    row.getCell("gastos").numFmt = moneyFmt;
    row.getCell("margen").numFmt = moneyFmt;
  }

  // 3. Platos Top
  const wsPlatos = wb.addWorksheet("Platos Top");
  wsPlatos.columns = [
    { header: "Plato", key: "nombre", width: 30 },
    { header: "Unidades", key: "unidades", width: 12 },
    { header: "Ingresos", key: "ingresos", width: 16 },
    { header: "Costo estimado", key: "costo", width: 16 },
    { header: "Margen estimado", key: "margen", width: 16 },
  ];
  wsPlatos.getRow(1).eachCell((c) => Object.assign(c, headerStyle));
  for (const p of data.platos) {
    const row = wsPlatos.addRow({
      nombre: p.nombre,
      unidades: p.unidades,
      ingresos: p.ingresos,
      costo: p.costo ?? 0,
      margen: p.margen ?? p.ingresos,
    });
    row.getCell("ingresos").numFmt = moneyFmt;
    row.getCell("costo").numFmt = moneyFmt;
    row.getCell("margen").numFmt = moneyFmt;
  }

  // 4. Métodos de pago
  const wsMet = wb.addWorksheet("Métodos de pago");
  wsMet.columns = [
    { header: "Método", key: "metodo", width: 20 },
    { header: "Cobros", key: "cobros", width: 12 },
    { header: "Monto", key: "monto", width: 16 },
  ];
  wsMet.getRow(1).eachCell((c) => Object.assign(c, headerStyle));
  for (const m of data.metodos) {
    const row = wsMet.addRow({
      metodo: etiquetaMetodoPago(m.metodo),
      cobros: m.cobros,
      monto: m.monto,
    });
    row.getCell("monto").numFmt = moneyFmt;
  }

  // 5. Rendimiento por mesero
  if (data.insights && data.insights.porMesero.length > 0) {
    const wsMes = wb.addWorksheet("Meseros");
    wsMes.columns = [
      { header: "Mesero", key: "nombre", width: 26 },
      { header: "Órdenes", key: "ordenes", width: 12 },
      { header: "Ventas", key: "ventas", width: 16 },
      { header: "Ticket promedio", key: "ticketPromedio", width: 16 },
      { header: "Propinas", key: "propinas", width: 16 },
    ];
    wsMes.getRow(1).eachCell((c) => Object.assign(c, headerStyle));
    for (const m of data.insights.porMesero) {
      const row = wsMes.addRow(m);
      row.getCell("ventas").numFmt = moneyFmt;
      row.getCell("ticketPromedio").numFmt = moneyFmt;
      row.getCell("propinas").numFmt = moneyFmt;
    }
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  triggerDownload(blob, `analiticas_${data.desde}_a_${data.hasta}.xlsx`);
}
