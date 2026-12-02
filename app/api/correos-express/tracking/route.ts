// app/api/correos-express/tracking/route.ts
import { NextRequest, NextResponse } from "next/server";
import { soloInternoOAdmin } from "@/app/lib/seguridad";
import { textoEsEntregado, textoEsPendienteRecogida, type EstadoRD } from "@/app/lib/estadoEnvio";

const CEX_TRACKING_URL = "https://www.cexpr.es/wspsc/apiRestSeguimientoEnviosk8s/json/seguimientoEnvio";
const CEX_USER = process.env.CEX_USUARIO!;
const CEX_PASS = process.env.CEX_PASSWORD!;
const CEX_SOLICITANTE = process.env.CEX_CODIGO_CLIENTE!;

// Mapear el estado de Correos Express a estado interno RD (preparando / enviado / entregado).
// "Entregado" solo si la descripción lo dice expresamente (antes "NO ENTREGADO" contaba como entrega),
// o con el código 04 cuando CEX no manda descripción.
// Admitido / grabado / pendiente de recogida → preparando. Resto → enviado.
function mapearEstado(codEstado: string | null, descEstado: string | null): EstadoRD | null {
  const cod = String(codEstado ?? "").trim();
  const desc = String(descEstado ?? "").trim();
  if (!cod && !desc) return null;
  if (textoEsEntregado(desc) || (cod === "04" && !desc)) return "entregado";
  if (textoEsPendienteRecogida(desc) || /admitid|pre-?admision/i.test(desc) || (!desc && ["00", "01"].includes(cod))) return "preparando";
  return "enviado";
}

export async function POST(req: NextRequest) {
  { const sinAcceso = await soloInternoOAdmin(req); if (sinAcceso) return sinAcceso; }
  try {
    const { numEnvio } = await req.json();
    if (!numEnvio) return NextResponse.json({ error: "numEnvio requerido" }, { status: 400 });

    const authHeader = "Basic " + Buffer.from(`${CEX_USER}:${CEX_PASS}`).toString("base64");

    const body = {
      codigoCliente: CEX_SOLICITANTE,
      dato: String(numEnvio),
      idioma: "ES",
    };

    const resp = await fetch(CEX_TRACKING_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: authHeader },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const data = await resp.json();

    if (data.error !== 0) {
      return NextResponse.json({ error: data.mensajeError || "Error tracking CEX", code: data.error }, { status: 400 });
    }

    const estados = data.estadoEnvios || [];
    const ultimoEstado = estados[estados.length - 1] || null;

    const estadoRD = mapearEstado(data.codEstado, data.descEstado);
    if (!estadoRD) {
      return NextResponse.json({ ok: false, numEnvio, error: "Correos Express no devolvió estado" });
    }

    return NextResponse.json({
      ok: true,
      numEnvio: data.numEnvio,
      resultado: data.resultado,
      codEstado: data.codEstado,
      descEstado: data.descEstado,
      estadoRD,
      texto: data.descEstado || `código ${data.codEstado}`,
      fechaEntrega: estadoRD === "entregado" ? data.fechaEstado || null : null,
      fechaEstado: data.fechaEstado,
      horaEstado: data.horaEstado,
      ultimoEstado,
      historial: estados,
    });

  } catch (e: any) {
    console.error("Error tracking CEX:", e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
