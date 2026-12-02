// app/lib/estadoEnvio.ts
// Lógica común para actualizar el estado del envío de un pedido a partir del
// seguimiento de las agencias (MRW, SEUR, NACEX, CTT, GLS, Correos Express, DHL).
//
// Estados que se usan en la plataforma (los tres que ven taller y proveedor):
//   preparando → envío grabado en la agencia, PENDIENTE DE RECOGIDA
//   enviado    → la agencia ya tiene el paquete (recogido, en tránsito, en reparto, incidencia…)
//   entregado  → la agencia confirma la entrega
//
// Reglas de seguridad (para que nunca vuelva a salir "entregado" sin serlo):
//   1. El estado nunca retrocede (entregado no vuelve a enviado, enviado no vuelve a preparando).
//   2. "Entregado" solo se acepta si la agencia lo dice expresamente (cada ruta de tracking
//      lo comprueba) y además:
//        · han pasado al menos HORAS_MINIMAS_ENTREGA desde que se hizo el pedido, y
//        · si la agencia da fecha de entrega, no es anterior al día del pedido ni futura.
//      Si no se cumple, el pedido no se toca y queda anotado en notas_internas.
//   3. Cada cambio queda anotado en notas_internas con el texto literal de la agencia.
//   4. Al entregarse: email al taller, aviso al admin y pago al proveedor programado a 7 días.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { cabeceraInterna } from "@/app/lib/seguridad";
import { verificarAdmin } from "@/app/lib/adminAuth";

export type EstadoRD = "preparando" | "enviado" | "entregado";

export type ResultadoTracking = {
  /** Estado traducido, o null si la agencia no dio información clara (no se toca el pedido) */
  estadoRD: EstadoRD | null;
  /** Texto literal del último estado de la agencia (para notas y avisos) */
  texto: string;
  /** Fecha de entrega que da la agencia, si la da */
  fechaEntrega?: string | null;
};

/** Estados de pedido que los crons siguen revisando (incluye los que se ponen a mano desde el admin) */
export const ESTADOS_ACTIVOS = ["preparando", "recogido", "enviado", "en_transito", "incidencia"];

const NIVEL: Record<string, number> = {
  pendiente: 0, preparando: 1,
  recogido: 2, en_transito: 2, incidencia: 2, enviado: 2,
  entregado: 3,
};

export const HORAS_MINIMAS_ENTREGA = 6;

const ADMIN_EMAIL = "info@recambio-directo.com";

// ── Utilidades de texto y fecha ─────────────────────────────────────────────

export function normalizar(s: unknown): string {
  return String(s ?? "")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/\s+/g, " ").trim();
}

const NEGACIONES_ENTREGA =
  /\bno\s+(se\s+ha\s+)?(entregad|efectuad|realizad)|\bsin\s+entregar|pendiente|prevista|previsto|estimad|intento|ausente|devuel|devoluc|rehusad|fallid|incidencia|en\s+reparto|para\s+entregar|a\s+entregar/;

/**
 * true solo si el texto de la agencia dice de verdad que está ENTREGADO.
 * "No entregado", "Pendiente de entrega", "Entrega prevista", "En reparto"… → false.
 */
export function textoEsEntregado(texto: unknown): boolean {
  const t = normalizar(texto);
  if (!t) return false;
  if (NEGACIONES_ENTREGA.test(t)) return false;
  return /\bentregad[oa]s?\b/.test(t)
    || /\bentrega\s+(efectuada|realizada|completada)\b/.test(t)
    || /^delivered\b|\bdelivered$|\bhas\s+been\s+delivered\b|\bshipment\s+delivered\b/.test(t);
}

/** true si el texto indica que el envío aún no lo ha recogido la agencia */
export function textoEsPendienteRecogida(texto: unknown): boolean {
  const t = normalizar(texto);
  if (!t) return false;
  return /pendiente\s+de\s+recog|sin\s+recoger|en\s+espera\s+de\s+recog|recogida\s+(solicitada|programada|pendiente|asignada)|grabad|documentad|datos\s+(recibidos|del\s+envio)|informacion\s+recibida|pre-?admision|solicitud\s+de\s+recogida|envio\s+creado|etiqueta\s+(creada|generada)/.test(t);
}

/** Convierte "dd/mm/yyyy", "dd-mm-yyyy", "ddmmyyyy", "yyyy-mm-dd" o ISO a Date (o null si no es válida) */
export function parsearFecha(v: unknown): Date | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  let m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/.exec(s);
  if (m) return fechaValida(+m[3], +m[2], +m[1]);
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return fechaValida(+m[1], +m[2], +m[3]);
  m = /^(\d{2})(\d{2})(\d{4})$/.exec(s);
  if (m) return fechaValida(+m[3], +m[2], +m[1]);
  return null;
}

function fechaValida(y: number, mo: number, d: number): Date | null {
  if (y < 2020 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const f = new Date(Date.UTC(y, mo - 1, d, 12, 0, 0));
  return f.getUTCDate() === d ? f : null;
}

function diaMadrid(f: Date): string {
  return f.toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" }); // yyyy-mm-dd
}

function esc(s: unknown): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// ── Decisión ────────────────────────────────────────────────────────────────

export type Decision =
  | { cambia: false; motivo: string; sospechoso?: boolean }
  | { cambia: true; nuevo: EstadoRD };

/** Decide si el pedido debe cambiar de estado con lo que dice la agencia. No escribe nada. */
export function decidirCambio(pedido: { estado_envio?: string | null; created_at?: string | null; anulado?: boolean | null },
                              r: ResultadoTracking, ahora = new Date()): Decision {
  const actual = pedido.estado_envio || "pendiente";
  if (pedido.anulado || actual === "anulado") return { cambia: false, motivo: "pedido anulado" };
  if (actual === "entregado") return { cambia: false, motivo: "ya entregado" };
  if (!r.estadoRD) return { cambia: false, motivo: "la agencia no dio un estado claro" };

  const nuevo = r.estadoRD;
  if ((NIVEL[nuevo] ?? 0) <= (NIVEL[actual] ?? 0)) {
    return { cambia: false, motivo: nuevo === actual ? "sin cambios" : `no se retrocede de ${actual} a ${nuevo}` };
  }

  if (nuevo === "entregado") {
    if (r.texto && NEGACIONES_ENTREGA.test(normalizar(r.texto))) {
      // La ruta de tracking ya lo valida; esto es una segunda red por si alguna agencia
      // marca entregado por código pero su texto dice otra cosa ("pendiente", "no entregado"…).
      return { cambia: false, motivo: `la agencia marca entregado pero su texto dice "${r.texto}"`, sospechoso: true };
    }
    const creado = pedido.created_at ? new Date(pedido.created_at) : null;
    if (creado && !isNaN(creado.getTime())) {
      const horas = (ahora.getTime() - creado.getTime()) / 3_600_000;
      if (horas < HORAS_MINIMAS_ENTREGA) {
        return { cambia: false, motivo: `entregado a las ${horas.toFixed(1)} h de hacer el pedido`, sospechoso: true };
      }
      const fEnt = parsearFecha(r.fechaEntrega);
      if (fEnt) {
        if (diaMadrid(fEnt) < diaMadrid(creado)) {
          return { cambia: false, motivo: `fecha de entrega ${r.fechaEntrega} anterior al pedido`, sospechoso: true };
        }
        if (diaMadrid(fEnt) > diaMadrid(ahora)) {
          return { cambia: false, motivo: `fecha de entrega ${r.fechaEntrega} es futura (prevista, no real)`, sospechoso: true };
        }
      }
    }
  }
  return { cambia: true, nuevo };
}

// ── Escritura ───────────────────────────────────────────────────────────────

async function anotar(sb: SupabaseClient, pedidoId: unknown, texto: string): Promise<void> {
  try {
    const { data } = await sb.from("pedidos").select("notas_internas").eq("id", pedidoId).maybeSingle();
    const previo = String((data as any)?.notas_internas || "");
    const nuevo = (previo ? previo + "\n" : "") + `[${new Date().toISOString()}] ${texto}`.slice(0, 1200);
    await sb.from("pedidos").update({ notas_internas: nuevo.slice(-6000) }).eq("id", pedidoId);
  } catch (e) {
    console.error("[estadoEnvio] No se pudo anotar", e);
  }
}

/** Programa el pago al proveedor a 7 días (misma lógica que el botón ✅ del admin). */
export async function crearPagoProveedorSiNoExiste(sb: SupabaseClient, pedido: any): Promise<void> {
  if (!pedido?.id || !Array.isArray(pedido.productos)) return;
  const importes = new Map<string, number>();
  for (const prod of pedido.productos) {
    if (!prod?.proveedor_id) continue;
    const base = (Number(prod.precio || 0) + Number(prod.impuesto || 0)) * Number(prod.cantidad || 1);
    importes.set(prod.proveedor_id, (importes.get(prod.proveedor_id) || 0) + base);
  }
  const fechaEntrega = new Date().toISOString();
  const fechaPago = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  for (const [provId, base] of importes) {
    const importe = Math.round(base * 1.21 * 100) / 100;
    if (importe <= 0) continue;
    const { data: existe } = await sb.from("pagos_proveedores").select("id")
      .eq("pedido_id", pedido.id).eq("proveedor_id", provId).maybeSingle();
    if (!existe) {
      await sb.from("pagos_proveedores").insert({
        pedido_id: pedido.id, proveedor_id: provId, importe,
        estado: "esperando_7dias", fecha_entrega: fechaEntrega, fecha_pago_programado: fechaPago,
      });
    }
  }
}

async function avisarEntrega(resend: Resend | null, pedido: any, agencia: string, numero: string): Promise<void> {
  if (!resend) return;
  if (pedido.cliente_email) {
    try {
      await resend.emails.send({
        from: "Recambio Directo <noreply@recambio-directo.com>",
        to: [pedido.cliente_email],
        subject: `✅ Pedido entregado — ${pedido.codigo}`,
        html: `<div style="font-family:Arial;padding:30px;background:#f3f4f6;"><div style="background:white;padding:32px;border-radius:12px;max-width:600px;margin:auto;"><h1 style="color:#0b1736;font-size:24px;">✅ Tu pedido ha sido entregado</h1><p style="color:#374151;font-size:15px;">El pedido <strong>${esc(pedido.codigo)}</strong> ha sido entregado por ${esc(agencia)}.</p>${numero ? `<div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin:20px 0;"><p style="margin:0;color:#166534;font-size:14px;">📦 Seguimiento ${esc(agencia)}: <strong>${esc(numero)}</strong></p></div>` : ""}<p style="color:#6b7280;font-size:13px;">Si tienes algún problema con el pedido, contáctanos en info@recambio-directo.com</p><hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0;" /><p style="color:#9ca3af;font-size:12px;text-align:center;">Recambio Directo — Marketplace B2B de recambios de automoción</p></div></div>`,
      });
    } catch (e) { console.error("[estadoEnvio] Error email entrega:", e); }
  }
  try {
    const fechaPago = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const proveedorNombre = pedido.productos?.[0]?.proveedor_nombre || "Proveedor";
    await resend.emails.send({
      from: "Recambio Directo <noreply@recambio-directo.com>",
      to: [ADMIN_EMAIL],
      subject: `💰 Pagar proveedor en 7 días — ${pedido.codigo}`,
      html: `<div style="font-family:Arial;padding:30px;background:#f3f4f6;"><div style="background:white;padding:32px;border-radius:12px;max-width:600px;margin:auto;"><h1 style="color:#0b1736;font-size:22px;">💰 Recordatorio de pago a proveedor</h1><p style="color:#374151;font-size:15px;">El pedido <strong>${esc(pedido.codigo)}</strong> ha sido entregado (${esc(agencia)}). Debes pagar al proveedor en 7 días.</p><div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:16px;margin:20px 0;"><p style="margin:0 0 8px;font-size:14px;"><strong>Pedido:</strong> ${esc(pedido.codigo)}</p><p style="margin:0 0 8px;font-size:14px;"><strong>Proveedor:</strong> ${esc(proveedorNombre)}</p><p style="margin:0 0 8px;font-size:14px;"><strong>Cliente:</strong> ${esc(pedido.cliente_nombre || pedido.cliente_email)}</p><p style="margin:0;font-size:14px;color:#1e40af;font-weight:700;"><strong>Fecha límite pago:</strong> ${fechaPago.toLocaleDateString("es-ES", { timeZone: "Europe/Madrid" })}</p></div><p style="color:#6b7280;font-size:13px;">Accede al panel de administración para gestionar el pago.</p></div></div>`,
    });
  } catch (e) { console.error("[estadoEnvio] Error email admin pago:", e); }
}

async function avisarSospechoso(resend: Resend | null, pedido: any, agencia: string, numero: string, r: ResultadoTracking, motivo: string): Promise<void> {
  if (!resend) return;
  try {
    await resend.emails.send({
      from: "Recambio Directo <noreply@recambio-directo.com>",
      to: [ADMIN_EMAIL],
      subject: `⚠️ ${agencia} dice "entregado" sin confirmar — ${pedido.codigo}`,
      html: `<div style="font-family:Arial;font-size:14px;color:#111"><p>El seguimiento de <strong>${esc(agencia)}</strong> del pedido <strong>${esc(pedido.codigo)}</strong> (envío ${esc(numero)}) parece indicar entrega, pero <strong>no se ha marcado como entregado</strong>:</p><p><strong>Motivo:</strong> ${esc(motivo)}<br/><strong>Texto de la agencia:</strong> ${esc(r.texto || "—")}<br/><strong>Fecha de entrega que da:</strong> ${esc(r.fechaEntrega || "—")}</p><p>Compruébalo en la web de la agencia. Si está entregado de verdad, márcalo a mano con el botón ✅ del panel de pedidos.</p></div>`,
    });
  } catch (e) { console.error("[estadoEnvio] Error email sospechoso:", e); }
}

/**
 * Aplica al pedido lo que dice la agencia. Devuelve qué ha pasado.
 * Es la ÚNICA función que deben usar los crons para cambiar estado_envio.
 */
export async function aplicarEstadoEnvio(
  sb: SupabaseClient, resend: Resend | null, pedido: any, agencia: string, numero: string, r: ResultadoTracking
): Promise<{ cambiado: boolean; entregado: boolean; motivo: string }> {
  const d = decidirCambio(pedido, r);
  if (!d.cambia) {
    if (d.sospechoso) {
      const marca = `${agencia} NO MARCADO ENTREGADO`;
      const yaAvisado = String(pedido.notas_internas || "").includes(marca);
      if (!yaAvisado) {
        await anotar(sb, pedido.id, `${marca}: ${d.motivo} — agencia: "${r.texto || "—"}"`);
        await avisarSospechoso(resend, pedido, agencia, numero, r, d.motivo);
      }
    }
    return { cambiado: false, entregado: false, motivo: d.motivo };
  }

  const anterior = pedido.estado_envio || "pendiente";
  const update: Record<string, unknown> = { estado_envio: d.nuevo };
  if (d.nuevo === "entregado") {
    const ahora = new Date().toISOString();
    update.entregado_at = ahora;
    update.fecha_entrega_confirmada = ahora;
  }

  // Solo se actualiza si el pedido sigue en el estado leído (evita pisar un cambio manual simultáneo)
  const { data: filas, error } = await sb.from("pedidos").update(update)
    .eq("id", pedido.id).eq("estado_envio", anterior).select("id");
  if (error) {
    console.error(`[estadoEnvio] ${pedido.codigo}: error guardando`, error.message);
    return { cambiado: false, entregado: false, motivo: `error guardando: ${error.message}` };
  }
  if (!filas || filas.length === 0) {
    return { cambiado: false, entregado: false, motivo: "el pedido cambió mientras tanto" };
  }

  await anotar(sb, pedido.id, `Seguimiento ${agencia}: ${anterior} → ${d.nuevo} — agencia: "${r.texto || "—"}"${r.fechaEntrega ? ` (fecha entrega ${r.fechaEntrega})` : ""}`);

  if (d.nuevo === "entregado") {
    await avisarEntrega(resend, pedido, agencia, numero);
    try { await crearPagoProveedorSiNoExiste(sb, pedido); }
    catch (e) { console.error(`[estadoEnvio] Error creando pago proveedor ${pedido.codigo}:`, e); }
  }
  return { cambiado: true, entregado: d.nuevo === "entregado", motivo: `${anterior} → ${d.nuevo}` };
}

/** Marca como urgentes los pagos de pedidos entregados hace 7 días o más que siguen sin pagar. */
export async function marcarPagosUrgentes(sb: SupabaseClient): Promise<void> {
  const limite = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { error } = await sb.from("pedidos").update({ pago_proveedor_urgente: true })
    .eq("estado_envio", "entregado").lte("entregado_at", limite)
    .eq("pago_proveedor_completado", false).eq("anulado", false)
    .or("pago_proveedor_urgente.is.null,pago_proveedor_urgente.eq.false");
  if (error) console.error("[estadoEnvio] Error marcando pagos urgentes:", error.message);
}

// ── Cron común ──────────────────────────────────────────────────────────────

export type ConfigCron = {
  /** Nombre que se muestra en notas y emails ("MRW", "SEUR"…) */
  agencia: string;
  /** Filtro .or() de Supabase para encontrar los pedidos de esta agencia */
  filtroAgencia: string;
  /** Columnas extra que necesita la consulta de esta agencia */
  columnasExtra?: string;
  /** Número de envío del pedido (o "" si no tiene: se salta) */
  numero: (pedido: any) => string;
  /** Consulta la ruta de tracking de la agencia y devuelve el resultado normalizado */
  consultar: (pedido: any, baseUrl: string, cabeceras: Record<string, string>) => Promise<ResultadoTracking | null>;
};

/** Autoriza el cron de Vercel (CRON_SECRET) o a un administrador desde el panel Sistema. */
export async function autorizarCron(request: Request): Promise<Response | null> {
  const auth = request.headers.get("authorization");
  if (process.env.CRON_SECRET && auth === `Bearer ${process.env.CRON_SECRET}`) return null;
  const admin = await verificarAdmin(request);
  if (admin.ok) return null;
  return Response.json({ error: admin.error }, { status: admin.status });
}

/** Recorre los pedidos activos de una agencia y aplica su seguimiento. */
export async function ejecutarCronAgencia(request: Request, cfg: ConfigCron): Promise<Response> {
  const sinAcceso = await autorizarCron(request);
  if (sinAcceso) return sinAcceso;

  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

  try {
    const columnas = "id, codigo, created_at, estado_envio, anulado, notas_internas, cliente_email, cliente_nombre, productos, agencia, transporte, tracking"
      + (cfg.columnasExtra ? `, ${cfg.columnasExtra}` : "");
    const { data: pedidos, error } = await sb.from("pedidos")
      .select(columnas)
      .in("estado_envio", ESTADOS_ACTIVOS)
      .eq("anulado", false)
      .or(cfg.filtroAgencia);
    if (error) throw new Error(error.message);

    await marcarPagosUrgentes(sb);

    if (!pedidos || pedidos.length === 0) {
      return Response.json({ ok: true, procesados: 0, mensaje: `No hay envíos ${cfg.agencia} activos` });
    }

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://recambio-directo.com";
    const cabeceras = { "Content-Type": "application/json", ...cabeceraInterna() };
    let actualizados = 0, entregados = 0, sinInfo = 0;
    const detalle: string[] = [];

    for (const pedido of pedidos as any[]) {
      const numero = cfg.numero(pedido);
      if (!numero) { sinInfo++; continue; }
      try {
        const r = await cfg.consultar(pedido, baseUrl, cabeceras);
        if (!r) { sinInfo++; detalle.push(`${pedido.codigo}: sin respuesta`); continue; }
        const res = await aplicarEstadoEnvio(sb, resend, pedido, cfg.agencia, numero, r);
        console.log(`[cron ${cfg.agencia}] ${pedido.codigo} (${numero}): "${r.texto}" → ${r.estadoRD ?? "?"} · ${res.motivo}`);
        detalle.push(`${pedido.codigo}: ${res.motivo}`);
        if (res.cambiado) actualizados++;
        if (res.entregado) entregados++;
      } catch (e) {
        console.error(`[cron ${cfg.agencia}] Error en ${pedido.codigo}:`, e);
        detalle.push(`${pedido.codigo}: error ${String(e).slice(0, 120)}`);
      }
    }

    return Response.json({
      ok: true, procesados: pedidos.length, actualizados, entregados, sinInfo,
      resultado: `${pedidos.length} revisados · ${actualizados} actualizados · ${entregados} entregados`,
      detalle, timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error(`[cron ${cfg.agencia}] Error:`, error);
    return Response.json({ ok: false, error: String(error) }, { status: 500 });
  }
}

/** Llama a una ruta de tracking interna y devuelve el JSON (o null si falla). */
export async function llamarTracking(url: string, init: RequestInit): Promise<any | null> {
  try {
    const res = await fetch(url, { ...init, cache: "no-store" });
    const data = await res.json().catch(() => null);
    return data;
  } catch (e) {
    console.error("[estadoEnvio] Error llamando a", url, e);
    return null;
  }
}
