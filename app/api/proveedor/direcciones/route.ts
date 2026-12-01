// app/api/proveedor/direcciones/route.ts
// El proveedor guarda su dirección de RECOGIDA y ENTREGA o la de FACTURACIÓN.
//  · Recogida: actualiza direccion/ciudad/codigo_postal/provincia (lo que usan
//    agencias, devoluciones, portes e impuestos) y, si cambia la provincia,
//    actualiza la provincia de sus piezas publicadas.
//  · Facturación: actualiza facturacion_* (solo albaranes). "igualQueRecogida"
//    las vacía y los albaranes vuelven a usar la de recogida.
// La provincia SIEMPRE sale de la tabla codigos_postales (no la escribe el usuario),
// para que el motor de portes y el impuesto por territorio reciban el mismo formato que en el registro.
import { sbAdmin, cp5 } from "@/app/lib/envios";
import { quienLlama } from "@/app/lib/seguridad";
import { sincronizarProvinciaPiezas, direccionRecogida, direccionFacturacion, tieneFacturacionPropia } from "@/app/lib/direcciones";

export const maxDuration = 60;

const limpiar = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export async function POST(request: Request) {
  const { userId } = quienLlama(request);
  if (!userId) return Response.json({ ok: false, error: "No autorizado: inicia sesión" }, { status: 401 });

  let body: any = {};
  try { body = await request.json(); } catch { /* cuerpo vacío */ }
  const tipo = body?.tipo;
  if (tipo !== "recogida" && tipo !== "facturacion") {
    return Response.json({ ok: false, error: "Tipo de dirección no válido" }, { status: 400 });
  }

  const sb = sbAdmin();
  const { data: perfil, error: ePerfil } = await sb.from("usuarios").select("*").eq("id", userId).maybeSingle();
  if (ePerfil || !perfil) return Response.json({ ok: false, error: "Perfil no encontrado" }, { status: 404 });
  if (perfil.tipo !== "proveedor") return Response.json({ ok: false, error: "Solo para proveedores" }, { status: 403 });

  // Facturación igual que recogida: se vacían las columnas propias
  if (tipo === "facturacion" && body?.igualQueRecogida === true) {
    const { error } = await sb.from("usuarios").update({
      facturacion_direccion: null, facturacion_codigo_postal: null, facturacion_ciudad: null, facturacion_provincia: null,
    }).eq("id", userId);
    if (error) return Response.json({ ok: false, error: "No se pudo guardar: " + error.message }, { status: 500 });
    return Response.json({ ok: true, facturacion: direccionRecogida(perfil), igualQueRecogida: true });
  }

  const direccion = limpiar(body?.direccion, 150);
  const cp = cp5(body?.codigo_postal);
  if (direccion.length < 3) return Response.json({ ok: false, error: "Escribe la dirección (calle y número)" }, { status: 400 });
  if (!cp) return Response.json({ ok: false, error: "El código postal debe tener 5 cifras" }, { status: 400 });

  const { data: cpData } = await sb.from("codigos_postales").select("poblacion, provincia").eq("cp", cp).maybeSingle();
  if (!cpData?.provincia) return Response.json({ ok: false, error: `El código postal ${cp} no existe. Revísalo.` }, { status: 400 });
  // La población la puede ajustar el proveedor (un CP puede tener varios pueblos); la provincia no
  const ciudad = limpiar(body?.ciudad, 80) || cpData.poblacion || "";
  const provincia = cpData.provincia;

  if (tipo === "facturacion") {
    const { error } = await sb.from("usuarios").update({
      facturacion_direccion: direccion, facturacion_codigo_postal: cp, facturacion_ciudad: ciudad, facturacion_provincia: provincia,
    }).eq("id", userId);
    if (error) return Response.json({ ok: false, error: "No se pudo guardar: " + error.message }, { status: 500 });
    return Response.json({ ok: true, facturacion: { direccion, ciudad, codigo_postal: cp, provincia }, igualQueRecogida: false });
  }

  // ── Recogida y entrega de material
  const provinciaAnterior = String(perfil.provincia || "");
  const { error } = await sb.from("usuarios").update({ direccion, codigo_postal: cp, ciudad, provincia }).eq("id", userId);
  if (error) return Response.json({ ok: false, error: "No se pudo guardar: " + error.message }, { status: 500 });

  let piezasActualizadas = 0;
  let avisoPiezas = "";
  const sync = await sincronizarProvinciaPiezas(sb, userId, provinciaAnterior, provincia);
  if (sync.error) {
    console.error("[direcciones] No se pudo actualizar la provincia de las piezas", userId, sync.error);
    avisoPiezas = "La dirección se ha guardado, pero no se pudo actualizar la provincia de tus piezas publicadas. Avisa a soporte.";
  } else {
    piezasActualizadas = sync.actualizadas;
  }

  const nuevo = { ...perfil, direccion, codigo_postal: cp, ciudad, provincia };
  return Response.json({
    ok: true,
    recogida: direccionRecogida(nuevo),
    // Si no tiene facturación propia, los albaranes usan esta misma
    facturacion: direccionFacturacion(nuevo),
    igualQueRecogida: !tieneFacturacionPropia(nuevo),
    piezasActualizadas,
    avisoPiezas,
  });
}
