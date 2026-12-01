-- migration_direccion_facturacion.sql
-- Dirección de facturación del proveedor (la que sale en los albaranes).
--
-- · Las columnas de siempre (direccion, ciudad, codigo_postal, provincia) siguen
--   siendo la DIRECCIÓN DE RECOGIDA Y ENTREGA DE MATERIAL: de ahí salen las
--   recogidas de las agencias, las devoluciones, el cálculo de portes, el
--   impuesto por territorio (IVA/IGIC) y la provincia de las piezas.
-- · Estas columnas nuevas son SOLO para los albaranes y el export de ingresos.
--   Si están vacías se usa la dirección de recogida (como hasta ahora).
--
-- Solo añade columnas vacías: no cambia ni borra ningún dato existente.

alter table public.usuarios add column if not exists facturacion_direccion     text;
alter table public.usuarios add column if not exists facturacion_codigo_postal text;
alter table public.usuarios add column if not exists facturacion_ciudad        text;
alter table public.usuarios add column if not exists facturacion_provincia     text;

comment on column public.usuarios.facturacion_direccion is 'Proveedor: dirección de facturación (albaranes). Vacía = igual que la de recogida (direccion).';
