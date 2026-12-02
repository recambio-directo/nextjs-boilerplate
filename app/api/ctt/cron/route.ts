// app/api/ctt/cron/route.ts
// Cron diario (vercel.json) — revisa el seguimiento de los pedidos CTT Express activos.
// También se puede lanzar a mano desde el panel Sistema del admin.
// Toda la lógica de cambio de estado está en app/lib/estadoEnvio.ts.

import { ejecutarCronAgencia, llamarTracking } from "@/app/lib/estadoEnvio";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return ejecutarCronAgencia(request, {
    agencia: "CTT Express",
    filtroAgencia: "agencia.ilike.%ctt%,transporte.ilike.%ctt%",
    columnasExtra: "tracking_ctt",
    numero: (p) => String(p.tracking_ctt || p.tracking || "").trim(),
    consultar: async (p, baseUrl, cabeceras) => {
      const d = await llamarTracking(`${baseUrl}/api/ctt/tracking`, {
        method: "POST", headers: cabeceras,
        body: JSON.stringify({ shippingCode: String(p.tracking_ctt || p.tracking).trim() }),
      });
      if (!d?.ok || !d.estadoRD) return null;
      const ultimo = d.ultimoEstadoCTT || {};
      return {
        estadoRD: d.estadoRD,
        texto: [ultimo.code, ultimo.description].filter(Boolean).join(" "),
        fechaEntrega: d.estadoRD === "entregado" ? (d.fechaEntrega || ultimo.fecha || null) : null,
      };
    },
  });
}
