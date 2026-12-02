// app/api/gls/cron/route.ts
// Cron diario (vercel.json) — revisa el seguimiento de los pedidos GLS activos.
// Toda la lógica de cambio de estado está en app/lib/estadoEnvio.ts.

import { ejecutarCronAgencia, llamarTracking } from "@/app/lib/estadoEnvio";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return ejecutarCronAgencia(request, {
    agencia: "GLS",
    filtroAgencia: "agencia.ilike.%gls%,transporte.ilike.%gls%",
    columnasExtra: "tracking_gls",
    numero: (p) => String(p.tracking_gls || p.tracking || "").trim(),
    consultar: async (p, baseUrl, cabeceras) => {
      const d = await llamarTracking(`${baseUrl}/api/gls/tracking`, {
        method: "POST", headers: cabeceras,
        body: JSON.stringify({ codbarras: String(p.tracking_gls || p.tracking).trim() }),
      });
      if (!d?.ok) return null;
      return { estadoRD: d.estadoRD ?? null, texto: d.texto || "", fechaEntrega: d.fechaEntrega || null };
    },
  });
}
