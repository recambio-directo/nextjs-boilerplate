// app/api/proveedor/exclusiones/route.ts
// Exclusiones del proveedor (talleres que no verán sus piezas).
//   GET                                   → sus exclusiones, con nombres (taller, población del CP…)
//   POST { accion: "buscar", q }          → busca talleres por nombre, CIF o email (máx. 8)
//   POST { accion: "anadir", tipo, valores } → añade (valida y no duplica)
//   POST { accion: "eliminar", ids }      → quita
// Solo proveedores, y siempre sobre sus propias filas.
import { sbAdmin } from "@/app/lib/envios";
import { quienLlama } from "@/app/lib/seguridad";
import { buscarProvincia, normalizarCIF, pareceCIF, provinciaDeCP } from "@/app/lib/exclusiones";

const sb = sbAdmin();
const TIPOS = ["provincia", "cp", "usuario", "cif", "cliente"];

async function proveedorActual(request: Request): Promise<{ id: string } | Response> {
  const { userId } = quienLlama(request);
  if (!userId) return Response.json({ ok: false, error: "No autorizado: inicia sesión" }, { status: 401 });
  const { data } = await sb.from("usuarios").select("id, tipo").eq("id", userId).maybeSingle();
  if (!data || data.tipo !== "proveedor") return Response.json({ ok: false, error: "Solo para proveedores" }, { status: 403 });
  return { id: userId };
}

// Añade a cada exclusión el texto que se enseña en el panel
async function enriquecer(filas: any[]) {
  const ids = filas.filter(f => f.tipo === "usuario").map(f => f.valor);
  const emails = filas.filter(f => f.tipo === "cliente").map(f => String(f.valor).toLowerCase());
  const cps = filas.filter(f => f.tipo === "cp").map(f => f.valor);
  const talleres = new Map<string, any>();
  const porEmail = new Map<string, any>();
  const poblaciones = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await sb.from("usuarios").select("id, nombre_empresa, cif, ciudad, provincia").in("id", ids.slice(i, i + 200));
    for (const u of data || []) talleres.set(u.id, u);
  }
  for (let i = 0; i < emails.length; i += 200) {
    const { data } = await sb.from("usuarios").select("email, nombre_empresa, cif, ciudad").in("email", emails.slice(i, i + 200));
    for (const u of data || []) porEmail.set(String(u.email).toLowerCase(), u);
  }
  for (let i = 0; i < cps.length; i += 300) {
    const { data } = await sb.from("codigos_postales").select("cp, poblacion").in("cp", cps.slice(i, i + 300));
    for (const c of data || []) poblaciones.set(c.cp, c.poblacion);
  }
  return filas.map(f => {
    const base = { id: f.id, tipo: f.tipo, valor: f.valor, created_at: f.created_at };
    if (f.tipo === "provincia") {
      const p = buscarProvincia(f.valor);
      return { ...base, titulo: p ? p.etiqueta : f.valor, detalle: p ? "" : "No es una provincia válida: no se aplica", invalida: !p };
    }
    if (f.tipo === "cp") {
      const pob = poblaciones.get(f.valor);
      const prov = provinciaDeCP(f.valor);
      return { ...base, titulo: f.valor, detalle: [pob, prov?.etiqueta].filter(Boolean).join(" · "), invalida: !pob };
    }
    if (f.tipo === "usuario") {
      const u = talleres.get(f.valor);
      return { ...base, titulo: u?.nombre_empresa || "Taller eliminado", detalle: u ? [u.cif && `CIF ${u.cif}`, u.ciudad].filter(Boolean).join(" · ") : "", invalida: !u };
    }
    if (f.tipo === "cif") return { ...base, titulo: `CIF ${f.valor}`, detalle: "Todas las cuentas con este CIF" };
    const u = porEmail.get(String(f.valor).toLowerCase());
    return { ...base, titulo: u?.nombre_empresa || f.valor, detalle: [u?.cif && `CIF ${u.cif}`, u ? f.valor : "Email sin cuenta registrada"].filter(Boolean).join(" · ") };
  });
}

export async function GET(request: Request) {
  const prov = await proveedorActual(request);
  if (prov instanceof Response) return prov;
  const { data, error } = await sb.from("exclusiones_proveedor").select("id, tipo, valor, created_at").eq("proveedor_id", prov.id).order("id", { ascending: true }).limit(5000);
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  return Response.json({ ok: true, exclusiones: await enriquecer(data || []) });
}

export async function POST(request: Request) {
  const prov = await proveedorActual(request);
  if (prov instanceof Response) return prov;
  let body: any = {};
  try { body = await request.json(); } catch { /* vacío */ }
  const accion = body?.accion;

  // ── Buscar talleres por nombre, CIF o email
  if (accion === "buscar") {
    const q = String(body?.q || "").replace(/[,()*%\\"'`]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
    if (q.length < 2) return Response.json({ ok: true, talleres: [] });
    const qCif = normalizarCIF(q);
    const filtros = [`nombre_empresa.ilike.*${q}*`, `email.ilike.*${q}*`, `cif.ilike.*${q}*`];
    if (qCif.length >= 3 && qCif !== q) filtros.push(`cif.ilike.*${qCif}*`);
    const { data, error } = await sb.from("usuarios")
      .select("id, nombre_empresa, cif, ciudad, provincia")
      .eq("tipo", "taller").or(filtros.join(","))
      .order("nombre_empresa", { ascending: true }).limit(8);
    if (error) return Response.json({ ok: false, error: "No se pudo buscar" }, { status: 500 });
    return Response.json({ ok: true, talleres: data || [] });
  }

  // ── Añadir
  if (accion === "anadir") {
    const tipo = String(body?.tipo || "");
    if (!TIPOS.includes(tipo) || tipo === "cliente") return Response.json({ ok: false, error: "Tipo de exclusión no válido" }, { status: 400 });
    const entrada: string[] = (Array.isArray(body?.valores) ? body.valores : [body?.valor]).map((v: unknown) => String(v ?? "").trim()).filter(Boolean).slice(0, 1000);
    if (!entrada.length) return Response.json({ ok: false, error: "No hay nada que añadir" }, { status: 400 });

    const validos: string[] = [];
    const rechazados: string[] = [];
    if (tipo === "provincia") {
      for (const v of entrada) { const p = buscarProvincia(v); if (p) validos.push(p.valor); else rechazados.push(v); }
    } else if (tipo === "cp") {
      const cps = entrada.map(v => v.replace(/\D/g, ""));
      const formato = cps.filter(c => c.length === 5);
      entrada.forEach((v, i) => { if (cps[i].length !== 5) rechazados.push(v); });
      const existentes = new Set<string>();
      for (let i = 0; i < formato.length; i += 300) {
        const { data } = await sb.from("codigos_postales").select("cp").in("cp", formato.slice(i, i + 300));
        for (const c of data || []) existentes.add(c.cp);
      }
      for (const c of formato) if (existentes.has(c) || /^5[12]\d{3}$/.test(c)) validos.push(c); else rechazados.push(c);
    } else if (tipo === "usuario") {
      const { data } = await sb.from("usuarios").select("id").in("id", entrada.filter(v => /^[0-9a-f-]{36}$/i.test(v))).eq("tipo", "taller");
      const ok = new Set((data || []).map(u => u.id));
      for (const v of entrada) if (ok.has(v)) validos.push(v); else rechazados.push(v);
    } else if (tipo === "cif") {
      for (const v of entrada) { const c = normalizarCIF(v); if (pareceCIF(c)) validos.push(c); else rechazados.push(v); }
    }

    // Sin duplicados (ni entre sí ni con lo que ya tenía)
    const { data: actuales } = await sb.from("exclusiones_proveedor").select("valor").eq("proveedor_id", prov.id).eq("tipo", tipo).limit(5000);
    const ya = new Set((actuales || []).map(a => tipo === "provincia" ? buscarProvincia(a.valor)?.valor || a.valor : a.valor));
    const nuevos = Array.from(new Set(validos)).filter(v => !ya.has(v));
    const repetidos = validos.length - nuevos.length;

    let insertadas: any[] = [];
    if (nuevos.length) {
      const { data, error } = await sb.from("exclusiones_proveedor")
        .insert(nuevos.map(valor => ({ proveedor_id: prov.id, tipo, valor })))
        .select("id, tipo, valor, created_at");
      if (error) return Response.json({ ok: false, error: "No se pudo guardar: " + error.message }, { status: 500 });
      insertadas = await enriquecer(data || []);
    }
    return Response.json({ ok: true, insertadas, rechazados, repetidos });
  }

  // ── Eliminar
  if (accion === "eliminar") {
    const ids = (Array.isArray(body?.ids) ? body.ids : [body?.id]).map(Number).filter((n: number) => Number.isInteger(n) && n > 0).slice(0, 5000);
    if (!ids.length) return Response.json({ ok: false, error: "Nada que eliminar" }, { status: 400 });
    for (let i = 0; i < ids.length; i += 500) {
      const { error } = await sb.from("exclusiones_proveedor").delete().eq("proveedor_id", prov.id).in("id", ids.slice(i, i + 500));
      if (error) return Response.json({ ok: false, error: "No se pudo eliminar: " + error.message }, { status: 500 });
    }
    return Response.json({ ok: true, eliminadas: ids.length });
  }

  return Response.json({ ok: false, error: "Acción no válida" }, { status: 400 });
}
