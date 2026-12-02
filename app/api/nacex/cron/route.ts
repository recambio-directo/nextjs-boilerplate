// app/api/nacex/cron/route.ts
// Cron diario (vercel.json) — revisa el seguimiento de los pedidos NACEX activos.
// Toda la lógica de cambio de estado está en app/lib/estadoEnvio.ts.

import { ejecutarCronAgencia, llamarTracking } from "@/app/lib/estadoEnvio";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return ejecutarCronAgencia(request, {
    agencia: "NACEX",
    filtroAgencia: "agencia.ilike.%nacex%,transporte.ilike.%nacex%,tracking_nacex.not.is.null",
    columnasExtra: "tracking_nacex, codigo_postal_destino",
    // NACEX necesita siempre el CP de destino
    numero: (p) => (p.codigo_postal_destino ? String(p.tracking_nacex || "").trim() : ""),
    consultar: async (p, baseUrl, cabeceras) => {
      const d = await llamarTracking(`${baseUrl}/api/nacex/tracking`, {
        method: "POST", headers: cabeceras,
        body: JSON.stringify({ localizador: p.tracking_nacex, codigoPostalDestino: p.codigo_postal_destino }),
      });
      if (!d?.ok) return null;
      return { estadoRD: d.estadoRD ?? null, texto: d.texto || d.estadoNacex || "", fechaEntrega: d.fechaEntrega || null };
    },
  });
}
