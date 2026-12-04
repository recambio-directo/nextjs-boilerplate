import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Recambios MANN-FILTER — Comprar Online B2B",
  description: "Compra recambios MANN-FILTER al mejor precio en nuestro marketplace B2B. MANN-FILTER, la marca de filtración más utilizada por talleres profesionales en Europa. filtro MANN, filtro aire MANN, filtro aceite MANN. Entrega en 24h.",
  alternates: { canonical: "https://www.recambio-directo.com/marcas/mann-filter" },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  "name": "Recambios MANN-FILTER",
  "description": "MANN-FILTER: la marca de filtración más utilizada por talleres profesionales en Europa. Compra filtros de aire, aceite, combustible y habitáculo en Recambio Directo.",
  "url": "https://www.recambio-directo.com/marcas/mann-filter",
  "about": {
    "@type": "Brand",
    "name": "MANN-FILTER"
  },
  "isPartOf": { "@id": "https://www.recambio-directo.com/#website" },
  "breadcrumb": {
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Inicio", "item": "https://www.recambio-directo.com" },
      { "@type": "ListItem", "position": 2, "name": "Marcas", "item": "https://www.recambio-directo.com/marcas" },
      { "@type": "ListItem", "position": 3, "name": "MANN-FILTER" }
    ]
  }
};

const badge: React.CSSProperties = { display: "inline-block", background: "#DBEAFE", color: "#1D4ED8", padding: "8px 18px", borderRadius: 999, fontWeight: 700, marginBottom: 20, fontSize: 13, letterSpacing: "0.05em" };
const card: React.CSSProperties = { background: "#FFFFFF", borderRadius: 24, padding: 32, border: "1px solid #D5DCE7" };

export default function RecambiosMannFilterPage() {
  return (
    <main style={ { minHeight: "100vh", background: "#F2F4F8", color: "#0B1222", padding: "60px 20px" } }>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div style={ { maxWidth: 900, margin: "0 auto" } }>

        <nav aria-label="Migas de pan" style={{ marginBottom: 32, fontSize: 13, color: "#64748b" }}>
          <a href="/" style={{ color: "#1D4ED8", textDecoration: "none" }}>Inicio</a>
          {" › "}
          <a href="/marcas" style={{ color: "#1D4ED8", textDecoration: "none" }}>Marcas</a>
          {" › "}
          <span style={{ color: "#55627A" }}>MANN-FILTER</span>
        </nav>


        <div style={ { textAlign: "center", marginBottom: 48 } }>
          <div style={badge}>RECAMBIOS MANN-FILTER</div>
          <h1 style={ { fontSize: "clamp(36px, 5vw, 56px)", fontWeight: 900, marginBottom: 16, lineHeight: 1.1 } }>
            Recambios MANN-FILTER al mejor precio
          </h1>
          <p style={ { color: "#55627A", fontSize: 18, maxWidth: 650, margin: "0 auto", lineHeight: 1.7 } }>
            MANN-FILTER, la marca de filtración más utilizada por talleres profesionales en Europa. Compara precios entre proveedores verificados y recibe en 24 horas.
          </p>
        </div>

        <div style={card}>
          <h2 style={ { fontSize: 28, fontWeight: 900, marginBottom: 16 } }>¿Por qué elegir MANN-FILTER?</h2>
          <p style={ { color: "#55627A", fontSize: 15, lineHeight: 1.8, marginBottom: 16 } }>
            MANN-FILTER es la marca de filtración más utilizada por talleres profesionales en Europa, con origen en Alemania. Su especialidad son filtros de aire, aceite, combustible y habitáculo.
          </p>
          <p style={ { color: "#55627A", fontSize: 15, lineHeight: 1.8, marginBottom: 16 } }>
            MANN-FILTER suministra en OEM a más de 40 fabricantes de vehículos y ofrece la gama más amplia del mercado con más de 6.000 referencias.
          </p>
          <p style={ { color: "#55627A", fontSize: 15, lineHeight: 1.8 } }>
            En Recambio Directo puedes encontrar filtros de aire, filtros de aceite, filtros de combustible, filtros de habitáculo, filtros de transmisión y separadores de aceite de MANN-FILTER entre múltiples proveedores verificados, comparar precios en tiempo real y hacer el pedido en menos de un minuto.
          </p>
        </div>

        <div style={ { ...card, marginTop: 24 } }>
          <h2 style={ { fontSize: 24, fontWeight: 900, marginBottom: 16 } }>Ventajas de comprar MANN-FILTER en Recambio Directo</h2>
          <ul style={ { listStyle: "none", padding: 0, display: "flex", flexDirection: "column", gap: 12 } }>
            {["Compara precios de MANN-FILTER entre varios proveedores a la vez", "Piezas originales y equivalentes con garantía del proveedor", "Entrega en 24-48h en toda España peninsular", "Gestión de pedidos, albaranes y facturas desde un único panel", "Chat en tiempo real con el proveedor vinculado a cada pedido", "RD Pago: compra ahora, paga en 15 días"].map((item, i) => (
              <li key={i} style={ { display: "flex", gap: 10, alignItems: "flex-start" } }>
                <span style={ { color: "#16A34A", fontWeight: 900, fontSize: 18, flexShrink: 0 } }>✓</span>
                <span style={ { color: "#334155", fontSize: 15, lineHeight: 1.6 } }>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div style={ { ...card, marginTop: 24, textAlign: "center" } }>
          <h2 style={ { fontSize: 24, fontWeight: 900, marginBottom: 12 } }>Referencias MANN-FILTER con stock</h2>
          <p style={ { color: "#55627A", fontSize: 15, lineHeight: 1.7, marginBottom: 16 } }>Consulta cada referencia MANN-FILTER disponible en nuestros proveedores y sus equivalencias OEM e IAM.</p>
          <a href="/referencia/mann-filter" style={ { color: "#1D4ED8", textDecoration: "none", fontWeight: 800, fontSize: 16 } }>Ver todas las referencias MANN-FILTER →</a>
        </div>

        <div style={ { textAlign: "center", marginTop: 48 } }>
          <h2 style={ { fontSize: 28, fontWeight: 900, marginBottom: 16 } }>Empieza a comprar MANN-FILTER hoy</h2>
          <p style={ { color: "#55627A", marginBottom: 24, fontSize: 16 } }>Gratis para talleres, sin límites. Proveedores: 25 €/mes sin comisiones, primer mes gratis.</p>
          <a href="/registro" style={ { display: "inline-block", background: "linear-gradient(135deg,#2563eb,#1d4ed8)", color: "white", padding: "18px 48px", borderRadius: 14, fontWeight: 800, textDecoration: "none", fontSize: 17 } }>
            REGISTRARME GRATIS →
          </a>
        </div>

        <div style={ { textAlign: "center", marginTop: 48, color: "#64748b", fontSize: 13 } }>
          <a href="/" style={ { color: "#1D4ED8", textDecoration: "none" } }>← Volver a Recambio Directo</a>
        </div>
      </div>
    </main>
  );
}
