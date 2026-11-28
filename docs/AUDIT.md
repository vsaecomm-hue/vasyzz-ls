# Auditoría previa a la Fase 2 · 28-11-2026

Todo lo indicado se ha **ejecutado y comprobado**, no solo revisado leyendo código.

| # | Punto | Resultado | Cómo se comprobó |
|---|---|---|---|
| 1 | Estructura del proyecto | ✅ | `app/` (rutas), `features/<módulo>/` (queries + actions + UI), `components/ui`, `lib/`, `supabase/migrations`, `tests/` |
| 2 | Pantallas de la Fase 1 | ✅ | E2E Playwright en iPhone 15 Pro: 29 comprobaciones (registro, 8 registros rápidos, validación, Overview, Health, Gym, Finance, Progress, Más, Ajustes, borrar, buscar, exportar, cerrar sesión, 0 errores de consola) |
| 3 | Supabase preparado | ✅ local · ⏳ producción | Stack local real (Postgres 17, Auth, Storage). El proyecto en la nube aún no tiene el esquema aplicado (ver README → Puesta en producción) |
| 4 | Tablas por migraciones | ✅ | 7 migraciones versionadas; `supabase db diff` = sin desviaciones; 45 tablas, 66 claves foráneas (19 compuestas con `user_id`) |
| 5 | RLS | ✅ | 45/45 tablas con RLS forzado y 4 políticas; rol anónimo sin privilegios; vistas `security_invoker`; prueba con 2 usuarios: ninguno lee ni escribe datos del otro |
| 6 | Autenticación | ✅ | Registro, login, contraseña errónea (mensaje genérico), redirección abierta bloqueada, lista de emails permitidos (también contra la API directa), confirmación por email probada con Mailpit, cierre de sesión |
| 7 | TypeScript / build | ✅ | `tsc` 0 errores, ESLint 0 avisos, `next build` limpio; todas las rutas privadas dinámicas |
| 8 | iPhone | ✅ | iPhone SE / 15 Pro / 15 Pro Max: sin desbordes horizontales, inputs ≥16 px (sin zoom), safe areas, hojas inferiores desplazables, objetivos táctiles ≥24 px, icono de pantalla de inicio |
| 9 | Variables de entorno | ✅ | `.env.example` + tabla en README (origen, uso y si es secreta) |
| 10 | Datos ficticios | ✅ (corregido) | Sin mocks en el código; objetivos predefinidos eliminados de las cuentas nuevas |

## Corregido durante la auditoría

1. **Confirmación por email rota en producción** (crítico): Supabase envía `?code=` (PKCE) y la ruta solo aceptaba `token_hash`. Ahora acepta ambos; probado de punta a punta con email real local.
2. **Objetivos inventados**: las cuentas nuevas recibían 10.000 pasos, 2,5 L, 8 h y 4 entrenos como "tus objetivos". Ahora empiezan vacíos y el Overview pide definirlos.
3. **Content-Security-Policy** añadida (faltaba).
4. **Cookie de sesión `Secure`** en HTTPS.
5. **`pg_trgm` movida** del esquema `public` a `extensions` (aviso del linter de Supabase).
6. **Icono de iPhone y favicon** propios (era el de la plantilla de Next.js).
7. iPhone SE: botón «+» que se comprimía, enlaces de texto con poca área táctil, fecha de cabecera en 3 líneas.
8. URLs de redirección locales de Auth.

## Pendiente (no bloquea la Fase 2)

- **Guardar el código en GitHub**: solo existe en el contenedor (hay un commit local y un `.tar.gz`).
- **Supabase producción** y **Vercel**: pasos exactos en el README.
- **Supabase MCP**: token rechazado (401 por formato). Regenerar PAT `sbp_…` y guardarlo sin la palabra `Bearer`.
- Fase 5 (ya previsto): PWA instalable/offline, push, 2FA, borrado de cuenta, backups, CSP con nonces.
- Aceptado por diseño: la cookie de sesión no es `httpOnly` (requisito de `@supabase/ssr`); mitigado con CSP y sin scripts de terceros.
