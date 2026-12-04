import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { buscarEquivalenciasIPDAConEstado } from "../../lib/ipda";
import { quienLlama } from "@/app/lib/seguridad";
import { proveedoresExcluidosPara, proveedoresExcluidosParaUsuario } from "@/app/lib/exclusiones";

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
  marca?: string;
  nombre?: string;
  descripcion?: string;
  [key: string]: any;
}

interface Equivalencia {
  articulo_no: string;
  marca: string;
  nombre: string;       // nombre TecDoc del tipo de pieza ("Filtro de aceite")
  descripcion: string;
  grafico: string;
  graficoLogo: string;
  origen: "tecdoc" | "local";
  fuente: "tecdoc_oe" | "tecdoc_todas" | "local";
  encontradoPor: string;   // número por el que TecDoc ha hecho el cruce
}

// ============================================================
// NORMALIZACIÓN
// Igual que el trigger normalizar_referencia_pieza() de piezas_publicadas y que
// referencia_*_norm de cruces_referencias: solo letras y números, en mayúsculas.
// ============================================================
function normalizar(referencia: string): string {
  return (referencia || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

// ============================================================
// COMPARACIÓN DE MARCAS (misma lógica que /api/vehiculo/piezas)
// Los proveedores escriben la marca a su manera: "BOS-BOSCH", "MAN-MANN",
// "PUR-PURFL", "MECAFILTER (FILTROS)"... y TecDoc la llama "BOSCH",
// "MANN-FILTER", "PURFLUX", "MECAFILTER".
// ============================================================
const PALABRAS_GENERICAS = new Set([
  "FILTER", "FILTERS", "FILTRO", "FILTROS", "PARTS", "AUTO", "AUTOMOTIVE", "FRENOS", "CAUCHO",
  "ESPEJOS", "ILUMINACION", "INDUSTRIAL", "SERVICIO", "HERRAMIENTA", "HERRAMIENTAS", "ESPANA",
  "ESPAA", "ROTULAS", "BIELETAS", "AMORTIGUADORES", "GROUP", "GMBH", "NEW", "REMAND", "ORIGINAL",
  "OEM", "THE", "AND", "RECAMBIOS", "TURBO", "ELECTRO", "SPAIN", "IBERICA", "SA", "SL", "SPA", "CO",
]);

const ALIAS_MARCAS: Record<string, string> = {
  KAYABA: "KYB",
  CONTITECH: "CONTINENTAL",
  SWAGFEBI: "SWAG",
  REINZ: "VICTORREINZ",
  MEATDORIA: "MEAT",
};

function soloAlfanum(s: string): string {
  return (s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function clavesMarca(marca: string): string[] {
  const limpia = (marca || "")
    .toUpperCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/\(.*?\)/g, " ")
    .replace(/&/g, " ");
  const claves = new Set<string>();
  const add = (k: string, minLen: number) => {
    const n = soloAlfanum(k);
    if (n.length < minLen || PALABRAS_GENERICAS.has(n)) return;
    claves.add(ALIAS_MARCAS[n] || n);
  };

  const entera = soloAlfanum(limpia);
  if (ALIAS_MARCAS[entera]) return [ALIAS_MARCAS[entera]];

  add(limpia, 2);

  let partes = limpia.split("-").map((p) => p.trim()).filter(Boolean);
  if (partes.length >= 2) {
    const cod = soloAlfanum(partes[0]);
    const resto = soloAlfanum(partes[1].split(/\s+/)[0] || "");
    if (cod.length <= 4 && resto.startsWith(cod)) partes = partes.slice(1);
  }
  for (const parte of partes) {
    add(parte, 2);
    for (const palabra of parte.split(/\s+/)) add(palabra, 3);
  }
  return Array.from(claves);
}

// ¿Son la misma marca? Si alguna de las dos está vacía, NO (no se puede comprobar).
function mismaMarca(a: string, b: string): boolean {
  const ka = clavesMarca(a);
  const kb = clavesMarca(b);
  if (ka.length === 0 || kb.length === 0) return false;
  for (const x of ka) {
    for (const y of kb) {
      if (x === y) return true;
      const [corta, larga] = x.length <= y.length ? [x, y] : [y, x];
      if (corta.length >= 5 && larga.startsWith(corta)) return true;
    }
  }
  return false;
}

// ============================================================
// FABRICANTES DE VEHÍCULO
// En cruces_referencias la columna "OEM" mezcla números de fabricante de coche con
// números de otras marcas de recambio (FISPA, CIFAM, METELLI...). Para buscar por
// referencia original solo valen los cruces cuyo "OEM" es un fabricante de vehículo
// (o "OEM" genérico de los Excel importados).
// ============================================================
const GRUPOS_FABRICANTE: Record<string, string> = {
  VAG: "VAG", VW: "VAG", VOLKSWAGEN: "VAG", AUDI: "VAG", SEAT: "VAG", SKODA: "VAG", CUPRA: "VAG", PORSCHE: "PORSCHE",
  PSA: "PSA", PEUGEOT: "PSA", CITROEN: "PSA", DS: "PSA", STELLANTIS: "PSA",
  RENAULT: "RENAULT", DACIA: "RENAULT", ALPINE: "RENAULT",
  GM: "GM", OPEL: "GM", VAUXHALL: "GM", CHEVROLET: "GM", DAEWOO: "GM", CADILLAC: "GM", SAAB: "SAAB",
  FORD: "FORD",
  FIAT: "FIAT", ALFAROMEO: "FIAT", ALFA: "FIAT", LANCIA: "FIAT", ABARTH: "FIAT",
  BMW: "BMW", MINI: "BMW",
  MERCEDES: "MERCEDES", MERCEDESBENZ: "MERCEDES", SMART: "MERCEDES",
  LANDROVER: "ROVER", ROVER: "ROVER", MG: "ROVER", JAGUAR: "JAGUAR",
  TOYOTA: "TOYOTA", LEXUS: "TOYOTA", DAIHATSU: "TOYOTA",
  NISSAN: "NISSAN", INFINITI: "NISSAN",
  HONDA: "HONDA", MAZDA: "MAZDA", MITSUBISHI: "MITSUBISHI", SUBARU: "SUBARU", SUZUKI: "SUZUKI", ISUZU: "ISUZU",
  HYUNDAI: "HYUNDAI", KIA: "HYUNDAI", SSANGYONG: "SSANGYONG", KGMOBILITY: "SSANGYONG",
  VOLVO: "VOLVO", CHRYSLER: "CHRYSLER", JEEP: "CHRYSLER", DODGE: "CHRYSLER",
  TESLA: "TESLA", LADA: "LADA", TATA: "TATA", IVECO: "IVECO", MAN: "MAN", DAF: "DAF", SCANIA: "SCANIA",
};

function esFabricanteVehiculo(marca: string): boolean {
  const entera = soloAlfanum(marca);
  if (entera === "OEM" || GRUPOS_FABRICANTE[entera]) return true;
  return clavesMarca(marca).some((k) => !!GRUPOS_FABRICANTE[k]);
}

// ============================================================
// TIPO DE PIEZA (solo para DESCARTAR cruces claramente de otro tipo)
// Si alguno de los dos textos no se reconoce, no se descarta nada.
// ============================================================
const FAMILIAS_PIEZA: [string, RegExp][] = [
  ["PASTILLA", /PASTILL|PLAQUETA|\bPLQ\b|J\.\s?PLQ|BRAKE PAD/],
  ["DISCO_FRENO", /\bDISCOS?\b(?!.*EMBRAG)|\bDISCO FRN/],
  ["ZAPATA", /ZAPATA|TAMBOR|MORDAZA/],
  ["PINZA", /PINZA|ESTRIBO|CALIPER/],
  ["AMORTIGUADOR", /AMORTIG|\bAMORT\b|SHOCK ABS/],
  ["MUELLE", /MUELLE|RESORTE|BALLESTA/],
  ["FILTRO_ACEITE", /FILTRO.{0,15}ACEITE|OIL FILTER/],
  ["FILTRO_AIRE", /FILTRO.{0,15}AIRE(?!.{0,20}HABIT)|AIR FILTER/],
  ["FILTRO_HABITACULO", /HABIT|POLEN|CABIN|CHARBON|CARBON ACTIV/],
  ["FILTRO_COMBUSTIBLE", /COMBUST|GASOIL|GAS OIL|DIESEL|GASOLINA|FUEL/],
  ["ROTULA", /ROTUL/],
  ["BRAZO", /BRAZO|TRAPECIO|HORQUILLA|TIRANTE/],
  ["BIELETA", /BIELETA|TIRANTE/],
  ["SILENTBLOCK", /SILENT|CASQUILLO|COJINETE BRAZO/],
  ["TERMOSTATO", /TERMOSTAT/],
  ["SENSOR", /SENSOR|SONDA|TERMISTOR|CAPTADOR|TRANSMISOR|INTERRUPTOR/],
  ["ALTERNADOR", /ALTERNAD|DINAMO|REGULADOR|GENERATORREGLER/],
  ["ARRANQUE", /ARRANQUE|\bARRANQ|STARTER/],
  ["EMBRAGUE", /EMBRAG|CLUTCH|VOLANTE BIMASA|COJINETE DE EMPUJE/],
  ["CORREA", /CORREA|PK AUTO|POLI.?V|ACANALADA|DISTRIBUC|CADENA/],
  ["RODILLO", /RODILLO|TENSOR|POLEA|\bGUIA\b/],
  ["BOMBA_AGUA", /BOMBA.{0,10}AGUA(?!.{0,15}LAVAD)|WATER PUMP/],
  ["LAVAPARABRISAS", /LAVAD|LAVAPARAB|LIMPIA ?PARABRISAS|LAVAVETRO|LAVAFAROS/],
  ["RADIADOR", /RADIADOR|INTERCOOLER|CONDENSADOR|INTERCAMBIADOR/],
  ["BUJIA", /BUJIA|CALENTADOR|PRECALENT|ESPIGA/],
  ["ILUMINACION", /PILOTO|FARO|LAMPARA|XENON|BOMBILLA|INTERMITENTE|ILUMINAC/],
  ["ELEVALUNAS", /ELEVALUNAS/],
  ["CERRADURA", /ANTIRROBO|CERRADURA|BOMBIN DE PUERTA/],
  ["ESPEJO", /ESPEJO|RETROVISOR/],
  ["ESCOBILLA", /ESCOBILLA|LIMPIAPARAB|LIMPIA/],
  ["JUNTA", /JUNTA|RETEN|ANILLO|ESTANQUEIDAD|TORICA/],
  ["BATERIA", /BATERIA/],
  ["RODAMIENTO", /RODAMIENTO|COJINETE DE RUEDA|BUJE|KIT RUEDA/],
  ["INYECTOR", /INYECTOR/],
  ["VALVULA", /VALVULA|EGR/],
  ["TURBO", /TURBO/],
  ["SOPORTE", /\bSOPORTE|\bTACO\b/],
  ["TAPON", /TAPON/],
  ["HERRAMIENTA", /HERRAMIENTA|LLAVE DE/],
];

function familiasPieza(texto: string): Set<string> {
  const t = (texto || "").toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const out = new Set<string>();
  for (const [fam, re] of FAMILIAS_PIEZA) if (re.test(t)) out.add(fam);
  return out;
}

function tipoCompatible(textoTecdoc: string, textoPublicado: string): boolean {
  const a = familiasPieza(textoTecdoc);
  const b = familiasPieza(textoPublicado);
  if (a.size === 0 || b.size === 0) return true;
  for (const f of Array.from(a)) if (b.has(f)) return true;
  return false;
}

// ¿Esta pieza publicada ES esta equivalencia? Tienen que coincidir la referencia
// Y la marca. Una pieza con el mismo número pero otra marca (o sin marca) NO vale.
function piezaEsEquivalencia(pieza: PiezaPublicada, eq: Equivalencia): boolean {
  const refPieza = normalizar(pieza.referencia);
  if (refPieza !== normalizar(eq.articulo_no)) return false;
  if (!mismaMarca(pieza.marca || "", eq.marca)) return false;
  const textoPieza = `${pieza.nombre || ""} ${pieza.descripcion || ""}`;
  return tipoCompatible(eq.nombre || eq.descripcion, textoPieza);
}

// ============================================================
// CRUCES LOCALES (tabla cruces_referencias)
// ============================================================
async function buscarCrucesLocales(
  referenciaNormalizada: string
): Promise<{
  comoOriginal: { articulo_no: string; marca: string }[];   // buscado como OEM → recambios equivalentes
  comoRecambio: { articulo_no: string; marca: string }[];   // buscado como recambio → su columna "OEM"
}> {
  const [{ data: data1 }, { data: data2 }] = await Promise.all([
    supabase
      .from("cruces_referencias")
      .select("marca_iam, referencia_iam, marca_oem")
      .eq("referencia_oem_norm", referenciaNormalizada)
      .limit(2000),
    supabase
      .from("cruces_referencias")
      .select("marca_oem, referencia_oem")
      .eq("referencia_iam_norm", referenciaNormalizada)
      .limit(2000),
  ]);
  const unicos = (lista: { articulo_no: string; marca: string }[]) => {
    const vistos = new Set<string>();
    return lista.filter((r) => {
      const k = `${soloAlfanum(r.marca)}|${normalizar(r.articulo_no)}`;
      if (vistos.has(k)) return false;
      vistos.add(k);
      return true;
    });
  };
  // Como original: solo filas cuyo "OEM" es de un fabricante de coche
  const comoOriginal = (data1 || [])
    .filter((d) => esFabricanteVehiculo(d.marca_oem || ""))
    .map((d) => ({ articulo_no: d.referencia_iam, marca: d.marca_iam }));
  const comoRecambio = (data2 || []).map((d) => ({ articulo_no: d.referencia_oem, marca: d.marca_oem }));
  return { comoOriginal: unicos(comoOriginal), comoRecambio: unicos(comoRecambio) };
}

// ============================================================
// BÚSQUEDA EN PIEZAS PUBLICADAS
// ============================================================
async function buscarEnPiezasPublicadas(
  referenciasNormalizadas: string[],
  tipo: "OEM" | "IAM",
  proveedoresExcluidos: string[] = []
): Promise<PiezaPublicada[]> {
  const refs = Array.from(new Set(referenciasNormalizadas.filter(Boolean)));
  if (refs.length === 0) return [];

  // Por bloques para no pasar URLs enormes a Supabase
  const TAM = 300;
  let todas: PiezaPublicada[] = [];
  for (let i = 0; i < refs.length; i += TAM) {
    let query = supabase
      .from("piezas_publicadas")
      .select("*")
      .in("referencia_normalizada", refs.slice(i, i + TAM))
      .eq("tipo", tipo);
    if (proveedoresExcluidos.length > 0) {
      query = query.not("proveedor_id", "in", `(${proveedoresExcluidos.join(",")})`);
    }
    const { data, error } = await query;
    if (error) {
      console.error(`Error buscando ${tipo} en piezas_publicadas:`, error);
      continue;
    }
    todas = todas.concat((data as PiezaPublicada[]) || []);
  }
  return todas.sort((a, b) => a.precio - b.precio);
}

// ============================================================
// HANDLER PRINCIPAL
// ============================================================
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const referenciaOriginal = searchParams.get("referencia")?.trim();
  const exactMode = searchParams.get("exact") === "1";

  if (!referenciaOriginal) {
    return NextResponse.json({ error: "Falta el parámetro 'referencia'" }, { status: 400 });
  }

  const referenciaBuscada = normalizar(referenciaOriginal);
  if (!referenciaBuscada) {
    return NextResponse.json({ error: "Referencia no válida" }, { status: 400 });
  }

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
  // EXCLUSIONES del taller que busca (sesión verificada por proxy.ts)
  // -----------------------------------------------------------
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
  const stockOEM = await buscarEnPiezasPublicadas([referenciaBuscada], "OEM", proveedoresExcluidos);

  // -----------------------------------------------------------
  // PASO 3: Equivalencias (TecDoc vía IPDA + cruces locales, en paralelo)
  // -----------------------------------------------------------
  let equivalencias: Equivalencia[] = [];
  let tecdocError: string | null = null;
  let busquedaTecdoc: "OE" | "todas" | null = null;

  if (!exactMode) {
    // El taller busca normalmente una referencia ORIGINAL. Se pregunta a TecDoc
    // como original (OE) y en "Todas" a la vez:
    //  · Si existe como original → equivalencias de la búsqueda OE (110025 da sus
    //    piezas de freno, no los filtros/amortiguadores de recambio con ese número),
    //    más el artículo que tenga EXACTAMENTE ese número (p. ej. MANN HU 716/2 x).
    //  · Si no existe como original (el taller ha escrito una referencia de
    //    recambio) → se usa la búsqueda "Todas".
    const [ipdaOE, ipdaTodas, crucesLocales] = await Promise.all([
      buscarEquivalenciasIPDAConEstado(referenciaOriginal, "OE"),
      buscarEquivalenciasIPDAConEstado(referenciaOriginal, ""),
      buscarCrucesLocales(referenciaBuscada),
    ]);
    let itemsIpda: (typeof ipdaOE.items[number] & { fuente: "tecdoc_oe" | "tecdoc_todas" })[];
    if (ipdaOE.items.length > 0) {
      busquedaTecdoc = "OE";
      itemsIpda = [
        ...ipdaOE.items.map((r) => ({ ...r, fuente: "tecdoc_oe" as const })),
        ...ipdaTodas.items.filter((r) => r.equiv === 0).map((r) => ({ ...r, fuente: "tecdoc_todas" as const })),
      ];
    } else {
      busquedaTecdoc = "todas";
      itemsIpda = ipdaTodas.items.map((r) => ({ ...r, fuente: "tecdoc_todas" as const }));
    }
    tecdocError = ipdaOE.error && ipdaTodas.error ? ipdaTodas.error : null;

    const vistos = new Set<string>();
    const add = (eq: Equivalencia) => {
      const clave = `${soloAlfanum(eq.marca)}|${normalizar(eq.articulo_no)}`;
      if (!normalizar(eq.articulo_no) || vistos.has(clave)) return;
      vistos.add(clave);
      equivalencias.push(eq);
    };

    // Primero TecDoc (trae nombre, descripción e imágenes)
    for (const r of itemsIpda) {
      add({
        articulo_no: r.referencia,
        marca: r.marca,
        nombre: r.nombre || "",
        descripcion: r.descripcion || r.nombre || "",
        grafico: r.grafico || "",
        graficoLogo: r.graficoLogo || "",
        origen: "tecdoc",
        fuente: r.fuente,
        encontradoPor: r.encontradoPor || "",
      });
    }
    // Después los cruces locales que no estén ya. Si la referencia existe como
    // original, solo se usan los cruces "como original"; los de "como recambio"
    // (la columna OEM de otra marca de recambio con ese número) solo cuando no.
    const locales =
      busquedaTecdoc === "OE"
        ? crucesLocales.comoOriginal
        : [...crucesLocales.comoOriginal, ...crucesLocales.comoRecambio];
    for (const c of locales) {
      add({
        articulo_no: c.articulo_no,
        marca: c.marca,
        nombre: "",
        descripcion: "",
        grafico: "",
        graficoLogo: "",
        origen: "local",
        fuente: "local",
        encontradoPor: "",
      });
    }
  }

  // -----------------------------------------------------------
  // PASO 4: Stock IAM real
  // Solo se muestran piezas que TecDoc (o los cruces locales) dan como
  // equivalentes, con MISMA REFERENCIA + MISMA MARCA (+ tipo de pieza
  // compatible). Una pieza con el mismo número pero de otra marca no aparece.
  // En modo exacto no hay equivalencias, así que no se muestra IAM.
  // -----------------------------------------------------------
  const candidatasIAM = await buscarEnPiezasPublicadas(
    equivalencias.map((e) => normalizar(e.articulo_no)),
    "IAM",
    proveedoresExcluidos
  );

  const equivPorRef = new Map<string, Equivalencia[]>();
  for (const e of equivalencias) {
    const k = normalizar(e.articulo_no);
    if (!equivPorRef.has(k)) equivPorRef.set(k, []);
    equivPorRef.get(k)!.push(e);
  }

  // Equivalencia que corresponde a cada pieza (null = no es equivalencia válida)
  const equivDePieza = new Map<string, Equivalencia>();
  const stockIAMPorEquivalencia: PiezaPublicada[] = [];
  for (const pieza of candidatasIAM) {
    const posibles = equivPorRef.get(normalizar(pieza.referencia)) || [];
    // Preferir la equivalencia de TecDoc (trae foto y descripción) sobre la local
    const valida =
      posibles.find((e) => e.origen === "tecdoc" && piezaEsEquivalencia(pieza, e)) ||
      posibles.find((e) => piezaEsEquivalencia(pieza, e));
    if (!valida) continue;
    stockIAMPorEquivalencia.push(pieza);
    equivDePieza.set(pieza.id, valida);
  }

  const stockIAM = stockIAMPorEquivalencia.sort((a, b) => a.precio - b.precio);

  const stockIAMEnriquecido = stockIAM.map((pieza) => {
    const info = equivDePieza.get(pieza.id) || null;
    const imagenes: string[] = [];
    if (info?.grafico) imagenes.push(`/api/tecdoc-img?img=${encodeURIComponent(info.grafico)}`);
    if (info?.graficoLogo) imagenes.push(`/api/tecdoc-img?img=${encodeURIComponent(info.graficoLogo)}`);
    return {
      ...pieza,
      marca_iam: info?.marca || null,
      descripcion_iam: info?.descripcion || null,
      imagenes_tecdoc: imagenes.length > 0 ? imagenes : null,
      fuente_equivalencia: info?.fuente || null,
      encontrado_por: info?.encontradoPor || null,
    };
  });

  // -----------------------------------------------------------
  // PASO 5: Población de cada proveedor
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
    if (perfiles) for (const p of perfiles) if (p.ciudad) poblacionMap[p.id] = p.ciudad;
  }
  const conPoblacion = (pieza: any) => ({ ...pieza, poblacion: poblacionMap[pieza.proveedor_id] || null });

  // -----------------------------------------------------------
  // RESPUESTA (mismos campos que antes + campos nuevos opcionales)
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
    busqueda_tecdoc: busquedaTecdoc,          // "OE" = encontrada como original, "todas" = como recambio
    tecdoc_disponible: tecdocError === null,
  });
}
