-- PASO 21 (opcional) - Crear unidades faltantes desde el CSV de camaras
-- Ejecutar si el mapa marca T-1001 u otros id_eco como inexistentes.
-- Solo llena id_eco; los demas datos de la unidad se pueden cargar despues.
reset role;

insert into public.unidades (id_eco)
select distinct btrim(public.imp_valor(to_jsonb(s), 'unidad'))
from public.imp_camaras s
where btrim(public.imp_valor(to_jsonb(s), 'unidad')) <> ''
on conflict (id_eco) do nothing;

select public.aplicar_mapa_camaras() as filas_insertadas;
