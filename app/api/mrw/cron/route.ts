// app/api/mrw/cron/route.ts
// Cron diario (vercel.json) — revisa el seguimiento de los pedidos MRW activos.
// Toda la lógica de cambio de estado está en app/lib/estadoEnvio.ts (no retrocede,
// "entregado" solo con confirmación expresa de MRW, nota en el pedido, emails y pago a 7 días).

import { ejecutarCronAgencia, llamarTracking } from "@/app/lib/estadoEnvio";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return ejecutarCronAgencia(request, {
    agencia: "MRW",
    filtroAgencia: "agencia.ilike.%mrw%,transporte.ilike.%mrw%",
    columnasExtra: "tracking_mrw",
    numero: (p) => String(p.tracking_mrw || p.tracking || "").trim(),
    consultar: async (p, baseUrl, cabeceras) => {
      const d = await llamarTracking(`${baseUrl}/api/mrw/tracking`, {
        method: "POST", headers: cabeceras,
        body: JSON.stringify({ numeroEnvio: String(p.tracking_mrw || p.tracking).trim() }),
      });
      if (!d?.ok) return null;
      return { estadoRD: d.estadoRD ?? null, texto: d.texto || d.descripcion || d.estadoMRW || "", fechaEntrega: d.fechaEntrega || null };
    },
  });
}
