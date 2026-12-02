// app/api/seur/cron/route.ts
// Cron diario (vercel.json) — revisa el seguimiento de los pedidos SEUR activos.
// Toda la lógica de cambio de estado está en app/lib/estadoEnvio.ts.

import { ejecutarCronAgencia, llamarTracking } from "@/app/lib/estadoEnvio";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return ejecutarCronAgencia(request, {
    agencia: "SEUR",
    filtroAgencia: "agencia.ilike.%seur%,transporte.ilike.%seur%,tracking_seur.not.is.null",
    columnasExtra: "tracking_seur, collection_ref_seur",
    numero: (p) => String(p.collection_ref_seur || p.tracking_seur || "").trim(),
    consultar: async (p, baseUrl, cabeceras) => {
      const d = await llamarTracking(`${baseUrl}/api/seur/tracking`, {
        method: "POST", headers: cabeceras,
        // La recogida se crea con ref = código del pedido: es lo más fiable para el seguimiento
        body: JSON.stringify({ collectionRef: p.collection_ref_seur, referencia: p.codigo }),
      });
      if (!d?.ok) return null;
      return { estadoRD: d.estadoRD ?? null, texto: d.texto || d.estadoSeur || "", fechaEntrega: d.fechaEntrega || null };
    },
  });
}
