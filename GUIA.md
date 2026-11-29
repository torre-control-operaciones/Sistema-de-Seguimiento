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

1. En el proyecto, abrir **SQL Editor** (icono de base de datos a la izquierda).
2. Clic en **New query** y luego **Ctrl+A → Supr** para dejar el editor realmente vacío.
3. Abrir el archivo `supabase/schema.sql` **directamente desde el repositorio/disco** (no desde un mensaje de chat anterior). Usa **Raw** o **Descargar archivo**; no selecciones texto con el ratón.
4. Pegar y comprobar que la primera línea del editor es `-- >>> INICIO DEL ARCHIVO COMPLETO (v3) <<<` y la última `-- <<< FIN DEL ARCHIVO COMPLETO (v3) >>>`. Si no aparecen, copiaste solo un fragmento: vuelve a empezar.
5. Clic en **Run**.
6. Verificar que no haya errores. Debe terminar con `Success. No rows returned` o mensajes de creación.
7. Si ya se había ejecutado antes, no pasa nada: el principio del script elimina solo los objetos creados por él y vuelve a crearlos (es repetible).

El script crea: tablas, RLS, políticas por rol, índices, vistas con `security_invoker = true`, bucket privado `fotos-unidades` y **solo datos de demostración** (30 operadores, 20 unidades, 150 incidencias de 12 meses, 24 seguimientos, 120 eventos de velocidad y 20 cámaras).

---

## 3. Deshabilitar registro público y crear usuarios

1. En Supabase: **Authentication → Providers → Email**.
2. Dejar **Email** habilitado pero desactivar **Confirm email**.
3. En **Authentication → Settings**, desactivar **Allow new users to sign up** (registro público).
4. En **Authentication → Users**, usar **Add user → Create manual user** (NO “Invite user”, para evitar correo de confirmación):
   - `supervisor@demo.local` / contraseña propia (guardarla en un gestor)
   - `coordinador@demo.local` / contraseña propia
   - `gerencia@demo.local` / contraseña propia
5. En **Table Editor → perfiles**, cambiar el `rol`:
   - supervisor → `supervisor`
   - coordinador → `coordinador`
   - gerencia → `gerencia`
   - dejar `activo = true`.
6. El trigger `on_auth_user_created` crea el perfil automáticamente con rol `coordinador`; por eso el paso 5 es obligatorio.

> El supervisor crea y administra usuarios desde el panel de Supabase en el navegador. No existe registro público en la app. La app solo usa Supabase Auth con correo y contraseña; el botón de huella dice **Próximamente**.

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

> Si los secretos no están configurados, el sitio funciona en **modo demostración** con los usuarios locales `coordinador`, `supervisor` y `gerencia`, contraseña `1234`. Ese modo usa datos de ejemplo en memoria, no datos reales.

---

## 7. Pruebas de seguridad (obligatorias antes de operar)

| Prueba | Cómo hacerla | Resultado esperado |
| --- | --- | --- |
| Sin sesión no se ve nada | Abrir la URL en una ventana de incógnito sin iniciar sesión | Aparece la pantalla de acceso; no se muestran operadores ni incidencias |
| Usuario inactivo no ve nada | En `perfiles`, poner `activo = false` a un usuario e intentar entrar | Mensaje “Tu usuario está inactivo” y sin datos |
| Registro público cerrado | Probar “Crear cuenta” / `signUp` desde cliente | No se permite crear cuentas |
| Coordinador no cierra incidencias | Entrar como coordinador y buscar “Cerrar incidencia” | Botón ausente; un `UPDATE` directo a `incidencias` falla por RLS |
| Gerencia solo lee | Entrar como gerencia | No hay botones de guardar, cerrar ni cargar fotos; un `INSERT` directo falla por RLS |
| Nadie edita ni borra seguimientos | En SQL Editor, como usuario autenticado, intentar `UPDATE seguimientos` y `DELETE FROM seguimientos` | Ambos fallan: no hay políticas `UPDATE` ni `DELETE` |
| Sin borrado en ninguna tabla | Intentar `DELETE` en cualquier tabla | falla: no hay políticas de `DELETE` |
| Sin acceso anónimo | Con la clave anon sin sesión, consultar `incidencias` | 0 filas / acceso denegado |
| Cierre completo | Como supervisor, intentar cerrar sin causa raíz, acción correctiva o validación | El `UPDATE` falla por el `WITH CHECK` |
| Auditoría | Crear una incidencia y revisar `auditoria` | Queda registrado actor y momento |

Simulación rápida de RLS desde SQL Editor (sustituir `<UUID>` por el `id` real de `auth.users`):

```sql
select set_config('request.jwt.claims', '{"sub":"<UUID>","role":"authenticated"}', true);
set local role authenticated;
select count(*) from public.incidencias;
```

Repetir con el UUID de coordinador, supervisor y gerencia.

---

## 8. Límites del plan gratuito y respaldo

- Base de datos: **500 MB**. Consultas paginadas y filtradas por fecha; hay índices en fecha, operador, tipo, estatus y región.
- Archivos: **1 GB total / 50 MB por archivo**. Las fotos se comprimen en el navegador a **150 KB o menos** y se guardan en un bucket privado.
- Transferencia: **5 GB al mes**.
- Pausa tras **7 días sin actividad**; la interfaz avisa si una consulta tarda más de 4 segundos.
- **Sin respaldos automáticos**. En la pantalla **Respaldo** (solo supervisor):
  - “Descargar todas las tablas” genera un CSV por tabla y registra la fecha.
  - Muestra “Último respaldo: hace X días” y avisa si pasan más de 7 días.
  - Importa CSV de la casa de seguridad en lotes; el `ID_Externo` único ignora duplicados.

---

## 9. Qué es demostración y qué falta para datos reales

### Demostración
- Los 30 operadores, 20 unidades, 150 incidencias, 24 seguimientos, 120 eventos de velocidad y 20 cámaras del SQL.
- Los usuarios `coordinador`, `supervisor` y `gerencia` con contraseña `1234` cuando no hay variables de entorno.
- La calificación del proveedor, las metas y los pesos se pueden editar solo en memoria.
- Las fotos se guardan como `data:` local en modo demo; en Supabase se suben al bucket privado.

### Falta para operar con datos reales
1. Ejecutar el SQL y crear los usuarios reales en Supabase.
2. Configurar los dos secretos `NEXT_PUBLIC_*` y redesplegar.
3. Sustituir los datos demo por los reportes reales de la casa de seguridad mediante **Respaldo → Importar CSV** (o cargas directas en SQL Editor con `ID_Externo` único).
4. Definir los corredores y regiones reales en `cat_corredores`.
5. Ajustar metas y pesos del proveedor en `cat_parametros` con rol de supervisor.
6. Formalizar el procedimiento de creación de usuarios: hoy se hace desde el panel de Supabase en el navegador, no desde dentro de la app, porque crear usuarios con `service_role` está prohibido por las reglas del proyecto.
7. Realizar la tabla de pruebas de seguridad con los UUID reales antes de dar acceso a operación.
