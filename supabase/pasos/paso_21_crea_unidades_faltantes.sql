-- PASO 21 (opcional) - Crear unidades faltantes desde el CSV de camaras
-- Ejecutar DESPUES del paso 18 actualizado (instala la funcion nueva).
-- Crea T-1013 y T-1014, que no vienen en Unidades.csv.
reset role;

insert into public.unidades (id_eco) values ('T-1013'),('T-1014')
on conflict (id_eco) do nothing;

insert into public.unidades (id_eco)
select distinct btrim(public.imp_valor(to_jsonb(s), 'unidad'))
from public.imp_camaras s
where btrim(public.imp_valor(to_jsonb(s), 'unidad')) <> ''
on conflict (id_eco) do nothing;

select public.aplicar_mapa_camaras() as filas_guardadas;
