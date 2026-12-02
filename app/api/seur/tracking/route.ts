import { soloInternoOAdmin } from "@/app/lib/seguridad";
import { textoEsEntregado, textoEsPendienteRecogida, type EstadoRD } from "@/app/lib/estadoEnvio";
// app/api/seur/tracking/route.ts
// Consulta el estado de una recogida/envío SEUR (método seguimiento_todas_situaciones).
//
// Reglas (corregidas el 02/12/2026):
//   · Sin situaciones todavía → "preparando" (antes salía "enviado" sin que SEUR hubiera recogido nada).
//   · "Entregado" solo si alguna situación lo dice expresamente ("ENTREGADO", "ENTREGA EFECTUADA").
//     Ya no se usa el código "101" a ciegas ni textos como "No entregado" cuentan como entrega.
//   · Pendiente de recogida / grabado → "preparando". Resto → "enviado".

let cachedToken: string | null = null;
let tokenExpiresAt: number = 0;

async function getSeurToken(): Promise<string> {
  const ahora = Date.now();
  if (cachedToken && ahora < tokenExpiresAt - 300_000) return cachedToken;

  const params = new URLSearchParams({
    grant_type: "password",
    client_id: process.env.SEUR_CLIENT_ID || "",
    client_secret: process.env.SEUR_CLIENT_SECRET || "",
    username: process.env.SEUR_USERNAME || "",
    password: process.env.SEUR_PASSWORD || "",
  });

  const res = await fetch("https://servicios.api.seur.io/pic_token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });

  if (!res.ok) throw new Error(`SEUR token error ${res.status}`);
  const data = await res.json();
  cachedToken = data.access_token;
  tokenExpiresAt = ahora + (data.expires_in || 7200) * 1000;
  return cachedToken!;
}

const descSituacion = (s: any) => String(s?.description || s?.situationDescription || s?.situation || "").trim();
const fechaSituacion = (s: any) => String(s?.date || s?.situationDate || "").trim();
const horaSituacion = (s: any) => String(s?.time || s?.situationTime || "").trim();

function ordenSituacion(s: any): number {
  const f = fechaSituacion(s);
  const h = horaSituacion(s) || "00:00";
  let m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/.exec(f);
  if (m) return Date.parse(`${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}T${h.slice(0, 5)}:00Z`) || 0;
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(f);
  if (m) return Date.parse(`${m[1]}-${m[2]}-${m[3]}T${h.slice(0, 5)}:00Z`) || 0;
  return Date.parse(f) || 0;
}

function mapearEstado(situaciones: any[]): { estadoRD: EstadoRD; ultima: any; entrega: any } {
  if (!situaciones || situaciones.length === 0) return { estadoRD: "preparando", ultima: null, entrega: null };
  // Ordenar por fecha/hora si la traen; si no, se respeta el orden de SEUR
  const conIndice = situaciones.map((s, i) => ({ s, i, t: ordenSituacion(s) }));
  conIndice.sort((a, b) => (a.t && b.t ? a.t - b.t : a.i - b.i));
  const lista = conIndice.map((x) => x.s);
  const ultima = lista[lista.length - 1];

  const entrega = lista.find((s) => textoEsEntregado(descSituacion(s)));
  if (entrega) return { estadoRD: "entregado", ultima: entrega, entrega };

  const texto = descSituacion(ultima);
  if (!texto || textoEsPendienteRecogida(texto)) return { estadoRD: "preparando", ultima, entrega: null };
  return { estadoRD: "enviado", ultima, entrega: null };
}

export async function POST(request: Request) {
  { const sinAcceso = await soloInternoOAdmin(request); if (sinAcceso) return sinAcceso; }
  try {
    const { collectionRef, referencia } = await request.json();

    if (!collectionRef && !referencia) {
      return Response.json({ ok: false, error: "Falta collectionRef o referencia" }, { status: 400 });
    }

    const token = await getSeurToken();

    // Buscar por referencia del pedido (es la "ref" que se manda al crear la recogida)
    const ref = referencia || collectionRef;
    const refType = referencia ? "REFERENCE" : "COLLECTION_REF";

    const url = `https://servicios.api.seur.io/pic/v1/tracking-services/extended?refType=${refType}&businessUnit=30&ref=${encodeURIComponent(ref)}`;

    const res = await fetch(url, {
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
      },
      cache: "no-store",
    });

    const rawText = await res.text();
    console.log("SEUR tracking response:", rawText.substring(0, 300));

    if (!res.ok) {
      return Response.json({ ok: false, error: `SEUR tracking error ${res.status}`, rawResponse: rawText.substring(0, 1000) }, { status: 400 });
    }

    let data: any = null;
    try { data = JSON.parse(rawText); } catch { data = null; }
    if (!data) return Response.json({ ok: false, error: "SEUR devolvió una respuesta no válida" }, { status: 400 });

    // La respuesta puede ser array o objeto con expeditions (o dentro de data)
    const raiz = data.data ?? data;
    const expeditions = raiz.expeditions || raiz.expedition || (Array.isArray(raiz) ? raiz : [raiz]);
    const expedicion = (Array.isArray(expeditions) ? expeditions[0] : expeditions) || {};
    const situaciones = expedicion.situations || expedicion.situationList || [];

    const { estadoRD, ultima, entrega } = mapearEstado(situaciones);
    const texto = ultima ? descSituacion(ultima) : "Pendiente de recogida (sin situaciones en SEUR)";

    return Response.json({
      ok: true,
      collectionRef,
      referencia: ref,
      estadoSeur: texto,
      estadoRD,
      texto,
      fechaEntrega: entrega ? fechaSituacion(entrega) || null : null,
      fecha: ultima ? fechaSituacion(ultima) : "",
      hora: ultima ? horaSituacion(ultima) : "",
      esIncidencia: texto.toLowerCase().includes("incidencia"),
    });

  } catch (error) {
    console.error("Error SEUR tracking:", error);
    return Response.json({ ok: false, error: String(error) }, { status: 500 });
  }
}
