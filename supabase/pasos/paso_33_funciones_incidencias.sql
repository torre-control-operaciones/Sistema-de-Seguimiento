-- PASO 33 - Funciones para FECHA/HORA y COORDENADAS de incidencias
reset role;

create or replace function public.ts_incidencia(f text, h text) returns timestamptz
language plpgsql stable as $$
declare d timestamptz; s text; n numeric;
begin
  s := btrim(coalesce(f,''));
  if s ~ '^[0-9]{5}(\.[0-9]+)?$' then
    d := (date '1899-12-30' + floor(s::numeric)::int)::timestamptz;
  elsif s ~ '^[0-9]{1,2}/[0-9]{1,2}/[0-9]{4}' then
    d := to_timestamp(s, 'DD/MM/YYYY');
  elsif s ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}' then
    d := s::timestamptz;
  else
    d := now();
  end if;
  s := btrim(coalesce(h,''));
  if s ~ '^[0-9]+(\.[0-9]+)?$' then
    n := s::numeric;
    if n > 0 and n < 1 then d := d + (n * interval '1 day');
    elsif n >= 1 then d := d + (n * interval '1 hour'); end if;
  elsif s ~ '^[0-9]{1,2}:[0-9]{2}' then
    d := d + s::interval;
  end if;
  return d;
exception when others then return coalesce(d, now());
end $$;

create or replace function public.coord_lat(t text) returns double precision
language sql immutable as $$
  select nullif((regexp_match(coalesce(t,''),
    '(-?[0-9]+(\.[0-9]+)?)[^0-9-]+(-?[0-9]+(\.[0-9]+)?)'))[1],'')::double precision
$$;

create or replace function public.coord_lng(t text) returns double precision
language sql immutable as $$
  select nullif((regexp_match(coalesce(t,''),
    '(-?[0-9]+(\.[0-9]+)?)[^0-9-]+(-?[0-9]+(\.[0-9]+)?)'))[3],'')::double precision
$$;
