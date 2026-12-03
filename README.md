# Sistema de Seguimiento · Seguridad Patrimonial

Next.js (App Router, TypeScript) con exportación estática en GitHub Pages y Supabase gratuito. El diseño base se migró sin cambios de tokens, clases ni estructura.

- URL: `https://torre-control-operaciones.github.io/TrackView/`
- Guía completa, paso a paso y 100% en navegador: [`GUIA.md`](./GUIA.md)
- SQL de instalación en pasos pequeños (`paso_01` … `paso_16`, menos de 3 KB cada uno): [`supabase/pasos/`](./supabase/pasos/)
- Esquema único: una sola tabla por conjunto de datos (`imp_incidencias`, `imp_unidades`, `imp_estadias`, `operadores`, `prestamos_material`, `seguimientos`, `perfiles`, `cat_tipos_incidencia`) y la vista `v_scorecard_90`. No hay tablas de importación separadas.
- Carga de datos reales desde CSV/Excel: [sección 10 de `GUIA.md`](./GUIA.md#10-cargar-tus-datos-reales-desde-csv--excel)
- Variables públicas de ejemplo: [`.env.example`](./.env.example)

## Pantallas

1. Bitácoras
2. Ficha 360 del operador
3. Unidades
4. Dashboard Incidencias
5. Dashboard Cámaras (sin tabla; estado informativo)
6. Dashboard Velocidad (sin tabla; estado informativo)
7. Dashboard Estadías
8. Dashboard Proveedor (sin tabla; estado informativo)
9. Respaldo

## Arranque local (opcional)

Si se tiene Node instalado:

```bash
npm install
npm run dev
```

Sin variables `NEXT_PUBLIC_SUPABASE_*` el sistema entra en **modo demostración**: `coordinador` o `gerencia`, contraseña `1234`.

## Seguridad

- Sin API routes, server actions, middleware ni SSR.
- RLS en todas las tablas; sin acceso anónimo.
- Históricos de solo agregar; sin `DELETE` en ninguna tabla.
- CSP por meta, cierre por inactividad y texto saneado por React.
- Nunca se usa `service_role`.

Ver la tabla completa de pruebas en [`GUIA.md`](./GUIA.md#7-pruebas-de-seguridad-obligatorias-antes-de-operar).
