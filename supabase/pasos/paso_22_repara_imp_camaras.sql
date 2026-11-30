-- PASO 22 (opcional) - Agregar encabezados faltantes a imp_camaras
-- Ejecutar si el CSV dice que columnas "no estan presentes en su tabla".
-- Se puede repetir. No borra filas ni columnas.
reset role;

create table if not exists public.imp_camaras (" Unidad" text);
alter table public.imp_camaras
  add column if not exists " Unidad" text,
  add column if not exists "Unidad" text,
  add column if not exists "Conductor principal" text,
  add column if not exists "Conductor" text,
  add column if not exists "Operador" text,
  add column if not exists "% Visibilidad" text,
  add column if not exists "% visibilidad" text,
  add column if not exists "Porcentaje" text,
  add column if not exists visibilidad_s40 text,
  add column if not exists visibilidad_s41 text,
  add column if not exists visibilidad_s42 text,
  add column if not exists visibilidad_s43 text,
  add column if not exists visibilidad_s44 text,
  add column if not exists visibilidad_s45 text,
  add column if not exists visibilidad_s46 text,
  add column if not exists visibilidad_s47 text,
  add column if not exists "Visibilidad S40 (27 sep – 3 oct)" text,
  add column if not exists "Visibilidad S40 (27 sep - 3 oct)" text,
  add column if not exists "Visibilidad S41 (4 oct – 10 oct)" text,
  add column if not exists "Visibilidad S41 (4 oct - 10 oct)" text,
  add column if not exists "Visibilidad S42 (11 oct – 17 oct)" text,
  add column if not exists "Visibilidad S42 (11 oct - 17 oct)" text,
  add column if not exists "Visibilidad S43 (18 oct – 24 oct)" text,
  add column if not exists "Visibilidad S43 (18 oct - 24 oct)" text,
  add column if not exists "Visibilidad S44 (25 oct – 31 oct)" text,
  add column if not exists "Visibilidad S44 (25 oct - 31 oct)" text,
  add column if not exists "Visibilidad S45 (1 nov – 7 nov)" text,
  add column if not exists "Visibilidad S45 (1 nov - 7 nov)" text,
  add column if not exists "Visibilidad S46 (8 nov – 14 nov)" text,
  add column if not exists "Visibilidad S46 (8 nov - 14 nov)" text,
  add column if not exists "Visibilidad S47 (15 nov – 21 nov)" text,
  add column if not exists "Visibilidad S47 (15 nov - 21 nov)" text;

select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'imp_camaras'
order by ordinal_position;
