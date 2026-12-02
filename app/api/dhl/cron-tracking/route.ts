// app/api/dhl/cron-tracking/route.ts
// Cron diario (vercel.json) — revisa el seguimiento de los pedidos DHL activos.
// Toda la lógica de cambio de estado está en app/lib/estadoEnvio.ts.

import { ejecutarCronAgencia, llamarTracking } from "@/app/lib/estadoEnvio";
import { cabeceraInterna } from "@/app/lib/seguridad";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return ejecutarCronAgencia(request, {
    agencia: "DHL",
    filtroAgencia: "agencia.ilike.%dhl%,transporte.ilike.%dhl%",
    columnasExtra: "tracking_dhl",
    numero: (p) => String(p.tracking_dhl || p.tracking || "").trim(),
    consultar: async (p, baseUrl) => {
      // La ruta de tracking DHL es GET con el número en la URL
      const n = String(p.tracking_dhl || p.tracking).trim();
      const d = await llamarTracking(`${baseUrl}/api/dhl/tracking?tracking=${encodeURIComponent(n)}`, {
        method: "GET", headers: cabeceraInterna(),
      });
      if (!d?.ok) return null;
      return { estadoRD: d.estadoRD ?? null, texto: d.texto || "", fechaEntrega: d.fechaEntrega || null };
    },
  });
}
