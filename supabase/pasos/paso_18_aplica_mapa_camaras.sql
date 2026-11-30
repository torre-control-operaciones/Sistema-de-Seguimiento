-- PASO 18 de 19 - Mapa automatico imp_camaras -> camaras
-- Ejecutar DESPUES de importar el CSV en public.imp_camaras. Se puede repetir.
reset role;

create or replace function public.aplicar_mapa_camaras() returns integer
language plpgsql security definer set search_path = public as $$
declare total integer;
begin
  with base as (
    select
      btrim(coalesce(s." Unidad", '')) as unidad,
      btrim(coalesce(s."Conductor principal", '')) as operador,
      btrim(coalesce(s."Visibilidad S40 (27 sep – 3 oct)", '')) as s40,
      btrim(coalesce(s."Visibilidad S41 (4 oct – 10 oct)", '')) as s41,
      btrim(coalesce(s."Visibilidad S42 (11 oct – 17 oct)", '')) as s42,
      btrim(coalesce(s."Visibilidad S43 (18 oct – 24 oct)", '')) as s43,
      btrim(coalesce(s."Visibilidad S44 (25 oct – 31 oct)", '')) as s44,
      btrim(coalesce(s."Visibilidad S45 (1 nov – 7 nov)", '')) as s45,
      btrim(coalesce(s."Visibilidad S46 (8 nov – 14 nov)", '')) as s46,
      coalesce(nullif(btrim(coalesce(s."Visibilidad S47 (15 nov – 21 nov)", '')), ''),
               nullif(btrim(coalesce(s.visibilidad_s47, '')), '')) as s47,
      coalesce(nullif(regexp_replace(coalesce(s."% Visibilidad", ''), '[^0-9.\-]', '', 'g'), '')::numeric, 0) as pct
    from public.imp_camaras s
  ), filas as (
    select b.*, array_remove(array[b.s40, b.s41, b.s42, b.s43, b.s44, b.s45, b.s46, b.s47], '') as semanas
    from base b
  ), calculo as (
    select f.*,
      (select count(*) from unnest(f.semanas) x
        where lower(x) in ('destapada','cubierta','parcial','obstruida')) as n,
      (select count(*) from unnest(f.semanas) x
        where lower(x) in ('destapada','cubierta')) as pos,
      (select count(*) from unnest(f.semanas) x where lower(x) = 'parcial') as par
    from filas f
  )
  insert into public.camaras
    (id_eco, operador, visibilidad_s40, visibilidad_s41, visibilidad_s42,
     visibilidad_s43, visibilidad_s44, visibilidad_s45, visibilidad_s46,
     visibilidad_s47, porcentaje)
  select c.unidad, c.operador,
         nullif(c.s40, ''), nullif(c.s41, ''), nullif(c.s42, ''), nullif(c.s43, ''),
         nullif(c.s44, ''), nullif(c.s45, ''), nullif(c.s46, ''), nullif(c.s47, ''),
         case when c.n = 0 then c.pct
              else least(100, greatest(0, round(100::numeric * (c.pos + c.par * 0.5) / c.n))) end
  from calculo c
  join public.unidades u on u.id_eco = c.unidad
  where c.unidad <> ''
  on conflict (id_eco) do nothing;

  get diagnostics total = row_count;
  return total;
end $$;

select public.aplicar_mapa_camaras() as filas_insertadas;
