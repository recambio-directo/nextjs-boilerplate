// app/lib/direcciones.ts
// Direcciones del proveedor.
//  · RECOGIDA Y ENTREGA DE MATERIAL → columnas de siempre: direccion, ciudad,
//    codigo_postal, provincia. Las usan agencias, devoluciones, portes,
//    impuesto por territorio y provincia de las piezas. NO cambian de nombre.
//  · FACTURACIÓN → facturacion_direccion, facturacion_codigo_postal,
//    facturacion_ciudad, facturacion_provincia. Solo albaranes y export de
//    ingresos. Vacías = se usa la de recogida.
// Este archivo no importa nada de servidor: vale para navegador y API.
import type { SupabaseClient } from "@supabase/supabase-js";

export type DireccionPostal = { direccion: string; ciudad: string; codigo_postal: string; provincia: string };

const t = (v: unknown) => (v == null ? "" : String(v).trim());

/** Columnas de facturación (para selects). */
export const COLUMNAS_FACTURACION = "facturacion_direccion, facturacion_codigo_postal, facturacion_ciudad, facturacion_provincia";

/** true si el proveedor tiene una dirección de facturación propia. */
export function tieneFacturacionPropia(u: any): boolean {
  return !!t(u?.facturacion_direccion) && /^\d{5}$/.test(t(u?.facturacion_codigo_postal));
}

/** Dirección de recogida (la de siempre). */
export function direccionRecogida(u: any): DireccionPostal {
  return { direccion: t(u?.direccion), ciudad: t(u?.ciudad), codigo_postal: t(u?.codigo_postal), provincia: t(u?.provincia) };
}

/**
 * Dirección que va en los albaranes: la de facturación si está completa;
 * si no, la de recogida (comportamiento anterior).
 */
export function direccionFacturacion(u: any): DireccionPostal {
  if (tieneFacturacionPropia(u)) {
    return {
      direccion: t(u.facturacion_direccion),
      ciudad: t(u.facturacion_ciudad),
      codigo_postal: t(u.facturacion_codigo_postal),
      provincia: t(u.facturacion_provincia),
    };
  }
  return direccionRecogida(u);
}

/**
 * Lee la dirección de facturación de un proveedor sin romper nada:
 * si la consulta falla (p. ej. columnas aún no creadas) devuelve null y
 * quien llama se queda con la dirección que ya tenía.
 */
export async function leerFacturacionProveedor(sb: SupabaseClient, proveedorId: unknown): Promise<DireccionPostal | null> {
  if (!proveedorId) return null;
  try {
    const { data, error } = await sb.from("usuarios").select(COLUMNAS_FACTURACION).eq("id", proveedorId).maybeSingle();
    if (error || !data || !tieneFacturacionPropia(data)) return null;
    return direccionFacturacion(data);
  } catch {
    return null;
  }
}

/**
 * Cuando el proveedor cambia la provincia de recogida, las piezas que tenía
 * publicadas con la provincia anterior pasan a la nueva.
 * · No toca piezas con almacén propio (almacen_id): esas llevan la provincia de su almacén.
 * · No toca piezas con otra provincia distinta a la anterior (las puestas a mano).
 * Usar SIEMPRE con cliente de servidor (service role): puede ser una actualización grande.
 */
export async function sincronizarProvinciaPiezas(
  sb: SupabaseClient, proveedorId: string, provinciaAnterior: string, provinciaNueva: string
): Promise<{ actualizadas: number; error: string | null }> {
  const vieja = t(provinciaAnterior), nueva = t(provinciaNueva);
  if (!proveedorId || !nueva || vieja.toUpperCase() === nueva.toUpperCase()) return { actualizadas: 0, error: null };
  let q = sb.from("piezas_publicadas").update({ provincia: nueva }, { count: "exact" })
    .eq("proveedor_id", proveedorId).is("almacen_id", null);
  // ilike sin comodines = igual sin distinguir mayúsculas ("Murcia" / "MURCIA")
  q = vieja ? q.ilike("provincia", vieja.replace(/[\\%_]/g, (c) => "\\" + c)) : q.is("provincia", null);
  const { error, count } = await q;
  return { actualizadas: count || 0, error: error ? error.message : null };
}
