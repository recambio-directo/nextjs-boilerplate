import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { buscarEquivalenciasIPDA } from "../../lib/ipda";
import { quienLlama } from "@/app/lib/seguridad";
import { proveedoresExcluidosPara, proveedoresExcluidosParaUsuario } from "@/app/lib/exclusiones";

const IPDA_BASE = "https://rgranvia-backend.isicondal.com/public/api/v1";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// ============================================================
// TIPOS
// ============================================================
interface PiezaPublicada {
  id: string;
  proveedor_id: string;
  referencia: string;
  tipo: "OEM" | "IAM";
  precio: number;
  [key: string]: any;
}

// ============================================================
// HELPERS
// ============================================================

function normalizar(referencia: string): string {
  return referencia.toUpperCase().replace(/[\s\-_./]/g, "");
}

// ---------- CRUCES LOCALES (tabla cruces_referencias) ----------

async function buscarCrucesLocales(
  referenciaNormalizada: string
): Promise<{ articulo_no: string; marca: string }[]> {
  const [{ data: data1 }, { data: data2 }] = await Promise.all([
    supabase
      .from("cruces_referencias")
      .select("marca_iam, referencia_iam")
      .eq("referencia_oem_norm", referenciaNormalizada)
      .limit(500),
    supabase
      .from("cruces_referencias")
      .select("marca_oem, referencia_oem")
      .eq("referencia_iam_norm", referenciaNormalizada)
      .limit(500),
  ]);
  const resultados: { articulo_no: string; marca: string }[] = [];
  if (data1)
    for (const d of data1)
      resultados.push({ articulo_no: d.referencia_iam, marca: d.marca_iam });
  if (data2)
    for (const d of data2)
      resultados.push({ articulo_no: d.referencia_oem, marca: d.marca_oem });
  const vistos = new Set<string>();
  return resultados.filter((r) => {
    const k = `${normalizar(r.marca)}|${normalizar(r.articulo_no)}`;
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
}

// ---------- BÚSQUEDA EN PIEZAS PUBLICADAS ----------

async function buscarEnPiezasPublicadas(
  referencias: string[],
  tipo: "OEM" | "IAM",
  proveedoresExcluidos: string[] = []
): Promise<PiezaPublicada[]> {
  if (referencias.length === 0) return [];
  const referenciasNormalizadas = referencias.map(normalizar);
  let query = supabase
    .from("piezas_publicadas")
    .select("*")
    .in("referencia_normalizada", referenciasNormalizadas)
    .eq("tipo", tipo)
    .order("precio", { ascending: true });
  if (proveedoresExcluidos.length > 0) {
    query = query.not(
      "proveedor_id",
      "in",
      `(${proveedoresExcluidos.join(",")})`
    );
  }
  const { data, error } = await query;
  if (error) {
    console.error("Error buscando en piezas_publicadas:", error);
    return [];
  }
  return data as PiezaPublicada[];
}

async function buscarStockIAM(
  equivalencias: { articulo_no: string; marca: string }[],
  proveedoresExcluidos: string[] = []
): Promise<PiezaPublicada[]> {
  if (equivalencias.length === 0) return [];
  const referenciasNormalizadas = Array.from(
    new Set(equivalencias.map((e) => normalizar(e.articulo_no)))
  );
  let query = supabase
    .from("piezas_publicadas")
    .select("*")
    .in("referencia_normalizada", referenciasNormalizadas)
    .eq("tipo", "IAM")
    .order("precio", { ascending: true });
  if (proveedoresExcluidos.length > 0) {
    query = query.not(
      "proveedor_id",
      "in",
      `(${proveedoresExcluidos.join(",")})`
    );
  }
  const { data, error } = await query;
  if (error) {
    console.error("Error buscando stock IAM:", error);
    return [];
  }
  const piezas = (data as PiezaPublicada[]) || [];
  // Filtrar por referencia Y marca para evitar cruzar piezas distintas
  // que coinciden en número de referencia pero son de marcas diferentes
  // Ej: FISPA 110025 (filtro) vs AMC 110025 (soporte de goma)
  return piezas.filter((pieza) => {
    const refPieza = normalizar(pieza.referencia);
    const marcaPieza = (pieza.marca || "").toUpperCase();
    const tokensPieza = marcaPieza.split(/[\s\-_./()]+/).filter((t: string) => t.length >= 3);
    const marcaPiezaNorm = normalizar(pieza.marca || "");
    return equivalencias.some((eq) => {
      if (normalizar(eq.articulo_no) !== refPieza) return false;
      // Comprobar que la marca también coincide
      const marcaEqNorm = normalizar(eq.marca);
      // Coincidencia directa
      if (marcaEqNorm.includes(marcaPiezaNorm) || marcaPiezaNorm.includes(marcaEqNorm)) return true;
      // Coincidencia por tokens
      const tokensEq = (eq.marca || "").toUpperCase().split(/[\s\-_./()]+/).filter((t: string) => t.length >= 3);
      return tokensPieza.some((p: string) => tokensEq.some((q: string) => p.includes(q) || q.includes(p)));
    });
  });
}

// ============================================================
// HANDLER PRINCIPAL
// ============================================================
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const referenciaOriginal = searchParams.get("referencia")?.trim();
  const exactMode = searchParams.get("exact") === "1";

  if (!referenciaOriginal) {
    return NextResponse.json(
      { error: "Falta el parámetro 'referencia'" },
      { status: 400 }
    );
  }

  const referenciaBuscada = normalizar(referenciaOriginal);

  // -----------------------------------------------------------
  // PASO 1: ¿Esta referencia existe en piezas_publicadas?
  // -----------------------------------------------------------
  const { data: coincidenciaDirecta } = await supabase
    .from("piezas_publicadas")
    .select("tipo")
    .eq("referencia_normalizada", referenciaBuscada)
    .limit(1)
    .maybeSingle();

  // -----------------------------------------------------------
  // OBTENER EXCLUSIONES
  // -----------------------------------------------------------
  // El taller es quien hace la búsqueda (sesión verificada por proxy.ts).
  // Se aplican todas sus exclusiones: provincia, CP, taller, CIF y email.
  const cpCliente = searchParams.get("cp") || "";
  const emailCliente = searchParams.get("email") || "";
  const { userId } = quienLlama(request);
  let proveedoresExcluidos: string[] = [];
  if (userId) {
    proveedoresExcluidos = await proveedoresExcluidosParaUsuario(supabase, userId);
  } else if (cpCliente || emailCliente) {
    proveedoresExcluidos = await proveedoresExcluidosPara(supabase, { codigo_postal: cpCliente, email: emailCliente });
  }

  // -----------------------------------------------------------
  // PASO 2: Stock OEM directo
  // -----------------------------------------------------------
  const stockOEM = await buscarEnPiezasPublicadas(
    [referenciaBuscada],
    "OEM",
    proveedoresExcluidos
  );

  // -----------------------------------------------------------
  // PASO 3: Equivalencias IAM
  //
  // Se ejecutan en PARALELO las dos fuentes:
  //   1. IPDA (TecDoc) — tipoBusqueda=loadByReferencia con equivalencias
  //   2. Cruces locales (tabla cruces_referencias, 1,5M+ registros)
  //
  // Después se hace MERGE + DEDUPLICACIÓN de ambas fuentes.
  // -----------------------------------------------------------
  let equivalenciasIAM: {
    articulo_no: string;
    marca: string;
    descripcion: string;
    grafico: string;
    graficoLogo: string;
  }[] = [];

  if (exactMode) {
    // Modo exacto: no buscar cruces ni equivalencias
  } else {
    // ---- PARALELO: IPDA (TecDoc) + Cruces locales (Supabase) ----
    const [resultadosIPDA, crucesLocales] = await Promise.all([
      buscarEquivalenciasIPDA(referenciaOriginal),
      buscarCrucesLocales(referenciaBuscada),
    ]);

    // Resultados de IPDA (TecDoc) — tienen descripcion, marca e imágenes de TecDoc
    const desdeIPDA: typeof equivalenciasIAM = resultadosIPDA.map((r) => ({
      articulo_no: r.referencia,
      marca: r.marca,
      descripcion: r.descripcion || r.nombre,
      grafico: r.grafico || "",
      graficoLogo: r.graficoLogo || "",
    }));

    // Resultados de cruces locales
    const desdeLocales: typeof equivalenciasIAM = crucesLocales.map((c) => ({
      articulo_no: c.articulo_no,
      marca: c.marca,
      descripcion: "",
      grafico: "",
      graficoLogo: "",
    }));

    // ---- MERGE + DEDUPLICACIÓN ----
    // Prioridad: IPDA primero porque tiene descripcion de TecDoc
    const vistos = new Set<string>();
    const merged: typeof equivalenciasIAM = [];

    // Primero IPDA (tiene descripcion)
    for (const eq of desdeIPDA) {
      const clave = `${normalizar(eq.marca)}|${normalizar(eq.articulo_no)}`;
      if (!vistos.has(clave)) {
        vistos.add(clave);
        merged.push(eq);
      }
    }
    // Luego locales (solo los que no estén ya)
    for (const eq of desdeLocales) {
      const clave = `${normalizar(eq.marca)}|${normalizar(eq.articulo_no)}`;
      if (!vistos.has(clave)) {
        vistos.add(clave);
        merged.push(eq);
      }
    }

    equivalenciasIAM = merged;
  }

  // -----------------------------------------------------------
  // PASO 4: Buscar stock IAM real en piezas_publicadas
  // -----------------------------------------------------------
  const stockIAMPorEquivalencia = await buscarStockIAM(
    equivalenciasIAM.map((e) => ({
      articulo_no: e.articulo_no,
      marca: e.marca,
    })),
    proveedoresExcluidos
  );

  const stockIAMDirecto = await buscarEnPiezasPublicadas(
    [referenciaBuscada],
    "IAM",
    proveedoresExcluidos
  );

  const idsYaIncluidos = new Set(stockIAMPorEquivalencia.map((p) => p.id));
  const stockIAM = [
    ...stockIAMPorEquivalencia,
    ...stockIAMDirecto.filter((p) => !idsYaIncluidos.has(p.id)),
  ].sort((a, b) => a.precio - b.precio);

  const stockIAMEnriquecido = stockIAM.map((pieza) => {
    const marcaPiezaNorm = normalizar(pieza.marca || "");
    // Extraer tokens ANTES de quitar separadores para comparar partes individuales
    // Ej: "MAN-MANN" → ["MAN","MANN"], "PURFLUX" → ["PURFLUX"]
    const tokensPieza = (pieza.marca || "").toUpperCase().split(/[\s\-_./()]+/).filter((t: string) => t.length >= 3);
    const infoEquivalencia = equivalenciasIAM.find((e) => {
      const refCoincide =
        normalizar(e.articulo_no) === normalizar(pieza.referencia);
      if (!refCoincide) return false;
      const marcaEqNorm = normalizar(e.marca);
      // Coincidencia directa normalizada (una contiene a la otra)
      if (marcaEqNorm.includes(marcaPiezaNorm) || marcaPiezaNorm.includes(marcaEqNorm)) return true;
      // Coincidencia por tokens: extraer partes de ambas marcas y buscar
      // si algún token de 3+ chars de una aparece como substring en alguno de la otra
      // Ej: "MAN-MANN" tokens ["MAN","MANN"] vs "MANN-FILTER" tokens ["MANN","FILTER"] → "MANN" coincide
      // Ej: "PUR-PURFL" tokens ["PUR","PURFL"] vs "PURFLUX" tokens ["PURFLUX"] → "PURFL" está en "PURFLUX"
      const tokensEq = (e.marca || "").toUpperCase().split(/[\s\-_./()]+/).filter((t: string) => t.length >= 3);
      return tokensPieza.some((p: string) => tokensEq.some((q: string) => p.includes(q) || q.includes(p)));
    });
    // Sin fallback por referencia sola: mejor sin foto que foto equivocada
    const infoFinal = infoEquivalencia || null;
    // Construir URLs de imágenes desde los tokens de IPDA
    const imagenes: string[] = [];
    if (infoFinal?.grafico) {
      imagenes.push(`/api/tecdoc-img?img=${encodeURIComponent(infoFinal.grafico)}`);
    }
    if (infoFinal?.graficoLogo) {
      imagenes.push(`/api/tecdoc-img?img=${encodeURIComponent(infoFinal.graficoLogo)}`);
    }

    return {
      ...pieza,
      marca_iam: infoFinal?.marca || null,
      descripcion_iam: infoFinal?.descripcion || null,
      imagenes_tecdoc: imagenes.length > 0 ? imagenes : null,
    };
  });

  // -----------------------------------------------------------
  // PASO 5: Añadir población de cada proveedor
  // -----------------------------------------------------------
  const todosProveedores = Array.from(
    new Set([...stockOEM, ...stockIAMEnriquecido].map((p) => p.proveedor_id))
  );
  const poblacionMap: Record<string, string> = {};
  if (todosProveedores.length > 0) {
    const { data: perfiles } = await supabase
      .from("usuarios")
      .select("id, ciudad")
      .in("id", todosProveedores);
    if (perfiles) {
      for (const p of perfiles) {
        if (p.ciudad) poblacionMap[p.id] = p.ciudad;
      }
    }
  }
  const conPoblacion = (pieza: any) => ({
    ...pieza,
    poblacion: poblacionMap[pieza.proveedor_id] || null,
  });

  // -----------------------------------------------------------
  // RESPUESTA FINAL
  // -----------------------------------------------------------
  return NextResponse.json({
    referencia_buscada: referenciaOriginal,
    referencia_normalizada: referenciaBuscada,
    tipo_detectado: coincidenciaDirecta?.tipo || null,
    stock_oem: {
      total: stockOEM.length,
      proveedores: stockOEM.map(conPoblacion),
    },
    stock_iam: {
      total: stockIAMEnriquecido.length,
      proveedores: stockIAMEnriquecido.map(conPoblacion),
    },
  });
}
