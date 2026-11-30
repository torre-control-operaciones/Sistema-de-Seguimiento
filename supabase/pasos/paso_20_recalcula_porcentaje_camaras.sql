-- PASO 20 (opcional) - Recalcular porcentaje guardado en camaras
-- Se puede repetir las veces que quieras. No borra filas.
reset role;

with filas as (
  select c.id,
    array_remove(array[
      c.visibilidad_s40, c.visibilidad_s41, c.visibilidad_s42, c.visibilidad_s43,
      c.visibilidad_s44, c.visibilidad_s45, c.visibilidad_s46, c.visibilidad_s47
    ], '') as semanas
  from public.camaras c
), calculo as (
  select f.id,
    (select count(*) from unnest(f.semanas) x
      where lower(x) in ('destapada','cubierta')) as pos,
    (select count(*) from unnest(f.semanas) x where lower(x) = 'parcial') as par,
    (select count(*) from unnest(f.semanas) x
      where lower(x) in ('destapada','cubierta','parcial','obstruida')) as n
  from filas f
)
update public.camaras c
set porcentaje = least(100, greatest(0, round(100::numeric * (cal.pos + cal.par * 0.5) / cal.n)))
from calculo cal
where cal.id = c.id and cal.n > 0;
