-- PASO 14 - Asigna los 4 usuarios por nombre
-- No crea usuarios de Auth ni inventa UUID. Se puede repetir.
reset role;

update public.perfiles set rol='coordinador', region='Todas', regiones=array['Todas'],
  activo=true, puede_editar=true, puede_respaldar=false, puede_administrar=false
 where translate(lower(btrim(nombre)),'áéíóúüñ._-','aeiouun   ') like '%jose%cedillo%'
    or translate(lower(btrim(nombre)),'áéíóúüñ._-','aeiouun   ') like '%cedillo%jose%';

update public.perfiles set rol='coordinador', region='Todas', regiones=array['Todas'],
  activo=true, puede_editar=true, puede_respaldar=false, puede_administrar=false
 where translate(lower(btrim(nombre)),'áéíóúüñ._-','aeiouun   ') like '%yair%cortes%'
    or translate(lower(btrim(nombre)),'áéíóúüñ._-','aeiouun   ') like '%cortes%yair%';

update public.perfiles set rol='jefe', region='Todas', regiones=array['Todas'],
  activo=true, puede_editar=false, puede_respaldar=false, puede_administrar=false
 where translate(lower(btrim(nombre)),'áéíóúüñ._-','aeiouun   ') like '%gilberto%monreal%'
    or translate(lower(btrim(nombre)),'áéíóúüñ._-','aeiouun   ') like '%monreal%gilberto%';

update public.perfiles set rol='desarrollador', region='Todas', regiones=array['Todas'],
  activo=true, puede_editar=true, puede_respaldar=true, puede_administrar=true
 where translate(lower(btrim(nombre)),'áéíóúüñ._-','aeiouun   ') like '%melany%ortega%'
    or translate(lower(btrim(nombre)),'áéíóúüñ._-','aeiouun   ') like '%ortega%melany%';

select nombre, rol, region, activo, puede_editar, puede_respaldar, puede_administrar
from public.perfiles order by nombre;
