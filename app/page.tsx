import type { Metadata } from "next";
import React from "react";
import LoginBox from "./components/LoginBox";
import HomeBuscador from "./components/HomeBuscador";
import { Car, Repeat, Stethoscope, ShoppingCart, Truck, Receipt, CreditCard, Sparkles, Send, Check } from "lucide-react";

export const metadata: Metadata = {
  title: "Recambio Directo — Marketplace B2B de Recambios de Automoción en España",
  description: "Marketplace B2B de recambios de automoción. Conectamos talleres y proveedores en toda España. Busca piezas OEM e IAM, compara precios y recibe en 24h. Madrid, Barcelona, Valencia, Sevilla y toda España.",
  alternates: { canonical: "https://www.recambio-directo.com" },
};

const FAQS = [
  { q: "¿Cuánto cuesta Recambio Directo?", a: "Para talleres es completamente gratis, sin límites ni costes ocultos. Los proveedores pagan 25€/mes sin permanencia ni comisiones por venta, con el primer mes gratis." },
  { q: "¿Quién puede registrarse?", a: "La plataforma es exclusiva para profesionales del sector: talleres mecánicos, concesionarios, distribuidores y proveedores de recambios." },
  { q: "¿Cuánto tarda en activarse mi cuenta?", a: "Verificamos cada cuenta manualmente en menos de 24 horas laborables para garantizar que todos los usuarios son profesionales del sector." },
  { q: "¿Qué agencias de transporte están disponibles?", a: "Trabajamos con varias de las principales agencias de transporte nacionales. La etiqueta de envío se genera automáticamente al crear el pedido y el tracking llega por email." },
  { q: "¿Puedo controlar quién ve mis precios?", a: "Sí. Los proveedores pueden excluir talleres concretos o códigos postales específicos para que no vean su catálogo ni sus precios." },
  { q: "¿Cómo funciona RD Pago?", a: "RD Pago es nuestra línea de crédito para talleres. Permite comprar ahora y pagar en 15 días. Se activa tras 1 mes de actividad y 1 pago con tarjeta." },
];

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": FAQS.map(({ q, a }) => ({ "@type": "Question", "name": q, "acceptedAnswer": { "@type": "Answer", "text": a } })),
};

const CATEGORIAS = [
  { nombre: "Frenos", href: "/recambios/frenos" },
  { nombre: "Filtros", href: "/recambios/filtros" },
  { nombre: "Embragues", href: "/recambios/embragues" },
  { nombre: "Suspensión", href: "/recambios/suspension" },
  { nombre: "Distribución", href: "/recambios/distribucion" },
  { nombre: "Aceites", href: "/recambios/aceites" },
  { nombre: "Baterías", href: "/recambios/baterias" },
  { nombre: "Escape", href: "/recambios/escape" },
  { nombre: "Dirección", href: "/recambios/direccion" },
  { nombre: "Encendido", href: "/recambios/encendido" },
];

const MARCAS = [
  { nombre: "Bosch", href: "/marcas/bosch" },
  { nombre: "Brembo", href: "/marcas/brembo" },
  { nombre: "Valeo", href: "/marcas/valeo" },
  { nombre: "MANN-FILTER", href: "/marcas/mann-filter" },
  { nombre: "Sachs", href: "/marcas/sachs" },
  { nombre: "LuK", href: "/marcas/luk" },
  { nombre: "TRW", href: "/marcas/trw" },
  { nombre: "febi bilstein", href: "/marcas/febi-bilstein" },
  { nombre: "Monroe", href: "/marcas/monroe" },
  { nombre: "NGK", href: "/marcas/ngk" },
  { nombre: "Denso", href: "/marcas/denso" },
  { nombre: "Continental", href: "/marcas/continental" },
  { nombre: "SKF", href: "/marcas/skf" },
  { nombre: "INA", href: "/marcas/ina" },
  { nombre: "Gates", href: "/marcas/gates" },
];

const PROVINCIAS = [
            { nombre: "Madrid", href: "/recambios-madrid" },
            { nombre: "Barcelona", href: "/recambios-barcelona" },
            { nombre: "Valencia", href: "/recambios-valencia" },
            { nombre: "Sevilla", href: "/recambios-sevilla" },
            { nombre: "Bilbao", href: "/recambios-vizcaya" },
            { nombre: "Zaragoza", href: "/recambios-zaragoza" },
            { nombre: "Málaga", href: "/recambios-malaga" },
            { nombre: "Murcia", href: "/recambios-murcia" },
            { nombre: "Baleares", href: "/recambios-baleares" },
            { nombre: "Las Palmas", href: "/recambios-las-palmas" },
            { nombre: "Alicante", href: "/recambios-alicante" },
            { nombre: "Córdoba", href: "/recambios-cordoba" },
            { nombre: "Valladolid", href: "/recambios-valladolid" },
            { nombre: "Granada", href: "/recambios-granada" },
            { nombre: "A Coruña", href: "/recambios-la-coruna" },
            { nombre: "S.C. Tenerife", href: "/recambios-santa-cruz-de-tenerife" },
            { nombre: "Asturias", href: "/recambios-asturias" },
            { nombre: "Navarra", href: "/recambios-navarra" },
            { nombre: "Cantabria", href: "/recambios-cantabria" },
            { nombre: "Almería", href: "/recambios-almeria" },
            { nombre: "Cádiz", href: "/recambios-cadiz" },
            { nombre: "Huelva", href: "/recambios-huelva" },
            { nombre: "Jaén", href: "/recambios-jaen" },
            { nombre: "Toledo", href: "/recambios-toledo" },
            { nombre: "Burgos", href: "/recambios-burgos" },
            { nombre: "León", href: "/recambios-leon" },
            { nombre: "Salamanca", href: "/recambios-salamanca" },
            { nombre: "Castellón", href: "/recambios-castellon" },
            { nombre: "Girona", href: "/recambios-girona" },
            { nombre: "Lleida", href: "/recambios-lleida" },
            { nombre: "Tarragona", href: "/recambios-tarragona" },
            { nombre: "Badajoz", href: "/recambios-badajoz" },
            { nombre: "Cáceres", href: "/recambios-caceres" },
            { nombre: "Pontevedra", href: "/recambios-pontevedra" },
            { nombre: "Lugo", href: "/recambios-lugo" },
            { nombre: "Ourense", href: "/recambios-ourense" },
            { nombre: "Guipúzcoa", href: "/recambios-guipuzcoa" },
            { nombre: "Álava", href: "/recambios-alava" },
            { nombre: "La Rioja", href: "/recambios-la-rioja" },
            { nombre: "Huesca", href: "/recambios-huesca" },
            { nombre: "Teruel", href: "/recambios-teruel" },
            { nombre: "Cuenca", href: "/recambios-cuenca" },
            { nombre: "Guadalajara", href: "/recambios-guadalajara" },
            { nombre: "Ciudad Real", href: "/recambios-ciudad-real" },
            { nombre: "Albacete", href: "/recambios-albacete" },
            { nombre: "Segovia", href: "/recambios-segovia" },
            { nombre: "Soria", href: "/recambios-soria" },
            { nombre: "Palencia", href: "/recambios-palencia" },
            { nombre: "Zamora", href: "/recambios-zamora" },
];

// ── Estilos compartidos de la portada ──
const tarjeta: React.CSSProperties = { background: "#FFFFFF", border: "1px solid #D5DCE7", borderRadius: 18, boxShadow: "0 1px 2px rgba(11,18,34,0.04), 0 8px 24px rgba(11,18,34,0.05)" };
const btnPrimario: React.CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg,#2563eb,#1d4ed8)", color: "#FFFFFF", textDecoration: "none", fontWeight: 800, fontSize: 16, padding: "15px 24px", borderRadius: 12 };
const enlace: React.CSSProperties = { color: "#1D4ED8", fontWeight: 700, fontSize: 15, textDecoration: "none" };
const antetitulo = (oscuro = false): React.CSSProperties => ({ margin: "0 0 10px", fontSize: 14, fontWeight: 800, color: oscuro ? "#60A5FA" : "#1D4ED8" });
const h2 = (oscuro = false): React.CSSProperties => ({ margin: 0, fontSize: "clamp(28px, 3.4vw, 42px)", lineHeight: 1.1, fontWeight: 900, letterSpacing: "-0.03em", color: oscuro ? "#FFFFFF" : "#0B1222", maxWidth: 760 });
const subtitulo = (oscuro = false): React.CSSProperties => ({ margin: "14px 0 0", fontSize: 18, lineHeight: 1.55, color: oscuro ? "#A9B4C8" : "#55627A", maxWidth: 640 });
const miniPanel: React.CSSProperties = { background: "#F5F7FB", border: "1px solid #E1E7F0", borderRadius: 14, padding: 16 };
const enStock = (texto = "En stock") => (
  <span style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 26, padding: "0 10px", borderRadius: 999, background: "#DCFCE7", color: "#166534", border: "1px solid #BBF7D0", fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" }}>
    <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: "50%", background: "#16A34A" }} />{texto}
  </span>
);

function Ok({ children, oscuro = false }: { children: React.ReactNode; oscuro?: boolean }) {
  return (
    <li style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 15, lineHeight: 1.45, color: oscuro ? "#CBD5E1" : "#334155" }}>
      <span aria-hidden="true" style={{ flexShrink: 0, width: 20, height: 20, borderRadius: "50%", background: "#DCFCE7", color: "#15803D", display: "flex", alignItems: "center", justifyContent: "center", marginTop: 1 }}><Check size={13} strokeWidth={3} /></span>
      <span>{children}</span>
    </li>
  );
}

function Tesela({ titulo, texto, children, ancha = false }: { titulo: string; texto: string; children: React.ReactNode; ancha?: boolean }) {
  return (
    <div className={ancha ? "rdh-span2" : undefined} style={{ ...tarjeta, padding: 26, display: "flex", flexDirection: "column", gap: 18, overflow: "hidden" }}>
      <div>
        <h3 style={{ margin: "0 0 6px", fontSize: 20, fontWeight: 900, letterSpacing: "-0.01em", color: "#0B1222" }}>{titulo}</h3>
        <p style={{ margin: 0, fontSize: 15, color: "#55627A", lineHeight: 1.55 }}>{texto}</p>
      </div>
      {children}
    </div>
  );
}

export default function Home() {
  return (
    <main style={{ minHeight: "100vh", background: "#F2F4F8", color: "#0B1222", fontVariantNumeric: "tabular-nums" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />

      {/* ── HERO ── */}
      <section className="rdh-wrap rdh-hero">
        <div style={{ minWidth: 0 }}>
          <a href="#asistente" style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "7px 14px 7px 8px", marginBottom: 22, borderRadius: 999, background: "#FFFFFF", border: "1px solid #D5DCE7", fontSize: 14, fontWeight: 700, color: "#1E293B", textDecoration: "none" }}>
            <span style={{ background: "#DCFCE7", color: "#166534", borderRadius: 999, padding: "2px 9px", fontSize: 12, fontWeight: 800 }}>Nuevo</span>
            Asistente de recambios con IA incluido <span style={{ color: "#2563EB" }}>→</span>
          </a>
          <h1 className="rdh-h1">
            Marketplace B2B de recambios de automoción, <span style={{ color: "#2563EB" }}>gratis para talleres</span>
          </h1>
          <p style={{ margin: "22px 0 30px", fontSize: 19, lineHeight: 1.55, color: "#475569", maxWidth: 600 }}>
            Busca una referencia OEM o IAM y compara el stock de proveedores de toda España. Sin intermediarios, sin llamadas y con entrega en 24-48h.
          </p>
          <div style={{ maxWidth: 660 }}>
            <HomeBuscador />
          </div>
          <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap", marginTop: 28 }}>
            <a href="/registro" style={btnPrimario}>Crear cuenta gratis</a>
            <a href="/para-proveedores" style={{ ...btnPrimario, background: "#FFFFFF", color: "#0B1222", border: "1px solid #C2CCDA" }}>Soy proveedor</a>
          </div>
          <p style={{ margin: "14px 0 0", fontSize: 13, color: "#64748B" }}>Sin tarjeta · Sin permanencia · Alta verificada en 24h laborables</p>
        </div>
        <div id="acceso" style={{ minWidth: 0 }}>
          <LoginBox />
        </div>
      </section>

      {/* ── ASÍ SE VE POR DENTRO (vídeo real) ── */}
      <section style={{ background: "#050A1C", color: "#FFFFFF" }}>
        <div className="rdh-wrap rdh-seccion">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 32, flexWrap: "wrap", marginBottom: 40 }}>
            <div>
              <p style={antetitulo(true)}>Así se ve por dentro</p>
              <h2 style={h2(true)}>El precio que ves es el precio que pagas</h2>
              <p style={subtitulo(true)}>De la referencia al pedido sin salir de la plataforma. Todos los proveedores en la misma pantalla.</p>
            </div>
            <a href="/registro" style={{ ...btnPrimario, background: "#FFFFFF", color: "#0B1222" }}>Crear cuenta y probarlo</a>
          </div>
          <div style={{ background: "#FFFFFF", borderRadius: 20, padding: 10, boxShadow: "0 40px 80px rgba(0,0,0,0.45)" }}>
            <video autoPlay loop muted playsInline preload="metadata" width={1280} height={720} aria-label="Demostración de la plataforma Recambio Directo" src="/demo-plataforma.mp4" style={{ width: "100%", height: "auto", display: "block", borderRadius: 12 }} />
          </div>
          <div className="rdh-g3" style={{ marginTop: 40 }}>
            {[
              ["Compara en segundos", "El más barato, el más cercano y el que más stock tiene, marcados en cada búsqueda."],
              ["Equivalencias OEM ↔ IAM", "Millones de cruces para encontrar alternativas con stock real."],
              ["Pide en 3 clics", "Albarán, etiqueta y seguimiento automáticos con las principales agencias."],
            ].map(([t, d]) => (
              <div key={t} style={{ borderTop: "1px solid #22304D", paddingTop: 18 }}>
                <div style={{ fontSize: 17, fontWeight: 800 }}>{t}</div>
                <p style={{ margin: "6px 0 0", fontSize: 15, color: "#A9B4C8", lineHeight: 1.55 }}>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── ASISTENTE IA ── */}
      <section id="asistente" className="rdh-wrap rdh-seccion">
        <div className="rdh-asistente">
          <div style={{ minWidth: 0 }}>
            <p style={{ margin: "0 0 14px", display: "inline-flex", alignItems: "center", gap: 8, padding: "6px 12px", borderRadius: 999, background: "#DCFCE7", color: "#166534", fontSize: 13, fontWeight: 800 }}>
              <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: "50%", background: "#16A34A" }} />Nuevo · Incluido gratis para talleres
            </p>
            <h2 style={{ ...h2(), fontSize: "clamp(30px, 3.8vw, 46px)" }}>Tu recambista con IA, <span style={{ color: "#2563EB" }}>dentro de la plataforma</span></h2>
            <p style={{ margin: "18px 0 26px", fontSize: 18, lineHeight: 1.6, color: "#475569" }}>
              Escríbele como le hablarías al mostrador: la matrícula y lo que necesitas. Identifica el coche, te enseña las piezas compatibles que hay en stock, con precio y proveedor, y te las deja listas para añadir a la cesta.
            </p>
            <div className="rdh-g2" style={{ gap: 12, marginBottom: 30 }}>
              {[
                { I: Car, t: "Matrícula o bastidor", d: "Identifica el vehículo exacto" },
                { I: Repeat, t: "Equivalencias", d: "OEM e IAM con stock real" },
                { I: Stethoscope, t: "Averías", d: "Códigos como P0401 o P0300" },
                { I: ShoppingCart, t: "Directo a la cesta", d: "Con precio y proveedor" },
              ].map(({ I, t, d }) => (
                <div key={t} style={{ background: "#FFFFFF", border: "1px solid #D5DCE7", borderRadius: 14, padding: 16 }}>
                  <I size={22} color="#2563EB" aria-hidden="true" />
                  <div style={{ fontSize: 15, fontWeight: 800, marginTop: 8 }}>{t}</div>
                  <div style={{ fontSize: 13, color: "#55627A", marginTop: 2, lineHeight: 1.45 }}>{d}</div>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
              <a href="/registro" style={btnPrimario}>Crear cuenta y probarlo</a>
              <a href="#acceso" style={enlace}>Ya tengo cuenta</a>
            </div>
          </div>
          <div aria-label="Ejemplo de conversación con el asistente" style={{ background: "#050A1C", borderRadius: 24, padding: 14, boxShadow: "0 40px 80px rgba(5,10,28,0.25)", minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px 14px", color: "#FFFFFF" }}>
              <span style={{ width: 34, height: 34, borderRadius: 10, background: "linear-gradient(135deg,#2563eb,#22c55e)", display: "flex", alignItems: "center", justifyContent: "center" }}><Sparkles size={18} aria-hidden="true" /></span>
              <div>
                <div style={{ fontWeight: 800, fontSize: 15 }}>Asistente de recambios</div>
                <div style={{ fontSize: 12, color: "#4ADE80" }}>● Ejemplo de conversación</div>
              </div>
            </div>
            <div style={{ background: "#F5F7FB", borderRadius: 16, padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ alignSelf: "flex-end", background: "#2563EB", color: "#FFFFFF", padding: "11px 15px", borderRadius: "16px 16px 4px 16px", fontSize: 15 }}>1234 ABC, pastillas de freno delanteras</div>
              <div style={{ alignSelf: "flex-start", maxWidth: "88%", background: "#FFFFFF", border: "1px solid #D5DCE7", padding: "13px 15px", borderRadius: "16px 16px 16px 4px", fontSize: 15, color: "#1E293B", lineHeight: 1.5 }}>
                <div style={{ display: "inline-flex", gap: 8, alignItems: "center", background: "#F1F4F9", borderRadius: 8, padding: "4px 10px", marginBottom: 8, fontSize: 13, fontWeight: 700 }}><Car size={15} aria-hidden="true" /> Volkswagen Golf VII 1.6 TDI · Diésel · 110 CV</div>
                <div>Tengo pastillas delanteras compatibles en stock de varios proveedores. Te las ordeno por precio:</div>
              </div>
              {[["Pastillas eje delantero", "TRW", "Proveedor de tu zona"], ["Pastillas eje delantero", "BOSCH", "Entrega 24h"]].map(([t, m, p]) => (
                <div key={m} className="rdh-chat-fila" style={{ background: "#FFFFFF", border: "1px solid #D5DCE7", borderRadius: 14, padding: "12px 14px" }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 900 }}>{t} <span style={{ fontSize: 11, color: "#5B21B6", background: "#EDE9FE", padding: "1px 6px", borderRadius: 5 }}>{m}</span></div>
                    <div style={{ fontSize: 13, color: "#55627A" }}>{p}</div>
                  </div>
                  {enStock()}
                  <span style={{ height: 38, padding: "0 14px", borderRadius: 9, background: "#2563EB", color: "#FFFFFF", fontWeight: 800, fontSize: 13, display: "inline-flex", alignItems: "center", whiteSpace: "nowrap" }}>Añadir a la cesta</span>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 10, padding: "14px 6px 4px" }}>
              <div style={{ flex: 1, height: 48, borderRadius: 12, background: "#131C30", border: "1px solid #22304D", color: "#8B98B0", display: "flex", alignItems: "center", padding: "0 14px", fontSize: 14 }}>Escribe la matrícula y lo que necesitas…</div>
              <span aria-hidden="true" style={{ width: 48, height: 48, borderRadius: 12, background: "#22C55E", color: "#052E16", display: "flex", alignItems: "center", justifyContent: "center" }}><Send size={18} /></span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, padding: "10px 6px 6px" }}>
              {["Kit de distribución para 5678 DEF", "¿Qué es el código P0300?", "Equivalencia de una referencia OEM"].map((t) => (
                <span key={t} style={{ fontSize: 12, color: "#CBD5E1", border: "1px solid #22304D", borderRadius: 999, padding: "5px 10px" }}>{t}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── TODO EN UNA PLATAFORMA ── */}
      <section style={{ background: "#E6EBF2", borderTop: "1px solid #D5DCE7", borderBottom: "1px solid #D5DCE7" }}>
        <div className="rdh-wrap rdh-seccion">
          <p style={antetitulo()}>Todo en una plataforma</p>
          <h2 style={h2()}>Hecho para el ritmo de un taller</h2>
          <p style={subtitulo()}>Menos teléfono, menos esperas y menos errores de referencia.</p>
          <div className="rdh-bento" style={{ marginTop: 44 }}>
            <Tesela ancha titulo="Busca por matrícula o bastidor" texto="Identifica el vehículo exacto y navega solo por las piezas compatibles.">
              <div style={{ ...miniPanel, display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                  <div style={{ display: "flex", height: 54, border: "2px solid #1e3a5f", borderRadius: 9, overflow: "hidden", background: "#FFFFFF", width: 240 }}>
                    <span style={{ width: 32, background: "#003399", color: "#FFFFFF", fontSize: 13, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center" }}>E</span>
                    <span style={{ flex: 1, display: "flex", alignItems: "center", paddingLeft: 14, fontFamily: "Arial, sans-serif", fontSize: 24, fontWeight: 900, letterSpacing: 4 }}>1234 ABC</span>
                  </div>
                  <span aria-hidden="true" style={{ color: "#94A3B8", fontSize: 22 }}>→</span>
                  <div style={{ flex: 1, minWidth: 200, background: "#FFFFFF", border: "1px solid #D5DCE7", borderRadius: 10, padding: "10px 14px" }}>
                    <div style={{ fontWeight: 900 }}>Volkswagen Golf VII 1.6 TDI</div>
                    <div style={{ fontSize: 13, color: "#55627A" }}>Diésel · 110 CV</div>
                  </div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {["Frenos", "Filtros", "Distribución", "Embrague", "Suspensión", "Encendido"].map((c) => (
                    <span key={c} style={{ background: "#FFFFFF", border: "1px solid #D5DCE7", borderRadius: 999, padding: "7px 12px", fontSize: 13, fontWeight: 700, color: "#1E293B" }}>{c}</span>
                  ))}
                </div>
              </div>
              <a href="/buscar-por-matricula" style={enlace}>Cómo funciona la búsqueda por matrícula →</a>
            </Tesela>
            <Tesela titulo="Equivalencias OEM ↔ IAM" texto="Más de 38 millones de cruces para encontrar una alternativa con stock.">
              <div style={{ ...miniPanel, display: "flex", flexDirection: "column", gap: 8, fontSize: 13 }}>
                <div style={{ display: "flex", justifyContent: "space-between", background: "#FFFFFF", border: "1px solid #D5DCE7", borderRadius: 10, padding: "9px 12px" }}><b>Referencia OEM</b><span style={{ color: "#1E40AF", fontWeight: 800 }}>OEM</span></div>
                <div aria-hidden="true" style={{ textAlign: "center", color: "#94A3B8", fontSize: 16 }}>⇅</div>
                {["MANN-FILTER", "BOSCH"].map((m) => (
                  <div key={m} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#FFFFFF", border: "1px solid #D5DCE7", borderRadius: 10, padding: "9px 12px" }}><span>Equivalente · <b>{m}</b></span>{enStock()}</div>
                ))}
              </div>
            </Tesela>
            <Tesela titulo="Seguimiento del envío" texto="Etiqueta automática y tracking por email. Entrega en 24-48h.">
              <div style={miniPanel}>
                {[
                  { ok: true, t: "Pedido confirmado" },
                  { ok: true, t: "Recogido por la agencia" },
                  { ok: false, actual: true, t: "En tránsito" },
                  { ok: false, t: "Entregado en tu taller" },
                ].map((p, i) => (
                  <div key={p.t} style={{ display: "flex", gap: 12, alignItems: "center", paddingBottom: i < 3 ? 12 : 0 }}>
                    <span aria-hidden="true" style={{ width: 22, height: 22, borderRadius: "50%", flexShrink: 0, background: p.ok ? "#16A34A" : p.actual ? "#2563EB" : "#CBD5E1", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}>{p.ok && <Check size={13} strokeWidth={3} />}</span>
                    <span style={{ fontSize: 14, fontWeight: 800, color: p.ok || p.actual ? "#0B1222" : "#94A3B8" }}>{p.t}</span>
                  </div>
                ))}
              </div>
            </Tesela>
            <Tesela titulo="RD Pago" texto="Compra ahora y paga en 15 días, sin recargos.">
              <div style={{ background: "#050A1C", borderRadius: 14, padding: 18, color: "#FFFFFF" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "#A9B4C8" }}><span><CreditCard size={14} aria-hidden="true" style={{ verticalAlign: "-2px" }} /> Crédito RD Pago</span><span>Pagas en 15 días</span></div>
                <div style={{ height: 8, borderRadius: 999, background: "#1E293B", margin: "16px 0 10px" }}><div style={{ width: "62%", height: 8, borderRadius: 999, background: "#22C55E" }} /></div>
                <div style={{ fontSize: 13, color: "#A9B4C8" }}>Se activa tras 1 mes de actividad y 1 pago con tarjeta</div>
              </div>
            </Tesela>
            <Tesela titulo="Albarán y etiqueta automáticos" texto="Al confirmar el pedido se generan solos, sin papeleo.">
              <div style={{ display: "flex", gap: 12 }}>
                <div style={{ flex: 1, background: "#FFFFFF", border: "1px solid #D5DCE7", borderRadius: 12, padding: 14, fontSize: 13, color: "#55627A", lineHeight: 1.7 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 900, color: "#0B1222", fontSize: 14, marginBottom: 4 }}><Receipt size={16} aria-hidden="true" /> Albarán</div>
                  Referencias, cantidades,<br />precios e impuestos
                </div>
                <div style={{ width: 118, background: "#FFFFFF", border: "1px dashed #94A3B8", borderRadius: 12, padding: 12, fontSize: 12, color: "#334155" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 900, fontSize: 13 }}><Truck size={15} aria-hidden="true" /> Etiqueta</div>
                  <div aria-hidden="true" style={{ height: 30, margin: "8px 0", background: "repeating-linear-gradient(90deg,#0B1222 0 2px,transparent 2px 5px)" }} />
                  Lista para la agencia
                </div>
              </div>
            </Tesela>
          </div>
        </div>
      </section>

      {/* ── TALLERES Y PROVEEDORES ── */}
      <section className="rdh-wrap rdh-seccion">
        <p style={antetitulo()}>Para quién es</p>
        <h2 style={h2()}>Una plataforma para los dos lados del mostrador</h2>
        <div className="rdh-g2" style={{ gap: 24, marginTop: 44 }}>
          <div style={{ ...tarjeta, padding: 36, display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
              <span style={{ fontSize: 15, fontWeight: 800, color: "#1D4ED8" }}>Soy taller</span>
              <span style={{ fontSize: 28, fontWeight: 900 }}>Gratis <span style={{ fontSize: 14, color: "#55627A", fontWeight: 600 }}>para siempre</span></span>
            </div>
            <h3 style={{ margin: "14px 0 20px", fontSize: 26, lineHeight: 1.2, fontWeight: 900, letterSpacing: "-0.02em" }}>Encuentra la pieza, compara y pide en 3 clics</h3>
            <ul style={{ margin: "0 0 30px", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 12 }}>
              <Ok>Búsqueda por matrícula, bastidor (VIN) o aplicación</Ok>
              <Ok>Referencias OEM, IAM y universales de varios proveedores</Ok>
              <Ok>Compara precios y stock al instante</Ok>
              <Ok>Entrega en 24h con las principales agencias</Ok>
              <Ok>RD Pago: compra ahora y paga en 15 días</Ok>
            </ul>
            <div style={{ marginTop: "auto", display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
              <a href="/registro" style={btnPrimario}>Registrarme como taller</a>
              <a href="/para-talleres" style={enlace}>Ver ventajas</a>
            </div>
          </div>
          <div style={{ background: "#050A1C", color: "#FFFFFF", borderRadius: 18, padding: 36, display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
              <span style={{ fontSize: 15, fontWeight: 800, color: "#4ADE80" }}>Soy proveedor</span>
              <span style={{ fontSize: 28, fontWeight: 900 }}>25 € <span style={{ fontSize: 14, color: "#A9B4C8", fontWeight: 600 }}>/mes · 1.er mes gratis</span></span>
            </div>
            <h3 style={{ margin: "14px 0 20px", fontSize: 26, lineHeight: 1.2, fontWeight: 900, letterSpacing: "-0.02em" }}>Tu catálogo delante de talleres de toda España</h3>
            <ul style={{ margin: "0 0 30px", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 12 }}>
              <Ok oscuro>Importación desde Excel, CSV, FTP o API</Ok>
              <Ok oscuro>Albarán y etiqueta de envío automáticos</Ok>
              <Ok oscuro>Tú decides quién ve tus precios</Ok>
              <Ok oscuro>Panel de pedidos, facturación y estadísticas</Ok>
              <Ok oscuro>Sin comisiones por venta ni permanencia</Ok>
            </ul>
            <div style={{ marginTop: "auto", display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
              <a href="/registro?tipo=proveedor" style={{ ...btnPrimario, background: "#22C55E", color: "#052E16" }}>Registrarme como proveedor</a>
              <a href="/para-proveedores" style={{ ...enlace, color: "#4ADE80" }}>Cómo vender</a>
            </div>
          </div>
        </div>
      </section>

      {/* ── CÓMO EMPEZAR ── */}
      <section style={{ background: "#FFFFFF", borderTop: "1px solid #D5DCE7", borderBottom: "1px solid #D5DCE7" }}>
        <div className="rdh-wrap rdh-seccion">
          <p style={antetitulo()}>Cómo empezar</p>
          <h2 style={h2()}>Operativo en menos de 24 horas</h2>
          <ol className="rdh-g3" style={{ margin: "44px 0 0", padding: 0, listStyle: "none", gap: 32 }}>
            {[
              ["Crea tu cuenta", "Datos profesionales en menos de 3 minutos. Solo necesitas tu CIF y un email de empresa."],
              ["Verificación en 24h", "Validamos que eres profesional del sector y te avisamos por email."],
              ["Busca, compra o vende", "Desde el primer día, con un panel hecho para el sector."],
            ].map(([t, d], i) => (
              <li key={t} style={{ paddingTop: 28, borderTop: `3px solid ${i === 0 ? "#2563EB" : "#C9D3E0"}` }}>
                <span style={{ fontSize: 15, fontWeight: 900, color: "#2563EB" }}>Paso {i + 1}</span>
                <h3 style={{ margin: "6px 0 8px", fontSize: 22, fontWeight: 900, letterSpacing: "-0.01em" }}>{t}</h3>
                <p style={{ margin: 0, fontSize: 15, color: "#55627A", lineHeight: 1.6 }}>{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── CATÁLOGO Y COBERTURA ── */}
      <section className="rdh-wrap rdh-seccion">
        <div className="rdh-g2" style={{ gap: 56 }}>
          <div>
            <p style={antetitulo()}>Catálogo</p>
            <h2 style={h2()}><a href="/recambios" style={{ color: "inherit", textDecoration: "none" }}>Recambios por categoría</a> y <a href="/marcas" style={{ color: "inherit", textDecoration: "none" }}>marca</a></h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 28 }}>
              {CATEGORIAS.map(({ nombre, href }) => (
                <a key={href} href={href} style={{ padding: "11px 16px", background: "#FFFFFF", border: "1px solid #D5DCE7", borderRadius: 12, textDecoration: "none", color: "#0B1222", fontWeight: 700, fontSize: 15 }}>{nombre}</a>
              ))}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 18px", marginTop: 24 }}>
              {MARCAS.map(({ nombre, href }) => (
                <a key={href} href={href} style={{ fontSize: 15, fontWeight: 700, color: "#475569", textDecoration: "none" }}>{nombre}</a>
              ))}
            </div>
            <a href="/referencia" style={{ ...enlace, display: "inline-block", marginTop: 22 }}>Ver todas las referencias con stock por marca →</a>
          </div>
          <div>
            <p style={antetitulo()}>Cobertura nacional</p>
            <h2 style={h2()}>Proveedores de recambios en toda España</h2>
            <div style={{ display: "flex", alignItems: "center", gap: 18, margin: "28px 0 20px", padding: "20px 22px", background: "#050A1C", borderRadius: 16, color: "#FFFFFF" }}>
              <span style={{ fontSize: 40, fontWeight: 900, color: "#4ADE80", letterSpacing: "-0.02em", whiteSpace: "nowrap" }}>24-48h</span>
              <span style={{ fontSize: 15, color: "#CBD5E1", lineHeight: 1.5 }}>Entrega en toda España con etiqueta y seguimiento automáticos con las principales agencias de transporte.</span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {PROVINCIAS.map(({ nombre, href }) => (
                <a key={nombre} href={href} style={{ padding: "5px 10px", background: "#FFFFFF", border: "1px solid #DDE3EC", borderRadius: 8, textDecoration: "none", color: "#334155", fontSize: 13 }}>{nombre}</a>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── PREGUNTAS FRECUENTES ── */}
      <section style={{ background: "#FFFFFF", borderTop: "1px solid #D5DCE7" }}>
        <div className="rdh-wrap rdh-seccion rdh-faq">
          <div>
            <p style={antetitulo()}>Preguntas frecuentes</p>
            <h2 style={h2()}>Preguntas frecuentes sobre recambios B2B</h2>
            <p style={subtitulo()}>¿Tienes otra duda? Escríbenos a <a href="mailto:info@recambio-directo.com" style={enlace}>info@recambio-directo.com</a></p>
          </div>
          <div style={{ borderBottom: "1px solid #DDE3EC" }}>
            {FAQS.map(({ q, a }, i) => (
              <details key={q} open={i === 0} className="rdh-faq-item">
                <summary>{q}</summary>
                <p style={{ margin: "10px 0 0", fontSize: 16, color: "#475569", lineHeight: 1.6, maxWidth: 640 }}>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── CIERRE ── */}
      <section className="rdh-wrap" style={{ paddingTop: 24, paddingBottom: 96, background: "#FFFFFF", maxWidth: "none" }}>
        <div style={{ maxWidth: 1140, margin: "0 auto", background: "#050A1C", color: "#FFFFFF", borderRadius: 24, padding: "clamp(28px, 5vw, 56px)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 32, flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 420px" }}>
            <h2 style={{ margin: "0 0 12px", fontSize: "clamp(28px, 3.4vw, 42px)", lineHeight: 1.05, fontWeight: 900, letterSpacing: "-0.03em" }}>Gratis para talleres. <span style={{ color: "#60A5FA" }}>Sin compromiso.</span></h2>
            <p style={{ margin: 0, fontSize: 17, color: "#A9B4C8", lineHeight: 1.55 }}>Regístrate y accede a todos los proveedores y precios sin coste. Sin tarjeta de crédito, sin permanencia.</p>
            <div style={{ display: "flex", gap: 20, marginTop: 16, flexWrap: "wrap", fontSize: 14, color: "#A9B4C8" }}>
              <span>✓ Gratis para talleres</span><span>✓ Sin permanencia</span><span>✓ Soporte incluido</span><span>✓ Alta en 24h</span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <a href="/registro" style={btnPrimario}>Empezar gratis</a>
            <a href="mailto:info@recambio-directo.com" style={{ ...btnPrimario, background: "transparent", border: "1px solid rgba(255,255,255,0.16)" }}>Hablar con el equipo</a>
          </div>
        </div>
      </section>
    </main>
  );
}
