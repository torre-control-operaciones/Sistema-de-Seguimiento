# Guía 100% desde el navegador · Sistema de Seguimiento

Todo se hace desde el navegador: **no instalar Node, npm ni herramientas locales**. El repositorio es público; por eso el SQL solo contiene estructura y catálogos, no datos personales.

URL final: `https://torre-control-operaciones.github.io/TrackView/`

> **Regla del esquema:** una sola tabla por conjunto de datos. Lo que subes desde la app cae en la misma tabla que la app lee. No hay tablas de importación separadas ni mapas que copien de una tabla a otra.

---

## 1. Crear el proyecto en Supabase (gratis, sin tarjeta)

1. Entrar a `https://supabase.com` y abrir **Start your project**.
2. Iniciar sesión con GitHub o Google.
3. Crear una organización y un proyecto nuevo.
4. Elegir plan **Free**, región cercana (por ejemplo `East US 1` o la sugerida) y contraseña de base de datos propia.
5. Esperar a que el proyecto cambie a **Active**.

> El plan gratuito puede pausar el proyecto después de 7 días sin actividad. Al reactivarse puede tardar unos minutos; la interfaz avisa cuando una consulta tarda más de 4 segundos.

---

## 2. Instalar el SQL

Los archivos están en `supabase/pasos/`. Cada uno pesa menos de 3 KB, empieza con `reset role;` y se puede repetir.

1. Abrir **SQL Editor** → **New query**.
2. Para cada archivo: **Ctrl+A → Supr**, pegar el contenido completo y hacer **Run**.
3. Esperar `Success` antes de pasar al siguiente.

Orden exacto:

| Paso | Archivo | Qué hace |
| --- | --- | --- |
| 01 | `paso_01_perfiles.sql` | Tabla `perfiles`, roles y funciones de permisos |
| 02 | `paso_02_operadores.sql` | Tabla `operadores` |
| 03 | `paso_03_catalogo_tipos.sql` | Catálogo `cat_tipos_incidencia` |
| 04 | `paso_04_incidencias.sql` | Tabla `imp_incidencias` |
| 04b | `paso_04b_incidencias_estatus.sql` | Completa columnas y estatus de `imp_incidencias` |
| 04c | `paso_04c_compatibilidad_incidencias.sql` | Copia datos de columnas viejas (si existen) |
| 05 | `paso_05_unidades.sql` | Tabla `imp_unidades` |
| 06 | `paso_06_estadias.sql` | Tabla `imp_estadias` |
| 07 | `paso_07_prestamos.sql` | Tabla `prestamos_material` |
| 07b | `paso_07b_compatibilidad_prestamos.sql` | Copia datos de columnas viejas (si existen) |
| 08 | `paso_08_seguimientos.sql` | Tabla `seguimientos` |
| 08b | `paso_08b_seguimientos_ajustes.sql` | Completa `seguimientos` y quita llaves foráneas viejas |
| 09 | `paso_09_funcion_fecha.sql` | Funciones `imp_fecha` (fechas y horas) y `clave_operador` |
| 10 | `paso_10_scorecard_vista.sql` | Vista `v_scorecard_90` |
| 11 | `paso_11_permisos_tablas.sql` | RLS y permisos de lectura/escritura |
| 12 | `paso_12_permisos_perfiles.sql` | Permisos de `perfiles` y del catálogo |
| 12b | `paso_12b_perfil_automatico.sql` | Crea el perfil de cada usuario de Auth |
| 13 | `paso_13_storage.sql` | Bucket privado `fotos-unidades` |
| 14 | `paso_14_usuarios.sql` | Asigna los 4 usuarios por nombre |
| 15 | `paso_15_verificacion.sql` | Verificación de solo lectura |
| 16 | `paso_16_limpieza_legacy.sql` | **Opcional y destructivo**: borra tablas viejas |

Notas:

- En una instalación nueva, ejecuta del **01 al 15**. El paso 16 no hace falta.
- Si la base ya tenía las tablas viejas (`incidencias`, `unidades`, `camaras`, `eventos_velocidad`, etc.), ejecuta el **16** al final **solo después de confirmar** que ya no necesitas esos datos.
- No ejecutes nada de `supabase/_legacy/`: ahí quedaron los pasos anteriores como archivo histórico.
- Si un paso falla, corrige el dato y vuelve a correrlo. Los pasos 01 a 15 no borran filas, con una excepción: el paso **05** deja una sola fila por **ID ECO** en `imp_unidades` (elimina unidades repetidas de importaciones anteriores).
- `supabase/_legacy/schema_historico.sql` es solo referencia; no se usa para instalar.

---

## 3. Deshabilitar registro público y crear usuarios

1. En Supabase: **Authentication → Providers → Email**.
2. Dejar **Email** habilitado y desactivar **Confirm email**.
3. En **Authentication → Settings**, desactivar **Allow new users to sign up**.
4. En **Authentication → Users**, usar **Add user → Create manual user** para crear los 4 usuarios reales.
5. El paso **12b** crea un perfil para cada usuario que ya exista en Auth. Si no pudo crear el trigger por permisos, crea el perfil a mano en **Table Editor → perfiles** usando el **UUID** de Auth como `id`.
6. El paso **14** asigna rol y permisos por nombre. Si el nombre de `perfiles` no coincide, edítalo en **Table Editor → perfiles** o entra con Melany a **Usuarios y permisos**.

> El registro público está cerrado. La app usa Supabase Auth con correo y contraseña; nunca usa `service_role`.

---

## 4. Obtener la URL y la clave anónima

1. En Supabase: **Project Settings → API**.
2. Copiar **Project URL** y **anon public** key.
3. **Nunca** copiar la clave `service_role`. La clave anónima es pública por diseño; la seguridad depende del RLS.

---

## 5. Crear el repositorio y subir los archivos

1. Entrar a `https://github.com/new`.
2. Nombre del repositorio: **`TrackView`** (exacto, porque el `basePath` usa ese nombre).
3. Marcar **Public**.
4. En el repositorio: **Add file → Upload files**.
5. Arrastrar todos los archivos y carpetas del proyecto, excepto `node_modules`, `.next`, `out` y `*.tsbuildinfo`.
   - Incluir: `app/`, `components/`, `lib/`, `supabase/`, `.github/`, `public/.nojekyll`, `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json`, `next-env.d.ts`, `.env.example`, `.gitignore`, `README.md` y `GUIA.md`.
6. Hacer commit en la rama `main`.

---

## 6. Configurar secretos y activar Pages

1. En el repositorio: **Settings → Secrets and variables → Actions → New repository secret**.
2. Crear:
   - `NEXT_PUBLIC_SUPABASE_URL` = la URL del paso 4.
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = la clave anónima del paso 4.
3. **Settings → Pages → Build and deployment**:
   - Source: **GitHub Actions**.
4. En la pestaña **Actions**, confirmar que **Desplegar a GitHub Pages** termine en verde.
5. Abrir `https://torre-control-operaciones.github.io/TrackView/`.

> Si los secretos no están configurados, el sitio funciona en **modo demostración** con usuarios locales y datos de ejemplo en memoria. No usa datos reales.

---

## 7. Pruebas de seguridad (obligatorias antes de operar)

| Prueba | Cómo hacerla | Resultado esperado |
| --- | --- | --- |
| Sin sesión no se ve nada | Abrir la URL en incógnito | Aparece el acceso; no se muestran operadores ni incidencias |
| Usuario inactivo no ve nada | Poner `activo = false` en `perfiles` e intentar entrar | Mensaje de usuario inactivo y sin datos |
| Registro público cerrado | Probar “Crear cuenta” | No se permite crear cuentas |
| Solo lectura no escribe | Entrar con Gilberto e intentar capturar, prestar o editar | Los botones de escritura no aparecen |
| Los editores sí escriben | Entrar con Jose, Yair o Melany | Captura, préstamo y edición disponibles |
| Nadie borra seguimientos | Intentar `DELETE FROM public.seguimientos` como usuario autenticado | Falla: no hay política de borrado |
| Sin borrado en tablas operativas | Intentar `DELETE` en cualquiera de las 8 tablas | Falla: no hay políticas de `DELETE` |
| Sin acceso anónimo | Con la clave anon sin sesión, consultar `imp_incidencias` | 0 filas o acceso denegado |
| Cierre completo | Cerrar una incidencia sin causa, acción o validación | El `UPDATE` falla por el `CHECK` |

Simulación rápida de RLS desde SQL Editor (sustituir `<UUID>` por el `id` real de `auth.users`):

```sql
reset role;
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"<UUID>","role":"authenticated"}', false);
select count(*) as incidencias from public.imp_incidencias;
delete from public.seguimientos where id = (select id from public.seguimientos limit 1);
reset role;
```

Repetir con el UUID de cada usuario.

---

## 8. Límites del plan gratuito y respaldo

- Base de datos: **500 MB**. Consultas paginadas y filtradas por fecha.
- Archivos: **1 GB total / 50 MB por archivo**. Las fotos se comprimen en el navegador a **150 KB o menos** y se guardan en el bucket privado `fotos-unidades`.
- Transferencia: **5 GB al mes**.
- Pausa tras **7 días sin actividad**; la interfaz avisa si una consulta tarda más de 4 segundos.
- **Sin respaldos automáticos**. En la pantalla **Respaldo**:
  - “Descargar todas las tablas” genera un CSV por tabla y registra la fecha.
  - Muestra “Último respaldo: hace X días” y avisa si pasan más de 7 días.
  - La importación carga directo en la tabla que elijas, sin tablas intermedias.

---

## 9. Qué es demostración y qué falta para datos reales

### Demostración
- Los datos de ejemplo en memoria cuando no hay variables de entorno.
- Los usuarios locales de prueba.
- La calificación del proveedor se calcula en memoria.

### Falta para operar con datos reales
1. Ejecutar el SQL del paso 2 y crear los usuarios reales en Supabase.
2. Configurar los dos secretos `NEXT_PUBLIC_*` y redesplegar.
3. Cargar los datos reales en las 8 tablas (sección 10).
4. Revisar que los 4 perfiles tengan el rol y los permisos correctos (sección 13).
5. Hacer la tabla de pruebas de seguridad con los UUID reales antes de dar acceso a operación.

---

## 10. Cargar tus datos reales

La app **no tiene una base propia ni una tabla de importación**: lee y escribe directamente `imp_incidencias`, `imp_unidades`, `imp_estadias`, `operadores`, `prestamos_material`, `seguimientos` y `cat_tipos_incidencia`. Lo que subes aparece de inmediato en Bitácoras, Unidades, Ficha 360 y los dashboards.

### Formas de cargar

1. **Dashboard · Incidencias → Subir CSV de incidencias** → `imp_incidencias`.
2. **Dashboard · Estadías → Subir CSV de estadías** → `imp_estadias`.
3. **Respaldo → Importar** → elegir `Incidencias`, `Estadías` o `Unidades`.
4. **Supabase → Table Editor → Import data from CSV** en la tabla correspondiente.

> En **Unidades**, la carga actualiza la fila por `ID ECO` (no duplica unidades); las filas sin `ID ECO` se ignoran. En **Incidencias** y **Estadías**, la carga agrega filas.

### Encabezados exactos

**`imp_incidencias`** (18 columnas del reporte):

```text
OPERADOR, NO. EMPLEADO, FECHA, HORA, INCIDENCIA, UNIDAD, REMOLQUE 1, REMOLQUE 2,
UBICACION, COORDENADAS, TIPO DE CONTACTO, REPORTANTE, ¿OP CONTESTO?, COMENTARIOS,
NO. DE SINIESTRO, AJUSTADOR, RESPONSABILIDAD, CARGO A CUENTA DE
```

Columnas internas que la app agrega sola: `id`, `estatus`, `causa_raiz`, `accion_correctiva`, `validacion_supervisor`, `creado_en`, `creado_por`, `actualizado_en`, `actualizado_por`.

**`imp_unidades`** (11 columnas):

```text
ID ECO, PROVEEDOR, MARCA, MODELO, N° DE SERIE, N° MOTOR, PLACAS, POLIZA,
VIGENCIA A.E, SERVIDOR DE GPS, ESTATUS
```

El `°` de `N°` es UTF-8 U+00B0; no lo cambies por `º` ni por `No.`. La columna `foto` la llena la app.

**`imp_estadias`** (8 columnas):

```text
Fecha, Unidad, Operador principal, Autorizadas, % Autorizadas,
No Autorizadas, % No Autorizadas, Total
```

**`prestamos_material`** (8 campos operativos):

```text
Operador, No. Empleado, Fecha del Préstamo, Condiciones del Préstamo,
Fecha de Entrega, Condiciones de la Entrega, Estatus, Comentario
```

`Estatus` solo acepta `Prestamo`, `Entregado` o `Reposicion`.

### Reglas de captura

- Las fechas pueden venir como `AAAA-MM-DD`, ISO o serial de Excel; la app las interpreta.
- `COORDENADAS` debe ser un par `lat, lng` dentro de México. Si no, el mapa estima la ubicación con `UBICACION`.
- Los nombres de operadores se guardan tal como se capturan; en dashboards se muestran en MAYÚSCULAS.
- No hay que ejecutar ningún “mapa” después de subir: la tabla destino ya es la tabla que usa la app.
- `operadores.id` es el **número de empleado** (texto). Se pueden crear desde Bitácoras → **Nuevo operador → Crear** o desde **Table Editor**.
- El scorecard compara el número de empleado sin ceros a la izquierda (`00412` = `412`), igual que la vinculación de la app.
- `seguimientos.id_incidencia` guarda el `id` de la fila de `imp_incidencias` como texto. No hay llave foránea hacia tablas viejas.

### Verificación

```sql
select
  (select count(*) from public.operadores) as operadores,
  (select count(*) from public.imp_incidencias) as incidencias,
  (select count(*) from public.imp_unidades) as unidades,
  (select count(*) from public.imp_estadias) as estadias,
  (select count(*) from public.prestamos_material) as prestamos,
  (select count(*) from public.seguimientos) as seguimientos,
  (select count(*) from public.v_scorecard_90) as scorecard;
```

---

## 11. Mapa de calor geográfico (Dashboard · Incidencias)

El mapa usa **Leaflet 1.9.4 + leaflet.heat 1.0.0** empaquetados localmente. Solo pide los mosaicos públicos de **Esri**, así que necesita internet para el fondo; los marcadores funcionan con la data de Supabase.

- Coordenadas: usa `COORDENADAS` cuando es un par válido dentro de México; si no, estima desde `UBICACION` con el diccionario de `lib/geo.ts` y el popup indica “coord. estimada”.
- Los IDs numéricos en `COORDENADAS` se ignoran.
- El popup muestra tipo, ubicación, fecha, hora y operador; los textos del dashboard se ven en MAYÚSCULAS por CSS.
- Los filtros de Incidencias son **30 días / 90 días / 12 meses / Personalizado**, **Corredor** y **Tipo de incidencia**.
- Si el fondo no carga, revisar que la CSP de `app/layout.tsx` incluya `https://server.arcgisonline.com` en `img-src`.

---

## 12. Captura desde Bitácoras

- **Nuevo operador** despliega **Crear**, **Subir CSV** y **Vincular incidencias**.
- **Crear** captura **Nombre del operador** y **Número de empleado**; el número se guarda en `operadores.id`.
- **Subir CSV** acepta `OPERADOR,NO. EMPLEADO` y agrega solo números nuevos.
- **Vincular incidencias** enlaza las incidencias sin número de empleado por nombre o por número; la comparación ignora acentos, mayúsculas y el orden.
- Cada operador se muestra en una tarjeta clicable con iniciales, nombre, unidad/base, semáforo, incidencias del mes, abiertas, última incidencia y contacto/material.
- **Incidencia** abre el modal de captura; guarda directo en `imp_incidencias` con `estatus = 'abierta'`.
- **Préstamo de material** guarda los 8 campos en `prestamos_material`.
- **Editar** guarda teléfono, contacto de emergencia y parentesco en `operadores`.
- **No. de Siniestro** y **Ajustador** se habilitan para `Percance`, `Volcadura`, `Cristalazo` y `Vandalismo`.
- Los iconos de escritura solo aparecen con **Agregar y modificar**. El perfil de solo lectura puede consultar la Ficha 360, pero no captura, no presta y no edita.

---

## 13. Usuarios y permisos

Los permisos viven en `public.perfiles` y se aplican en la interfaz y en RLS.

| Usuario | Rol | Región | Agregar / modificar | Respaldos | Administrar usuarios |
| --- | --- | --- | --- | --- | --- |
| Jose Cedillo | Coordinador de Seguridad | Todas | Sí | No | No |
| Yair Cortes | Coordinador de Seguridad | Todas | Sí | No | No |
| Gilberto Monreal | Jefe de Seguridad | Todas | No (solo ver) | No | No |
| Melany Ortega | Desarrollador | Todas | Sí | Sí | Sí |

- El paso **14** asigna esos permisos por **nombre** en `perfiles`. También reconoce nombres con punto, guion o guion bajo (`jose.cedillo`).
- La sesión real usa **Supabase Auth** con correo y contraseña. El `id` de `perfiles` debe ser el **UUID** del usuario de Auth.
- **Usuarios y permisos** aparece solo con **Administrar usuarios**. Ahí Melany puede dar de alta un perfil con el UUID de Auth, editar rol/regiones/permisos, activar o desactivar, dar de baja el perfil y administrar los tipos de incidencia.
- La contraseña y el alta real del usuario de Auth se hacen en **Supabase → Authentication → Users**; la app no usa `service_role`.
- El paso **11** es el candado del servidor: aunque alguien llame la API directamente, solo los perfiles con **Agregar y modificar** pueden insertar o actualizar. El perfil de solo lectura únicamente puede leer.

---

## 14. Esquema único de 8 tablas + 1 vista

| Tabla / vista | Uso | Columnas principales |
| --- | --- | --- |
| `cat_tipos_incidencia` | Tipos del formulario | `codigo`, `descripcion`, `critica` |
| `imp_estadias` | Dashboard · Estadías | `Fecha`, `Unidad`, `Operador principal`, `Autorizadas`, `% Autorizadas`, `No Autorizadas`, `% No Autorizadas`, `Total` |
| `imp_incidencias` | Dashboard · Incidencias, Bitácoras, Ficha 360, Scorecard | Las 18 columnas del reporte + `id`, `estatus`, cierre y auditoría |
| `imp_unidades` | Contenedor Unidades | `ID ECO`, `PROVEEDOR`, `MARCA`, `MODELO`, `N° DE SERIE`, `N° MOTOR`, `PLACAS`, `POLIZA`, `VIGENCIA A.E`, `SERVIDOR DE GPS`, `ESTATUS`, `foto` |
| `operadores` | Personas y búsquedas | `id` (número de empleado), `nombre`, `unidad`, contacto y métricas |
| `perfiles` | Accesos, roles, regiones y permisos | `id` (UUID de Auth), `nombre`, `rol`, `region`, `regiones`, `activo`, permisos |
| `prestamos_material` | Préstamo de material | `operador`, `no_empleado`, fechas, condiciones, `estatus`, `comentario` |
| `seguimientos` | Cierre y línea de tiempo | `id_incidencia`, `fecha_hora`, coordinador, protocolo, cierre |
| `v_scorecard_90` | Scorecard de 90 días | Totales por operador y por tipo |

No existen tablas de importación paralelas. `imp_incidencias`, `imp_unidades` e `imp_estadias` son las tablas definitivas.

---

## 15. Publicar esta versión

Sube a GitHub los archivos modificados: `components/AdminView.tsx`, `components/BitacorasView.tsx`, `components/BotonCargaCSV.tsx`, `components/Dashboards.tsx`, `components/Ficha360View.tsx`, `components/Icons.tsx`, `components/RespaldoView.tsx`, `components/Shell.tsx`, `components/UnidadesView.tsx`, `lib/auth.ts`, `lib/dataService.ts`, `lib/types.ts`, `next.config.ts`, `README.md`, `GUIA.md` y la carpeta `supabase/pasos/` completa (`paso_01` a `paso_16`). Después espera a que el workflow de Pages termine en verde y abre la URL final con **Ctrl+F5**.

> **Importante:** en GitHub, `supabase/pasos/` debe quedar **solo** con los 21 archivos nuevos. Borra los pasos anteriores (`paso_16_camaras_s47.sql` … `paso_55_...`) para que nadie ejecute el circuito viejo. La carpeta `supabase/_legacy/` es solo archivo local: no hace falta subirla. Si usas `github.dev` (tecla `.` en el repositorio), puedes borrar la carpeta `pasos` vieja y arrastrar la nueva de una vez.
