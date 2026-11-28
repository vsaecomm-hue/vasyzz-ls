# VASYZZ LS · Arquitectura

> YOUR LIFE. YOUR DATA. YOUR RULES.

## 1. Arquitectura general

```
iPhone (PWA, Safari)  ─┐
Navegador escritorio  ─┤ HTTPS
                       ▼
        Next.js 16 (App Router, React 19, TypeScript)
        ├─ proxy.ts ............ refresca sesión + protege rutas
        ├─ Server Components ... leen datos (siempre dinámicos, nunca cacheados entre usuarios)
        ├─ Server Actions ...... escriben datos (zod + re-verificación de sesión en cada acción)
        └─ Route Handlers ...... /api/export, /auth/confirm (y en el futuro /api/ai, /api/health/ingest)
                       │  cliente Supabase con la clave *publishable* + cookie del usuario
                       ▼
        Supabase
        ├─ Auth ........ email + contraseña (JWT verificado con getClaims)
        ├─ PostgreSQL .. RLS en TODAS las tablas personales; vistas security_invoker; RPC get_overview
        └─ Storage ..... bucket privado `progress-photos/<user_id>/…`
```

**Decisiones técnicas clave**

| Decisión | Alternativas | Elegida y por qué |
|---|---|---|
| Render | Cache Components / ISR / dinámico | **Dinámico por petición.** Todo es dato privado; cachear no aporta y añade riesgo de fuga entre sesiones. |
| Escrituras | API REST propia / cliente Supabase en navegador / Server Actions | **Server Actions**: validación en servidor, sin exponer lógica, funcionan sin JS. |
| Seguridad de datos | Filtros en código / RLS | **RLS en la BD** (y además filtros en código). Aunque haya un bug en la app, la BD no devuelve datos de otro usuario. |
| Duplicados | Debounce en UI / idempotencia en BD | **Ambos**: botón deshabilitado mientras envía + `client_id` único por envío con `UNIQUE (user_id, client_id)`. Registros "uno por día" (peso, sueño, actividad) usan `UNIQUE (user_id, día)` + upsert. |
| Dashboard | N consultas / 1 RPC | **1 RPC `get_overview(day)`** con `SECURITY INVOKER` (respeta RLS). Una sola ida y vuelta. |
| "Hoy" | Fecha del servidor (UTC) / zona del usuario | **Zona horaria del perfil** (por defecto Europe/Madrid). |
| IA (Fase 4) | Llamar al modelo desde el cliente / servidor | **Servidor**, con interfaz `AIProvider` intercambiable y *tool calling* sobre consultas SQL predefinidas (el modelo nunca inventa cifras: solo resume lo que devuelven las herramientas). |
| Apple Health | Simularlo / app nativa | **App nativa iOS (Fase 5+)** que envía muestras a `/api/health/ingest`. Ya preparado: columnas `source` + `external_id` únicos. No se simula nada. |

## 2. Estructura de carpetas

```
src/
├─ app/
│  ├─ layout.tsx                 raíz: fuentes, metadatos iOS, ToastProvider
│  ├─ login/                     acceso / registro
│  ├─ auth/confirm/route.ts      enlace de confirmación de email
│  ├─ api/export/route.ts        exportación JSON de todos tus datos
│  └─ (app)/                     zona autenticada (shell + barra inferior)
│     ├─ page.tsx                OVERVIEW
│     ├─ health/ gym/ finance/ progress/ more/ settings/
│     ├─ loading.tsx  error.tsx
├─ components/
│  ├─ ui/                        Card, Button, Field, Sheet, Toast, Progress, List…
│  ├─ layout/                    BottomNav, PageHeader
│  └─ charts/                    gráficos Recharts
├─ features/<módulo>/            queries.ts (lectura) · actions.ts (escritura) · componentes
│  ├─ auth/ overview/ logging/ profile/ productivity/ search/ settings/
├─ hooks/use-action-form.ts      formularios: pending, errores, toasts, idempotencia
├─ lib/                          supabase/, auth (DAL), dates (zonas horarias), format, actions (zod)
├─ types/database.ts             tipos generados desde el esquema real
└─ proxy.ts
supabase/
├─ migrations/                   esquema completo (todas las fases), versionado
└─ tests/rls_test.sql            pruebas de aislamiento RLS y de cálculos
tests/e2e/phase1.mjs             prueba end-to-end en iPhone emulado
```

Cada módulo nuevo = carpeta en `features/` + ruta en `app/(app)/`. Las tablas ya existen.

## 3. Modelo de base de datos

Todas las tablas personales: `user_id uuid not null default auth.uid()` → `auth.users ON DELETE CASCADE`, RLS `owner_select/insert/update/delete` (`user_id = auth.uid()`), `updated_at` automático. Las aplica una única función (`private.secure_owned_table`) para que las reglas sean idénticas en todo el sistema.

| Dominio | Tablas |
|---|---|
| Núcleo | `profiles` (1:1 usuario), `user_targets`, `dashboard_widgets`, `integrations` (estado, **nunca** secretos), `reminders` |
| Nutrición | `foods` (base personal, por 100 g, crudo/cocinado/n.a., código de barras), `food_entries` (snapshot de valores, editable), `saved_meals` → `saved_meal_items` |
| Actividad | `activity_days` (1 por día), `cardio_sessions` (FC, `external_id` para HealthKit) |
| Cuerpo | `body_weights` (1 por día), `body_measurements`, `progress_photos` (ruta en Storage privado) |
| Descanso | `sleep_logs` (1 por noche, horas reales), `water_logs`, `supplements` → `supplement_logs` |
| Gym | `exercises` (biblioteca global de solo lectura + propios), `routines` → `routine_exercises`, `workouts` → `workout_sets` (tipo: calentamiento/normal/dropset/fallo, RPE, descanso) |
| Finanzas | `finance_categories` (con presupuesto), `transactions`, `subscriptions`, `savings_goals` (Bali 2027, Ahorro personal, Tecnología, Capital de negocio) → `savings_movements` |
| Negocio | `biz_suppliers`, `biz_products`, `biz_orders` → `biz_order_items`, `biz_campaigns`, `biz_ad_spend` (Meta/TikTok, diario), `biz_expenses` |
| Productividad | `goals`, `tasks` (→ goal), `events`, `habits` → `habit_logs` |
| Inglés | `english_sessions`, `english_journal`, `english_vocab` |
| IA | `ai_conversations` → `ai_messages` |

**Vistas** (`security_invoker`): `v_daily_nutrition`, `v_exercise_prs` (1RM Epley), `v_weight_weekly`, `v_savings_balance`, `v_biz_daily`.

**Rentabilidad (sin confundir facturación y beneficio):**
- Facturación neta = facturación − reembolsos
- Beneficio bruto = facturación neta − coste producto − envío − comisiones
- Beneficio neto = beneficio bruto − publicidad − otros gastos

## 4. Relaciones e integridad

- Hijos referencian al padre con **FK compuesta `(parent_id, user_id)`** → imposible colgar un registro de una fila de otro usuario, aunque se conozca su id.
- Valores de historial (`food_entries`, `biz_order_items`) guardan **snapshot**: editar un alimento no reescribe el pasado.
- `ON DELETE SET NULL (col)` donde el hijo debe sobrevivir (p. ej. borrar una categoría no borra gastos).
- `CHECK` de rangos en todas las magnitudes (peso 20–400 kg, % grasa 2–70, etc.).

## 5. Autenticación y seguridad

- Supabase Auth (email + contraseña). Cookies httpOnly gestionadas por `@supabase/ssr`.
- `proxy.ts` refresca el token y redirige a `/login`; `/api/*` responde 401.
- Cada Server Action vuelve a verificar la sesión (`authedClient()`), porque son accesibles por POST directo.
- **Lista de emails permitidos en la BD** (`private.signup_allowlist`): si tiene filas, solo esos emails pueden registrarse — bloquea también llamadas directas a la API.
- Claves: solo la *publishable* llega al navegador; la *secret* es solo de servidor y no se usa todavía.
- Cabeceras: Content-Security-Policy, HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`; respuestas privadas con `Cache-Control: private, no-store`.
- Cookie de sesión `Secure` + `SameSite=Lax` en HTTPS. Confirmación de email por PKCE (`/auth/confirm?code=…`) o `token_hash`.
- Cuentas nuevas **sin objetivos predefinidos**: ningún número del dashboard procede de valores que el usuario no haya introducido.
- Fotos: bucket privado, políticas por carpeta `<user_id>/`.

## 6. Diseño

- Fondo `#080A0D`, tarjetas `#171B20`, bordes `#262C34`, texto blanco y plata `#A7B0BA`. Geist + cifras tabulares.
- Colores de dominio/macros validados para daltonismo y contraste ≥ 3:1 sobre la tarjeta.
- Mobile-first: safe areas del iPhone, inputs de 16 px (sin zoom), hojas inferiores nativas (`<dialog>`), sin hover pegajoso, `prefers-reduced-motion`.
- Cada pantalla: estado de carga (skeleton), vacío, error con reintento, toasts de confirmación.

## 7. Fase 2 · decisiones

- **Alimentos de referencia**: tabla compartida de solo lectura (valores medios USDA) para que el registro por texto funcione desde el primer día. Se muestra siempre como *estimación* con su fuente y se copia a tu base personal al usarla.
- **Texto natural**: intérprete determinista (sin IA todavía). Solo divide cantidades y alimentos; el emparejamiento usa datos reales y **nada se guarda sin tu confirmación**. En la Fase 4 se podrá sustituir por el asistente IA sin cambiar la pantalla de confirmación.
- **Open Food Facts**: solo desde el servidor (tu IP y sesión no salen del navegador). Los valores se vuelven a pedir en el servidor al guardar; nunca se confía en los enviados por el navegador. Productos con datos incompletos se descartan.
- **Escáner**: ZXing en el navegador (Safari no tiene `BarcodeDetector`). Requiere HTTPS.
- **Gym en vivo**: cada serie se guarda al instante (idempotente por `client_id`); `workout_exercises` guarda el plan aunque aún no haya series. 1RM estimado con Epley (1–12 reps, sin calentamientos).
- **Fotos**: comprimidas en el iPhone a ≤1600 px, verificadas por *magic bytes* en el servidor, bucket privado y URLs firmadas de 1 h.
- **Seguridad añadida**: ningún registro puede apuntar a un ejercicio privado de otro usuario (política RLS con `private.exercise_visible`); índices en todas las claves foráneas.

## 8. Fase 3 · decisiones

- **Rentabilidad en la base de datos**: la vista `v_biz_daily` define facturación neta, beneficio bruto y neto; el panel, el Overview y los informes usan las mismas fórmulas. Pedidos pendientes o cancelados no cuentan.
- **Publicidad**: un registro por plataforma (+ campaña opcional) y día; volver a guardar el mismo día lo actualiza. ROAS atribuido (lo que dice cada plataforma) separado del ROAS total/MER (tus pedidos reales). Sin conexión a Meta/TikTok/Shopify hasta que la autorices.
- **Suscripciones**: «Registrar cobro» crea el gasto y avanza la fecha (idempotente); el botón solo aparece cuando el cargo está próximo, para evitar dobles cobros accidentales. No hay conexión bancaria.
- **Huchas**: aportaciones positivas y retiradas negativas; no se puede retirar más del saldo.
- **Objetivos conectados**: `goal_progress()` calcula entrenos, minutos de inglés, ahorro, pasos, tareas o cardio del periodo desde los registros reales; Overview y Objetivos leen la misma vista `v_goals`.
- **Hábitos**: rachas y constancia calculadas por una función pura con tests unitarios (días programados, hoy no rompe la racha, hábitos semanales).
- **Vocabulario**: repaso espaciado 1-3-7-14-30-90 días; el mazo del día se fija al empezar.
- **Recordatorios**: se entregarán con notificaciones push (Fase 5); no hay botones de recordatorio que no funcionen.

## 9. Fase 4 · decisiones

- **Estadísticas**: una sola función SQL `get_period_stats(desde, hasta)` calcula todos los módulos para cualquier periodo (semana, mes, año o fechas libres, máx. ~3 años). La página compara siempre con el periodo anterior equivalente y avisa si el periodo está en curso. Las medias de nutrición son **por día registrado** (no se rellenan días vacíos con ceros). Informe imprimible / PDF desde el navegador y exportación CSV (con protección contra inyección de fórmulas).
- **Asistente IA** — alternativas valoradas: (a) agente gestionado por el proveedor, (b) bucle propio sobre la API de mensajes. Elegido **(b)**: los datos nunca salen del servidor salvo el resultado de cada consulta, y el proveedor se puede cambiar implementando una interfaz (`src/lib/ai/types.ts → AIProvider`).
  - **Herramientas de solo lectura** (`features/assistant/tools.ts`): 10 consultas predefinidas (resumen del día, estadísticas de periodo, comidas, peso, entrenos, finanzas, negocio, productividad, inglés, sueño/actividad). Se ejecutan con tu sesión, así que **RLS garantiza que solo ven tus filas**. El modelo no puede escribir SQL ni modificar datos. Cada entrada del modelo se valida con zod antes de ejecutarse.
  - **Sin inventar**: el prompt obliga a consultar antes de dar cifras, a decir «no hay registros» cuando no los hay, y a separar facturación/beneficio.
  - **Privacidad**: al proveedor solo se envían tu pregunta, el historial de esa conversación (últimos 24 mensajes), la fecha/zona/moneda/nombre y los resultados de las consultas. Nunca tu email ni tu id. La clave vive solo en el servidor.
  - **Coste y abuso**: límite de 30 mensajes/hora por usuario (contado en la base de datos), mensajes de máx. 4.000 caracteres, máx. 8 rondas de consultas por respuesta. Mensajes idempotentes (`client_id`) para no duplicar al reintentar.
  - **Modelo**: `claude-opus-5-5` con esfuerzo medio y *fallback* automático del lado del servidor: si el modelo rechaza una petición por seguridad, la API la reintenta con un modelo alternativo dentro de la misma llamada; el modelo que respondió queda guardado en cada mensaje.
  - Conversaciones guardadas en `ai_conversations` / `ai_messages` (RLS), con historial y borrado.

## 10. Fase 5 · decisiones

- **PWA**: manifiesto con iconos (incl. *maskable*), modo *standalone* y accesos directos. El *service worker* solo guarda los archivos estáticos versionados y la página `/offline`; **nunca páginas ni respuestas con datos personales**. Sin conexión se muestra un aviso honesto en vez de datos antiguos.
- **Notificaciones** — alternativas: (a) cron de Vercel (Hobby: 1 vez al día, insuficiente), (b) servicio externo de colas, (c) **pg_cron + pg_net de Supabase** cada 5 min llamando a `/api/cron/reminders` con `CRON_SECRET`. Elegida (c): gratis, dentro de tu propio proyecto y sin terceros.
  - Web Push estándar (VAPID, cifrado `aes128gcm`); en iPhone requiere iOS 16.4+ y la app añadida a la pantalla de inicio.
  - `claim_due_reminders()` calcula lo pendiente en la **zona horaria de cada usuario**, omite lo ya hecho (suplemento tomado, hábito marcado, objetivo de agua alcanzado, tarea completada) y registra la entrega **antes** de enviar: dos ejecuciones solapadas nunca avisan dos veces. Los dispositivos caducados (404/410) se eliminan solos.
  - Recordatorios desde el formulario de cada suplemento o hábito, o personalizados/agua en Ajustes → Notificaciones. Al borrar el elemento se borra su recordatorio (trigger).
- **2FA (TOTP)**: se exige en tres capas. (1) El login pide el código; (2) el proxy redirige cualquier página/API de una sesión sin código a `/login/mfa`; (3) **la base de datos**: una política RLS restrictiva en todas las tablas personales (y en las fotos) exige sesión `aal2` cuando la cuenta tiene 2FA. Aunque alguien tuviera tu contraseña y saltara la app, no leería nada.
- **Borrado de cuenta**: confirmación escribiendo ELIMINAR + contraseña (verificada con un cliente aparte). Borra primero las fotos de Storage y después el usuario; todas las tablas caen en cascada. Usa la clave secreta solo en el servidor.
- **CSP con nonce**: el proxy genera un nonce por petición; solo los scripts marcados por Next.js pueden ejecutarse (`'strict-dynamic'`, sin `'unsafe-inline'` en scripts). Revocados además los privilegios `TRUNCATE/REFERENCES/TRIGGER` que Supabase concede por defecto.
- **Copias de seguridad**: exportación JSON completa + **restauración idempotente** (`restore_backup`, *security invoker*: RLS y 2FA se aplican, cada fila pasa a ser tuya, lo existente no se toca ni se duplica). Las fotos no van en el archivo. Las copias automáticas del servidor dependen del plan de Supabase (Pro: diarias).
- **Apple Health** — Safari no puede leer HealthKit y no hay API web. Opción real y sin app nativa: un **Atajo de iOS** automatizado que envía los datos diarios a `/api/ingest/health` con un **token personal** (solo se guarda su hash SHA-256; revocable). Idempotente por día; lo que escribes a mano nunca se sobrescribe; las filas quedan marcadas con origen `apple_health`. Una app nativa con HealthKit sería el siguiente paso si algún día se quiere sincronización continua.

## 11. Plan por fases

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Estructura, diseño, navegación, auth, Supabase (esquema completo + RLS), Overview, registro rápido (comida, agua, peso, entreno, pasos, sueño, gasto/ingreso, tarea), buscador, ajustes, exportación · auditoría previa a Fase 2 (ver `docs/AUDIT.md`) | ✅ |
| 2 | Nutrición completa (búsqueda, base personal, favoritos, repetir, Open Food Facts, escáner, texto natural con confirmación, gráficos), Fitness, Gym (rutinas, series, PRs, progresión), Body Tracker (medidas, fotos, comparativas) | ✅ |
| 3 | Finanzas (presupuestos, suscripciones, huchas), Business VSA Trends, hábitos/rachas, objetivos, calendario, inglés | ✅ |
| 4 | Asistente IA sobre tus datos, estadísticas y comparativas de periodos, informes | ✅ |
| 5 | PWA instalable + push, endurecimiento de seguridad (2FA, borrado de cuenta, backups), pruebas, preparación Apple Health | ✅ |
