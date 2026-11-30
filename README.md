# Sistema de Seguimiento · Seguridad Patrimonial

Next.js (App Router, TypeScript) con exportación estática en GitHub Pages y Supabase gratuito. El diseño base se migró sin cambios de tokens, clases ni estructura.

- URL: `https://torre-control-operaciones.github.io/Sistema-de-Seguimiento/`
- Guía completa, paso a paso y 100% en navegador: [`GUIA.md`](./GUIA.md)
- SQL de instalación en 21 pasos pequeños (evita el límite de pegado del SQL Editor): [`supabase/pasos/`](./supabase/pasos/)
- Carga de datos reales desde CSV/Excel: [sección 10 de `GUIA.md`](./GUIA.md#10-cargar-tus-datos-reales-desde-csv--excel)
- Variables públicas de ejemplo: [`.env.example`](./.env.example)

## Pantallas

1. Bitácoras
2. Ficha 360 del operador
3. Unidades
4. Dashboard Incidencias
5. Dashboard Cámaras
6. Dashboard Velocidad
7. Dashboard Estadías (en proceso)
8. Dashboard Proveedor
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
