// app/api/gls/tracking/route.ts
import { NextRequest, NextResponse } from "next/server";
import { soloInternoOAdmin } from "@/app/lib/seguridad";
import { textoEsEntregado, textoEsPendienteRecogida, type EstadoRD } from "@/app/lib/estadoEnvio";

const GLS_URL  = "https://ws-customer.gls-spain.es/b2b.asmx";
const GLS_GUID = process.env.GLS_GUID || "";

// Mapear el estado GLS a estado interno RD (preparando / enviado / entregado).
// GLS Spain (GetExpCli): codestado 7 = ENTREGADO; -10/-1/0/1 = grabado / pendiente de recogida;
// el resto (tránsito, delegación destino, reparto, incidencia…) = en manos de GLS.
// "Entregado" exige el código 7 y que el texto de GLS no diga lo contrario.
function mapearEstado(codEstado: string | null, texto: string): EstadoRD | null {
  if (codEstado === null || codEstado === "") return null; // sin información → no tocar
  const cod = codEstado.trim();
  if (cod === "7") return !texto || textoEsEntregado(texto) ? "entregado" : "enviado";
  if (["-10", "-1", "0", "1"].includes(cod) || textoEsPendienteRecogida(texto)) return "preparando";
  return "enviado";
}

export async function POST(req: NextRequest) {
  { const sinAcceso = await soloInternoOAdmin(req); if (sinAcceso) return sinAcceso; }
  try {
    const { codbarras } = await req.json();
    if (!codbarras) return NextResponse.json({ error: "codbarras requerido" }, { status: 400 });

    const xml = `<?xml version="1.0" encoding="utf-8"?>
<soap12:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
                 xmlns:xsd="http://www.w3.org/2001/XMLSchema"
                 xmlns:soap12="http://www.w3.org/2003/05/soap-envelope">
  <soap12:Body>
    <GetExpCli xmlns="http://www.asmred.com/">
      <codigo>${codbarras}</codigo>
      <uid>${GLS_GUID}</uid>
    </GetExpCli>
  </soap12:Body>
</soap12:Envelope>`;

    const res = await fetch(`${GLS_URL}?op=GetExpCli`, {
      method: "POST",
      headers: { "Content-Type": "text/xml; charset=UTF-8" },
      body: xml,
      cache: "no-store",
    });

    const rawText = await res.text();

    // Puede venir el historial completo: nos quedamos con el último <codestado>/<estado>
    const codigos = [...rawText.matchAll(/<codestado>([\s\S]*?)<\/codestado>/gi)].map((m) => m[1].trim());
    const textos = [...rawText.matchAll(/<estado>([\s\S]*?)<\/estado>/gi)].map((m) => m[1].trim());
    // Si en el historial aparece el código 7 (ENTREGADO) se usa ese; si no, el último
    const iEntregado = codigos.indexOf("7");
    const i = iEntregado >= 0 ? iEntregado : codigos.length - 1;
    const codEstado = i >= 0 ? codigos[i] : null;
    const texto = (textos.length === codigos.length ? textos[i] : textos[textos.length - 1]) || "";

    const estadoRD = mapearEstado(codEstado, texto);
    if (!estadoRD) {
      return NextResponse.json({ ok: false, codbarras, error: "GLS no devolvió estado", raw: rawText.substring(0, 600) });
    }

    const trackingUrl = `https://mygls.gls-spain.es/es/seguimiento?referencia=${codbarras}`;

    return NextResponse.json({
      ok: true,
      codbarras,
      codEstado,
      estadoRD,
      texto: texto || `código ${codEstado}`,
      fechaEntrega: null,
      trackingUrl,
      raw: rawText.substring(0, 600),
    });

  } catch (e: any) {
    console.error("Error tracking GLS:", e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
