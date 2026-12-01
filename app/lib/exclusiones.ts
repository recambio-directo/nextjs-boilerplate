// app/lib/exclusiones.ts
// Exclusiones del proveedor: talleres que NO deben ver sus piezas.
// Tabla exclusiones_proveedor (proveedor_id, tipo, valor). Tipos:
//   · "provincia" → nombre de provincia (se compara por el CP del taller)
//   · "cp"        → código postal exacto del taller
//   · "usuario"   → id del taller (elegido en el buscador por nombre / CIF)
//   · "cif"       → CIF/NIF: excluye todas las cuentas con ese CIF, también las futuras
//   · "cliente"   → (antiguo) email del taller; se sigue respetando
// Una sola función decide para todas las búsquedas (referencia, vehículo y asistente).
// No importa nada de servidor: vale para navegador y API.
import type { SupabaseClient } from "@supabase/supabase-js";

export type TipoExclusion = "provincia" | "cp" | "usuario" | "cif" | "cliente";

// Provincias por prefijo de CP (mismo nombre que la tabla codigos_postales)
export const PROVINCIAS: { pref: string; valor: string; etiqueta: string }[] = [
  { pref: "01", valor: "ALAVA", etiqueta: "Álava" }, { pref: "02", valor: "ALBACETE", etiqueta: "Albacete" },
  { pref: "03", valor: "ALICANTE", etiqueta: "Alicante" }, { pref: "04", valor: "ALMERIA", etiqueta: "Almería" },
  { pref: "05", valor: "AVILA", etiqueta: "Ávila" }, { pref: "06", valor: "BADAJOZ", etiqueta: "Badajoz" },
  { pref: "07", valor: "BALEARES", etiqueta: "Baleares" }, { pref: "08", valor: "BARCELONA", etiqueta: "Barcelona" },
  { pref: "09", valor: "BURGOS", etiqueta: "Burgos" }, { pref: "10", valor: "CACERES", etiqueta: "Cáceres" },
  { pref: "11", valor: "CADIZ", etiqueta: "Cádiz" }, { pref: "12", valor: "CASTELLON", etiqueta: "Castellón" },
  { pref: "13", valor: "CIUDAD-REAL", etiqueta: "Ciudad Real" }, { pref: "14", valor: "CORDOBA", etiqueta: "Córdoba" },
  { pref: "15", valor: "LA CORUÑA", etiqueta: "A Coruña" }, { pref: "16", valor: "CUENCA", etiqueta: "Cuenca" },
  { pref: "17", valor: "GERONA", etiqueta: "Girona" }, { pref: "18", valor: "GRANADA", etiqueta: "Granada" },
  { pref: "19", valor: "GUADALAJARA", etiqueta: "Guadalajara" }, { pref: "20", valor: "GUIPUZCOA", etiqueta: "Gipuzkoa" },
  { pref: "21", valor: "HUELVA", etiqueta: "Huelva" }, { pref: "22", valor: "HUESCA", etiqueta: "Huesca" },
  { pref: "23", valor: "JAEN", etiqueta: "Jaén" }, { pref: "24", valor: "LEON", etiqueta: "León" },
  { pref: "25", valor: "LERIDA", etiqueta: "Lleida" }, { pref: "26", valor: "LA RIOJA", etiqueta: "La Rioja" },
  { pref: "27", valor: "LUGO", etiqueta: "Lugo" }, { pref: "28", valor: "MADRID", etiqueta: "Madrid" },
  { pref: "29", valor: "MALAGA", etiqueta: "Málaga" }, { pref: "30", valor: "MURCIA", etiqueta: "Murcia" },
  { pref: "31", valor: "NAVARRA", etiqueta: "Navarra" }, { pref: "32", valor: "ORENSE", etiqueta: "Ourense" },
  { pref: "33", valor: "ASTURIAS", etiqueta: "Asturias" }, { pref: "34", valor: "PALENCIA", etiqueta: "Palencia" },
  { pref: "35", valor: "LAS PALMAS", etiqueta: "Las Palmas" }, { pref: "36", valor: "PONTEVEDRA", etiqueta: "Pontevedra" },
  { pref: "37", valor: "SALAMANCA", etiqueta: "Salamanca" }, { pref: "38", valor: "TENERIFE", etiqueta: "Santa Cruz de Tenerife" },
  { pref: "39", valor: "CANTABRIA", etiqueta: "Cantabria" }, { pref: "40", valor: "SEGOVIA", etiqueta: "Segovia" },
  { pref: "41", valor: "SEVILLA", etiqueta: "Sevilla" }, { pref: "42", valor: "SORIA", etiqueta: "Soria" },
  { pref: "43", valor: "TARRAGONA", etiqueta: "Tarragona" }, { pref: "44", valor: "TERUEL", etiqueta: "Teruel" },
  { pref: "45", valor: "TOLEDO", etiqueta: "Toledo" }, { pref: "46", valor: "VALENCIA", etiqueta: "Valencia" },
  { pref: "47", valor: "VALLADOLID", etiqueta: "Valladolid" }, { pref: "48", valor: "VIZCAYA", etiqueta: "Bizkaia" },
  { pref: "49", valor: "ZAMORA", etiqueta: "Zamora" }, { pref: "50", valor: "ZARAGOZA", etiqueta: "Zaragoza" },
  { pref: "51", valor: "CEUTA", etiqueta: "Ceuta" }, { pref: "52", valor: "MELILLA", etiqueta: "Melilla" },
];

// Otros nombres con los que aparece una provincia (catalán, gallego, euskera, sin tilde…)
const ALIAS: Record<string, string> = {
  GIRONA: "GERONA", LLEIDA: "LERIDA", OURENSE: "ORENSE", "A CORUNA": "LA CORUNA", CORUNA: "LA CORUNA",
  "LA CORUNA": "LA CORUNA", ARABA: "ALAVA", "ARABA ALAVA": "ALAVA", "ALAVA ARABA": "ALAVA",
  GIPUZKOA: "GUIPUZCOA", BIZKAIA: "VIZCAYA", "ILLES BALEARS": "BALEARES", "ISLAS BALEARES": "BALEARES",
  "BALEARS": "BALEARES", "SANTA CRUZ DE TENERIFE": "TENERIFE", "S C TENERIFE": "TENERIFE",
  CASTELLO: "CASTELLON", "CASTELLON DE LA PLANA": "CASTELLON", ALACANT: "ALICANTE", "VALENCIA VALENCIA": "VALENCIA",
  RIOJA: "LA RIOJA", "GRAN CANARIA": "LAS PALMAS", "PALMAS LAS": "LAS PALMAS", "CORUNA A": "LA CORUNA",
};

/** Nombre de provincia comparable: mayúsculas, sin tildes ni signos, con alias resueltos. */
export function canonProvincia(v: unknown): string {
  const s = String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toUpperCase().replace(/[^A-Z ]+/g, " ").replace(/\s+/g, " ").trim();
  return ALIAS[s] || s;
}

/** Provincia de la lista a partir de un texto (nombre o alias). null si no es una provincia. */
export function buscarProvincia(v: unknown) {
  const c = canonProvincia(v);
  if (!c) return null;
  return PROVINCIAS.find(p => canonProvincia(p.valor) === c || canonProvincia(p.etiqueta) === c) || null;
}

/** Provincia por el código postal (los 2 primeros dígitos). */
export function provinciaDeCP(cp: unknown) {
  const d = String(cp ?? "").replace(/\D/g, "");
  return d.length === 5 ? PROVINCIAS.find(p => p.pref === d.slice(0, 2)) || null : null;
}

/** CIF/NIF comparable: sin espacios, guiones ni puntos, en mayúsculas. */
export function normalizarCIF(v: unknown): string {
  return String(v ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** ¿Parece un CIF/NIF/NIE español? (formato, no se comprueba la letra de control) */
export function pareceCIF(v: unknown): boolean {
  return /^([A-HJ-NP-SUVW]\d{7}[0-9A-J]|\d{8}[A-Z]|[XYZ]\d{7}[A-Z])$/.test(normalizarCIF(v));
}

export type TallerExclusion = { id?: string | null; email?: string | null; codigo_postal?: string | null; provincia?: string | null; cif?: string | null };
export type FilaExclusion = { proveedor_id: string; tipo: string; valor: string };

/** ¿Esta exclusión se aplica a este taller? */
export function aplicaExclusion(e: FilaExclusion, t: TallerExclusion): boolean {
  const valor = String(e.valor ?? "").trim();
  if (!valor) return false;
  switch (e.tipo) {
    case "cp": {
      const cp = String(t.codigo_postal ?? "").replace(/\D/g, "");
      return cp.length === 5 && cp === valor.replace(/\D/g, "");
    }
    case "provincia": {
      const exc = buscarProvincia(valor);
      if (!exc) return false; // valor que no es una provincia: no se aplica
      const delCP = provinciaDeCP(t.codigo_postal);
      if (delCP) return delCP.pref === exc.pref;
      const delPerfil = buscarProvincia(t.provincia);
      return !!delPerfil && delPerfil.pref === exc.pref;
    }
    case "usuario":
      return !!t.id && t.id === valor;
    case "cif": {
      const cif = normalizarCIF(t.cif);
      return !!cif && cif === normalizarCIF(valor);
    }
    case "cliente":
      return !!t.email && String(t.email).trim().toLowerCase() === valor.toLowerCase();
    default:
      return false;
  }
}

/**
 * Proveedores que excluyen a este taller. Usar con cliente de servidor (service role).
 * Solo trae de la base de datos las filas que pueden afectarle (no toda la tabla).
 */
export async function proveedoresExcluidosPara(sb: SupabaseClient, taller: TallerExclusion): Promise<string[]> {
  const cp = String(taller.codigo_postal ?? "").replace(/\D/g, "");
  const id = String(taller.id ?? "");
  const condiciones = ["tipo.in.(provincia,cif,cliente)"];
  if (cp.length === 5) condiciones.push(`and(tipo.eq.cp,valor.eq.${cp})`);
  if (/^[0-9a-f-]{36}$/i.test(id)) condiciones.push(`and(tipo.eq.usuario,valor.eq.${id})`);
  const { data, error } = await sb.from("exclusiones_proveedor").select("proveedor_id, tipo, valor").or(condiciones.join(",")).limit(10000);
  if (error) { console.error("[exclusiones] Error leyendo exclusiones", error.message); return []; }
  const ids = new Set<string>();
  for (const e of (data || []) as FilaExclusion[]) {
    if (e.proveedor_id && e.proveedor_id !== id && aplicaExclusion(e, taller)) ids.add(e.proveedor_id);
  }
  return Array.from(ids);
}

/** Igual que la anterior, cargando el perfil del taller por su id. */
export async function proveedoresExcluidosParaUsuario(sb: SupabaseClient, userId: string | null | undefined): Promise<string[]> {
  if (!userId) return [];
  const { data: perfil } = await sb.from("usuarios").select("id, email, codigo_postal, provincia, cif").eq("id", userId).maybeSingle();
  if (!perfil) return [];
  return proveedoresExcluidosPara(sb, perfil);
}
