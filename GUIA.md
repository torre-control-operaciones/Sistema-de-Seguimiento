# Guía 100% desde el navegador · Sistema de Seguimiento

Todo se hace desde el navegador: **no instalar Node, npm ni herramientas locales**. El repositorio es público; por eso el script SQL solo contiene datos de demostración.

URL final: `https://torre-control-operaciones.github.io/Sistema-de-Seguimiento/`

---

## 1. Crear el proyecto en Supabase (gratis, sin tarjeta)

1. Entrar a `https://supabase.com` y abrir **Start your project**.
2. Iniciar sesión con GitHub o Google.
3. Crear una organización y un proyecto nuevo.
4. Elegir plan **Free**, región cercana (por ejemplo `East US 1` o la sugerida) y contraseña de base de datos propia.
5. Esperar a que el proyecto cambie a **Active**.

> El plan gratuito puede pausar el proyecto después de 7 días sin actividad. Al reactivarse puede tardar unos minutos; la interfaz avisa cuando una consulta tarda más de 4 segundos.

---

## 2. Pegar el SQL

El SQL está dividido en **27 archivos pequeños** (`supabase/pasos/paso_01.sql` … `paso_27_diagnostico_lectura.sql`) porque el editor de Supabase corta consultas pegadas de más de ~3 KB. Cada archivo pesa menos de 3,1 KB y cabe de sobra. Ninguno contiene `DROP`, así que no aparece la advertencia destructiva.

1. En el proyecto, abrir **SQL Editor** → **New query**.
2. Para cada paso de instalación, del 01 al 14: **Ctrl+A → Supr**, pegar el contenido completo de `supabase/pasos/paso_NN.sql` y hacer **Run**. El paso 15 es opcional: solo se ejecuta cuando vayas a reemplazar la demostración por tus datos reales (sección 10). El paso 16 agrega `visibilidad_s47`. Los pasos 17 y 18 crean el mapa automático de cámaras (sección 10). El paso 19 elimina `region` de `camaras`. El paso 20 es opcional y recalcula el `%` guardado en `camaras`. El paso 21 es opcional y crea las unidades que falten antes de aplicar el mapa (sección 10). El paso 22 es opcional y agrega encabezados faltantes a `imp_camaras` si el CSV dice que no están presentes (sección 10). El paso 23 agrega los encabezados **exactos** del archivo `Camaras.csv`. Los pasos 24 y 25 crean la tabla temporal y el mapa para `Unidades.csv` (sección 10). El paso 26 asegura perfiles activos y permisos de lectura si la app no muestra los datos (sección 7). El paso 27 es un diagnóstico de lectura que no requiere pegar UUID (sección 7). Todos se ejecutan una sola vez.
3. Cada archivo empieza con `reset role;`: aunque el editor tenga activo el rol `authenticated`, esa primera línea lo devuelve a `postgres` y evita el error `42501: permission denied for schema public`. No hace falta tocar el selector de rol.
4. Espera a que diga `Success` antes de pasar al siguiente. Si un paso falla, repítelo; no borra nada.
5. Al terminar, verifica con `select count(*) from public.incidencias;` → debe dar `150`.

> **Si ya tenías instalados los 13 pasos anteriores**, solo ejecuta además `paso_14.sql`. Ese paso iguala los permisos: hace que `public.es_rol(...)` valga para cualquier usuario activo, deja el `check` de `perfiles` con solo `coordinador` y `gerencia`, y convierte los perfiles `supervisor` a `coordinador`. No borra datos.

> Los pasos 01 a 14 se pueden ejecutar las veces que quieras: usan `if not exists`, `create or replace` y `on conflict do nothing`. Fueron ejecutados **dos veces seguidas** en PostgreSQL sin errores, analizados con el parser de PostgreSQL 15 y probados específicamente con `current_user = authenticated` para confirmar que `reset role;` devuelve el control a `postgres` (`puede_crear = true`). Al final se crean 30 operadores, 20 unidades, 150 incidencias, 24 seguimientos, 20 cámaras, 120 eventos de velocidad, 42 políticas RLS y el bucket privado `fotos-unidades`.

> `supabase/schema.sql` se conserva solo como referencia histórica (versión única con `DROP`). **No lo uses para instalar.**

Crean: tablas, RLS, políticas para usuarios activos, índices, vistas con `security_invoker = true`, bucket privado `fotos-unidades` y **solo datos de demostración** (30 operadores, 20 unidades, 150 incidencias de 12 meses, 24 seguimientos, 120 eventos de velocidad y 20 cámaras).

---

## 3. Deshabilitar registro público y crear usuarios

1. En Supabase: **Authentication → Providers → Email**.
2. Dejar **Email** habilitado pero desactivar **Confirm email**.
3. En **Authentication → Settings**, desactivar **Allow new users to sign up** (registro público).
4. En **Authentication → Users**, usar **Add user → Create manual user** (NO “Invite user”, para evitar correo de confirmación). Crear **4 usuarios**:
   - `gerencia@demo.local` / contraseña propia (guardarla en un gestor)
   - `coordinador1@demo.local` / contraseña propia
   - `coordinador2@demo.local` / contraseña propia
   - `coordinador3@demo.local` / contraseña propia
5. En **Table Editor → perfiles**, dejar el `rol` así:
   - `gerencia@demo.local` → `gerencia`
   - los tres coordinadores → `coordinador`
   - todos con `activo = true`.
6. El trigger `on_auth_user_created` crea el perfil automáticamente con rol `coordinador`; por eso el paso 5 es obligatorio para gerencia.

> Hay **dos etiquetas** (Gerencia y Coordinación) pero **los 4 usuarios tienen exactamente los mismos permisos**: capturar incidencias, agregar seguimientos, cerrar/reclasificar y usar Respaldo. No hay rol supervisor. El registro público está cerrado y la app usa Supabase Auth con correo y contraseña; el botón de huella dice **Próximamente**.

---

## 4. Obtener la URL y la clave anónima

1. En Supabase: **Project Settings → API**.
2. Copiar **Project URL** y **anon public** key.
3. **Nunca** copiar la clave `service_role`. La clave anónima es pública por diseño; la seguridad depende del RLS.

---

## 5. Crear el repositorio y subir los archivos desde GitHub

1. Entrar a `https://github.com/new`.
2. Nombre del repositorio: **`Sistema-de-Seguimiento`** (exacto, porque el `basePath` usa ese nombre).
3. Marcar **Public**. No marcar “Initialize with README” si se van a subir archivos desde cero (o está bien si luego se sobreescribe).
4. En el repositorio: **Add file → Upload files**.
5. Arrastrar **todos** los archivos y carpetas del proyecto, excepto `node_modules`, `.next`, `out` y `*.tsbuildinfo`.
   - Incluir: `app/`, `components/`, `lib/`, `supabase/`, `.github/`, `public/.nojekyll`, `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json`, `next-env.d.ts`, `.env.example`, `.gitignore`, `GUIA.md`.
6. Hacer commit en la rama `main`.

---

## 6. Configurar secretos y activar Pages

1. En el repositorio: **Settings → Secrets and variables → Actions → New repository secret**.
2. Crear:
   - `NEXT_PUBLIC_SUPABASE_URL` = la URL del paso 4.
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = la clave anónima del paso 4.
3. **Settings → Pages → Build and deployment**:
   - Source: **GitHub Actions**.
4. Entrar a la pestaña **Actions** y confirmar que el workflow **Desplegar a GitHub Pages** termine en verde.
5. Abrir `https://torre-control-operaciones.github.io/Sistema-de-Seguimiento/`.

> Si los secretos no están configurados, el sitio funciona en **modo demostración** con los usuarios locales `coordinador` y `gerencia`, contraseña `1234`. Ese modo usa datos de ejemplo en memoria, no datos reales.

---

## 7. Pruebas de seguridad (obligatorias antes de operar)

| Prueba | Cómo hacerla | Resultado esperado |
| --- | --- | --- |
| Sin sesión no se ve nada | Abrir la URL en una ventana de incógnito sin iniciar sesión | Aparece la pantalla de acceso; no se muestran operadores ni incidencias |
| Usuario inactivo no ve nada | En `perfiles`, poner `activo = false` a un usuario e intentar entrar | Mensaje “Tu usuario está inactivo” y sin datos |
| Registro público cerrado | Probar “Crear cuenta” / `signUp` desde cliente | No se permite crear cuentas |
| Los 4 usuarios pueden cerrar | Entrar como gerencia y como cada coordinador; buscar “Cerrar incidencia” | Botón presente en todos; el `UPDATE` pasa si se llenan los tres campos |
| Los 4 usuarios pueden capturar y usar Respaldo | Entrar con cada usuario y abrir “Nueva incidencia”, “Nuevo seguimiento” y “Respaldo” | Las tres pantallas accesibles para todos |
| Nadie edita ni borra seguimientos | En SQL Editor, como usuario autenticado, intentar `UPDATE seguimientos` y `DELETE FROM seguimientos` | Ambos fallan: no hay políticas `UPDATE` ni `DELETE` |
| Sin borrado en ninguna tabla | Intentar `DELETE` en cualquier tabla | falla: no hay políticas de `DELETE` |
| Sin acceso anónimo | Con la clave anon sin sesión, consultar `incidencias` | 0 filas / acceso denegado |
| Cierre completo | Como cualquier usuario, intentar cerrar sin causa raíz, acción correctiva o validación | El `UPDATE` falla por el `WITH CHECK` |
| Auditoría | Crear una incidencia y revisar `auditoria` | Queda registrado actor y momento |

> **Los datos están en Supabase pero la app no los muestra:** ejecuta `paso_27_diagnostico_lectura.sql` (no pega ningún UUID: lo toma solo de `auth.users`). Si `perfil_activo` es `false` o `unidades_que_ve_la_app` es `0`, ejecuta `paso_26_perfiles_y_lectura.sql`. Ese paso crea el perfil faltante, lo deja `activo = true`, da `SELECT` a `authenticated` y asegura las políticas `SELECT`. Casi siempre ocurre porque los usuarios se crearon antes del paso 04 o porque falta la política `unidades leen`.

Simulación rápida de RLS desde SQL Editor (sustituir `<UUID>` por el `id` real de `auth.users`):

```sql
reset role;
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"<UUID>","role":"authenticated"}', false);
select count(*) as incidencias from public.incidencias;
delete from public.seguimientos where id = (select id from public.seguimientos limit 1);
update public.seguimientos set estatus = 'Cerrado' where id = (select id from public.seguimientos limit 1);
reset role;
```

Repetir con el UUID de gerencia y de los tres coordinadores.

---

## 8. Límites del plan gratuito y respaldo

- Base de datos: **500 MB**. Consultas paginadas y filtradas por fecha; hay índices en fecha, operador, tipo, estatus y región.
- Archivos: **1 GB total / 50 MB por archivo**. Las fotos se comprimen en el navegador a **150 KB o menos** y se guardan en un bucket privado.
- Transferencia: **5 GB al mes**.
- Pausa tras **7 días sin actividad**; la interfaz avisa si una consulta tarda más de 4 segundos.
- **Sin respaldos automáticos**. En la pantalla **Respaldo** (accesible para los 4 usuarios):
  - “Descargar todas las tablas” genera un CSV por tabla y registra la fecha.
  - Muestra “Último respaldo: hace X días” y avisa si pasan más de 7 días.
  - Importa CSV de la casa de seguridad en lotes; el `ID_Externo` único ignora duplicados.

---

## 9. Qué es demostración y qué falta para datos reales

### Demostración
- Los 30 operadores, 20 unidades, 150 incidencias, 24 seguimientos, 120 eventos de velocidad y 20 cámaras del SQL.
- Los usuarios `coordinador` y `gerencia` con contraseña `1234` cuando no hay variables de entorno.
- La calificación del proveedor, las metas y los pesos se pueden editar solo en memoria.
- Las fotos se guardan como `data:` local en modo demo; en Supabase se suben al bucket privado.

### Falta para operar con datos reales
1. Ejecutar el SQL y crear los usuarios reales en Supabase.
2. Configurar los dos secretos `NEXT_PUBLIC_*` y redesplegar.
3. Sustituir los datos demo por los reportes reales siguiendo la sección 10.
4. Definir los corredores y regiones reales en `cat_corredores`.
5. Ajustar metas y pesos del proveedor en `cat_parametros` con cualquier usuario activo.
6. Formalizar el procedimiento de creación de usuarios: hoy se hace desde el panel de Supabase en el navegador, no desde dentro de la app, porque crear usuarios con `service_role` está prohibido por las reglas del proyecto.
7. Realizar la tabla de pruebas de seguridad con los UUID reales antes de dar acceso a operación.

---

## 10. Cargar tus datos reales desde CSV / Excel

La app **no trae una base propia**: lee directamente las tablas de Supabase. En cuanto las filas reales estén en esas tablas, Bitácoras, Unidades, Ficha 360 y los dashboards las muestran solas, sin tocar el código.

### Paso 1: preparar los archivos

1. En Excel, guardar cada hoja como **CSV UTF-8 (delimitado por comas)**. Un archivo por tabla.
2. La primera fila debe contener los encabezados. El importador los normaliza: minúsculas, sin tildes y espacios convertidos en `_` (`ID_Externo` → `id_externo`).
3. `ID_Externo` es **obligatorio y único**. Los duplicados se omiten y una fila ya existente **no se modifica**.
4. Fechas en `AAAA-MM-DD` o ISO (`AAAA-MM-DDTHH:MM`). Decimales con punto (`19.30`, no `19,30`).
5. Si usas el importador de la app, **primero ejecuta `paso_15_limpia_demo.sql`** para que no queden mezclados los 30 operadores, 20 unidades, 150 incidencias, etc. Ese paso no toca usuarios ni catálogos.

### Paso 2: lo que se importa desde la pantalla Respaldo

Entrar con cualquier usuario → **Respaldo** → seleccionar la tabla → **Seleccionar CSV** → **Importar por lotes**.

| Tabla | Columnas del CSV |
| --- | --- |
| Incidencias | `ID_Externo,fecha,tipo,operador,unidad,region,lat,lng` · opcionales: `id_operador,corredor` |
| Eventos de velocidad | `ID_Externo,fecha,tipo,operador,unidad,region,velocidad_max,lat,lng` · opcional: `id_operador` (también acepta `Velocidad`) |
| Alertas del proveedor | `ID_Externo,fecha,tipo,descripcion,precision_txt` · opcional: `id_incidencia` (UUID; también acepta `Precision`) |

> Las incidencias importadas por esta vía quedan con `estatus = 'abierta'`. Si necesitas conservar el estatus real, usa el **Table Editor** de Supabase (siguiente paso).

### Paso 3: el resto de tablas desde Supabase

En Supabase: **Table Editor** → elegir la tabla → **Import data from CSV**. Ahí puedes cargar todas las columnas, incluido `estatus`, y dejar el `id` uuid en blanco para que se genere automáticamente.

Orden recomendado por llaves foráneas:

1. `operadores` (columna `id`, texto; Ej. `0412`).
2. `unidades` (`id_eco`; Ej. `T-1010`). Carga primero `Unidades.csv` con los pasos 24 y 25: las cámaras tienen llave foránea a `unidades`.
3. `incidencias` (`id_operador` debe existir en `operadores`).
4. `seguimientos` (`id_incidencia` debe ser el **UUID real** de `incidencias`, no el `ID_Externo`).
5. `camaras` (`id_eco` debe existir en `unidades`) y `eventos_velocidad`.

#### Mapa automático para unidades (`Unidades.csv`)

Ejecuta `paso_24_crea_imp_unidades.sql` y `paso_25_aplica_mapa_unidades.sql`. Después:

1. **Table Editor → `public.imp_unidades` → Import data from CSV**. Sube `Unidades.csv` tal cual. Sus 11 encabezados exactos son:

   ```text
   ID ECO,PROVEEDOR,MARCA,MODELO,N° DE SERIE,N° MOTOR,PLACAS,POLIZA,VIGENCIA A.E,SERVIDOR DE GPS,ESTATUS
   ```

   El `°` de `N°` es el carácter UTF-8 U+00B0; no lo cambies por `º` ni por `No.`.

2. En SQL Editor ejecuta:

   ```sql
   select public.aplicar_mapa_unidades() as filas_aplicadas;
   ```

3. El mapa convierte `ID ECO` → `id_eco`, `N° DE SERIE` → `n_serie`, `VIGENCIA A.E` → `ae`, etc. `ACTIVO` y las filas sin estatus quedan como `Activa`; `INACTIVO` queda como `Inactiva`. Es repetible: actualiza las filas existentes sin duplicarlas.

#### Mapa automático para cámaras (`Camaras.csv`, sin renombrar tu CSV)

Ejecuta una vez `paso_16_camaras_s47.sql`, `paso_17_crea_imp_camaras.sql`, `paso_18_aplica_mapa_camaras.sql`, `paso_19_elimina_region_camaras.sql` y **`paso_23_camaras_csv_real.sql`**. Si tu CSV trae unidades que aún no están en `public.unidades`, ejecuta también `paso_21_crea_unidades_faltantes.sql`. Después:

1. **Table Editor → `public.imp_camaras` → Import data from CSV**. Sube `Camaras.csv` tal cual. No hace falta editarlo.

   > **Ojo con los espacios:** en tu archivo real, S44 y S45 llevan **dos espacios** antes del paréntesis: `Visibilidad S44  (25 oct – 31 oct)` y `Visibilidad S45  (1 nov – 7 nov)`. El paso 23 crea exactamente esas columnas. Si aparece "encabezados incompatibles", ejecuta el paso 23 y vuelve a importar. El paso 22 es un reparador general para otras variantes.

2. En SQL Editor ejecuta:

```sql
select public.aplicar_mapa_camaras() as filas_insertadas;
```

3. La función lee los encabezados de forma flexible: ignora espacios al inicio, distingue guion corto y medio, y reconoce `Sxx` dentro del texto. Convierte la unidad → `id_eco`, `Conductor principal` / `Operador` → `operador`, cada `Visibilidad Sxx (...)` → `visibilidad_sxx` y `% Visibilidad` / `Porcentaje` → `porcentaje`. Solo inserta unidades que ya existan en `public.unidades`; las repetidas se omiten por `id_eco`. Puedes repetir la función las veces que quieras.

> **Importa siempre a `public.imp_camaras`, nunca directo a `public.camaras`.** Si importas directo a `camaras` con un `id_eco` que no existe en `unidades`, Supabase falla con `23503: la clave (id_eco)=(T-1001) no está presente en la tabla "unidades"`.

Para detectar filas omitidas por unidad inexistente:

```sql
select f.unidad from (
  select btrim(public.imp_valor(to_jsonb(s), 'unidad')) as unidad
  from public.imp_camaras s
) f
left join public.unidades u on u.id_eco = f.unidad
where f.unidad <> '' and u.id_eco is null;
```

Si esa consulta devuelve filas, ejecuta `paso_21_crea_unidades_faltantes.sql`. Ese paso crea solo el `id_eco` faltante (con `estatus = 'Activa'`) y luego llama al mapa automáticamente. Es repetible: no duplica cámaras ni unidades.

Para confirmar que una unidad existe antes de importar:

```sql
select id_eco, estatus from public.unidades where id_eco = 'T-1001';
```

- **No es obligatorio traer la columna `%`**. La app calcula el porcentaje sobre las semanas que sí cuentan:
  - `Destapada` (o `Cubierta`) suma como positivo.
  - `Obstruida` descuenta: cada una resta `100 / N`, donde `N` es el número de semanas contadas.
  - `Parcial` vale la mitad de una semana positiva.
  - `Necesita Revisión` y `En Taller / Corralón` **no se consideran** porque no dependen del operador.
  - Fórmula: `porcentaje = redondear(100 × (positivas + parciales × 0.5) / N)`, limitado entre 0 y 100.
  - El `%` del CSV se guarda solo como respaldo cuando no hay semanas válidas.
  - Si ya tenías filas cargadas con el cálculo anterior, ejecuta `paso_20_recalcula_porcentaje_camaras.sql` para actualizar el valor guardado en Supabase. La app siempre recalcula al mostrar, pero este paso deja la base consistente.
- Para usar `Visibilidad S47`, su encabezado puede ser `"Visibilidad S47 (15 nov – 21 nov)"` o simplemente `visibilidad_s47`; la función acepta ambos.
- `camaras` **ya no tiene columna `region`** (paso 19) y el dashboard de cámaras ya no muestra el filtro de región. Las demás tablas conservan su `region`.

Si tu CSV de seguimientos trae el identificador externo de la incidencia en vez del UUID, crea una tabla temporal en SQL Editor:

```sql
reset role;
create table if not exists public.imp_seguimientos (
  id_incidencia_externo text, fecha_hora timestamptz, coordinador text, canal text,
  contesto boolean, version_operador text, paso_protocolo text, cumple boolean,
  validacion text, siguiente_paso text, responsable text, fecha_limite timestamptz
);
```

Importa el CSV en `public.imp_seguimientos` desde Table Editor y después ejecuta:

```sql
reset role;
insert into public.seguimientos
  (id_incidencia, fecha_hora, coordinador, canal, contesto, version_operador,
   paso_protocolo, cumple, validacion, siguiente_paso, responsable, fecha_limite)
select i.id, s.fecha_hora, s.coordinador, s.canal, coalesce(s.contesto, false),
       coalesce(s.version_operador, ''), s.paso_protocolo, coalesce(s.cumple, false),
       coalesce(s.validacion, 'coincide'), s.siguiente_paso, s.responsable, s.fecha_limite
from public.imp_seguimientos s
join public.incidencias i on i.id_externo = s.id_incidencia_externo
where not exists (
  select 1 from public.seguimientos x
  where x.id_incidencia = i.id and x.fecha_hora = s.fecha_hora
);
```

`validacion` solo acepta `coincide`, `no_coincide` o `no_verificable`.

### Paso 4: verificación

En SQL Editor:

```sql
select
  (select count(*) from public.operadores) as operadores,
  (select count(*) from public.unidades) as unidades,
  (select count(*) from public.incidencias) as incidencias,
  (select count(*) from public.seguimientos) as seguimientos;
```

Luego recarga la app. Si la pantalla sigue mostrando cifras viejas, cierra sesión y vuelve a entrar para renovar el token de Supabase.
