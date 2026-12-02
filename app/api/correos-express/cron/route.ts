// app/api/correos-express/cron/route.ts
// Cron diario (vercel.json) — revisa el seguimiento de los pedidos Correos Express activos.
// Toda la lógica de cambio de estado está en app/lib/estadoEnvio.ts.

import { ejecutarCronAgencia, llamarTracking } from "@/app/lib/estadoEnvio";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return ejecutarCronAgencia(request, {
    agencia: "Correos Express",
    filtroAgencia: "agencia.ilike.%correos%,transporte.ilike.%correos%,agencia.ilike.%cex%,transporte.ilike.%cex%",
    numero: (p) => String(p.tracking || "").trim(),
    consultar: async (p, baseUrl, cabeceras) => {
      const d = await llamarTracking(`${baseUrl}/api/correos-express/tracking`, {
        method: "POST", headers: cabeceras,
        body: JSON.stringify({ numEnvio: String(p.tracking).trim() }),
      });
      if (!d?.ok) return null;
      return { estadoRD: d.estadoRD ?? null, texto: d.texto || d.descEstado || "", fechaEntrega: d.fechaEntrega || null };
    },
  });
}
