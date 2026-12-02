// app/api/dhl/tracking/route.ts
import { NextRequest, NextResponse } from "next/server";
import { soloInternoOAdmin } from "@/app/lib/seguridad";
import { textoEsEntregado, textoEsPendienteRecogida, type EstadoRD } from "@/app/lib/estadoEnvio";

const DHL_USER = process.env.DHL_USER!;
const DHL_KEY = process.env.DHL_KEY!;
const DHL_BASE = "https://external.dhl.es/cimapi/api/v1/customer";

async function getToken(): Promise<string | null> {
  try {
    const res = await fetch(`${DHL_BASE}/authenticate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "accept": "application/json" },
      body: JSON.stringify({ Username: DHL_USER, Password: DHL_KEY }),
    });
    if (!res.ok) return null;
    const token = await res.text();
    return token.replace(/"/g, "").trim();
  } catch {
    return null;
  }
}

// Mapear estado DHL España a estado interno RD (preparando / enviado / entregado).
// Antes cualquier evento con la palabra "entrega" ("pendiente de entrega", "entrega prevista"…)
// marcaba el pedido como entregado. Ahora solo cuenta un evento que diga ENTREGADO/DELIVERED.
function textoEvento(ev: any): string {
  return String(ev?.description || ev?.Description || ev?.statusDescription || ev?.status || ev?.StatusCode || "").trim();
}
function fechaEvento(ev: any): string {
  return String(ev?.date || ev?.Date || ev?.timestamp || ev?.eventDate || "").trim();
}

function mapearEstado(data: any): { estadoRD: EstadoRD | null; texto: string; fechaEntrega: string | null } {
  if (!data) return { estadoRD: null, texto: "", fechaEntrega: null };

  // DHL España API devuelve distintos formatos
  const eventos = data.events || data.Tracking?.Events || data.shipments?.[0]?.events || [];

  if (Array.isArray(eventos) && eventos.length > 0) {
    const entrega = eventos.find((ev: any) => {
      const st = String(ev?.status || ev?.StatusCode || "").toLowerCase().trim();
      return textoEsEntregado(textoEvento(ev)) || st === "delivered";
    });
    if (entrega) return { estadoRD: "entregado", texto: textoEvento(entrega), fechaEntrega: fechaEvento(entrega) || null };

    // El más reciente: si traen fecha se ordena; si no, DHL los manda del más reciente al más antiguo
    const conFecha = eventos.filter((ev: any) => Date.parse(fechaEvento(ev)));
    const ultimo = conFecha.length === eventos.length
      ? [...eventos].sort((a: any, b: any) => Date.parse(fechaEvento(b)) - Date.parse(fechaEvento(a)))[0]
      : eventos[0];
    const texto = textoEvento(ultimo);
    if (eventos.every((ev: any) => textoEsPendienteRecogida(textoEvento(ev)))) {
      return { estadoRD: "preparando", texto, fechaEntrega: null };
    }
    return { estadoRD: "enviado", texto, fechaEntrega: null };
  }

  // Fallback: campos de nivel superior
  const estado = String(data.Status || data.status || data.estadoEnvio || "").trim();
  if (!estado) return { estadoRD: null, texto: "", fechaEntrega: null };
  if (textoEsEntregado(estado)) return { estadoRD: "entregado", texto: estado, fechaEntrega: null };
  if (textoEsPendienteRecogida(estado)) return { estadoRD: "preparando", texto: estado, fechaEntrega: null };
  return { estadoRD: "enviado", texto: estado, fechaEntrega: null };
}

export async function GET(req: NextRequest) {
  { const sinAcceso = await soloInternoOAdmin(req); if (sinAcceso) return sinAcceso; }
  try {
    const tracking = req.nextUrl.searchParams.get("tracking");
    if (!tracking) return NextResponse.json({ ok: false, error: "tracking requerido" }, { status: 400 });

    const token = await getToken();
    if (!token) return NextResponse.json({ ok: false, error: "Error autenticación DHL" }, { status: 500 });

    const res = await fetch(
      `${DHL_BASE}/track?id=${encodeURIComponent(tracking)}&idioma=es&show=both`,
      {
        method: "GET",
        headers: {
          "accept": "application/json",
          "Authorization": `Bearer ${token}`,
        },
      }
    );

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return NextResponse.json({ ok: false, error: err.Message || "Error tracking DHL" }, { status: 500 });
    }

    const data = await res.json();
    const { estadoRD, texto, fechaEntrega } = mapearEstado(data);
    if (!estadoRD) return NextResponse.json({ ok: false, error: "DHL no devolvió estado", data });

    return NextResponse.json({ ok: true, estadoRD, texto, fechaEntrega, data });

  } catch (e: any) {
    console.error("Error DHL tracking:", e);
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}
