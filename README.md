# VASYZZ LS

**YOUR LIFE. YOUR DATA. YOUR RULES.** — Centro de control personal: salud, nutrición, entrenamiento, finanzas, negocio y productividad.

Stack: Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Supabase (Postgres + Auth + Storage) · Recharts.
Arquitectura, modelo de datos y plan de fases: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Variables de entorno

| Variable | Dónde se usa | De dónde sale | ¿Secreta? |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | servidor y navegador | Supabase → Project Settings → Data API → *Project URL* | No |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | servidor y navegador | Supabase → Project Settings → API Keys → *Publishable key* (`sb_publishable_…`) | No (protegida por RLS) |
| `NEXT_PUBLIC_SITE_URL` | enlaces de email, cookie `Secure`, CSP | tu dominio, p. ej. `https://vasyzz-ls.vercel.app` | No |
| `SUPABASE_SECRET_KEY` | solo servidor: recordatorios, Apple Health, borrado de cuenta | Supabase → API Keys → *Secret key* (`sb_secret_…`) | **Sí** — nunca con prefijo `NEXT_PUBLIC_` |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | notificaciones push (navegador) | `npx web-push generate-vapid-keys` → *Public Key* | No |
| `VAPID_PRIVATE_KEY` | notificaciones push (servidor) | el mismo comando → *Private Key* | **Sí** |
| `VAPID_SUBJECT` | notificaciones push | `mailto:` + tu email (lo exige el estándar Web Push) | No |
| `CRON_SECRET` | protege `/api/cron/reminders` | `openssl rand -hex 32` (mín. 24 caracteres) | **Sí** |
| `ANTHROPIC_API_KEY` | solo servidor (asistente IA) | console.anthropic.com → *API Keys* → *Create Key* | **Sí** — nunca con prefijo `NEXT_PUBLIC_`. Sin ella el asistente muestra «sin configurar» |
| `AI_MODEL` | opcional | por defecto `claude-opus-5-5` | No |
| `AI_PROVIDER` | opcional | por defecto `anthropic` (preparado para añadir otros) | No |

Plantilla: [`.env.example`](.env.example). `.env.local` está en `.gitignore`.

Servicios externos de la Fase 2 (sin claves): **Open Food Facts** (`world.openfoodfacts.org`, `search.openfoodfacts.org`), llamado solo desde el servidor. Si tu hosting restringe la salida a internet, permite esos dos dominios.

## Desarrollo local

Requisitos: Node 20+, Docker.

```bash
npm install
npx supabase start            # Postgres + Auth + Storage locales; aplica las migraciones
cp .env.example .env.local    # pega la URL y la publishable key que imprime `supabase start`
npm run dev                   # http://localhost:3000
```

Comprobaciones:

```bash
npm run check                 # TypeScript + ESLint + build de producción
npm run test:db               # aislamiento RLS + cálculos (transacción con rollback)
npm run build && npm start    # y en otra terminal:
npm run test:e2e              # flujo completo en iPhone emulado (Playwright)
npm run test:e2e:assistant    # estadísticas + asistente contra un doble de pruebas local de la API
npm run test:e2e:phase5       # suplementos, PWA, push, 2FA, borrado, copias, Apple Health
                               # (arranca la app con NODE_EXTRA_CA_CERTS=<cert del servidor push de pruebas>)
                               # (arranca la app con ANTHROPIC_BASE_URL=http://127.0.0.1:4010 ANTHROPIC_API_KEY=test)
```

## Puesta en producción

### Supabase (supabase.com/dashboard → tu proyecto)

1. **Aplicar el esquema** desde tu ordenador:
   ```bash
   npx supabase login
   npx supabase link --project-ref <REF-DE-TU-PROYECTO>
   npx supabase db push          # aplica supabase/migrations/* (aditivas, no borran datos)
   ```
2. **Authentication → URL Configuration**
   - *Site URL*: `https://<tu-dominio>`
   - *Redirect URLs*: añade `https://<tu-dominio>/auth/confirm`
3. **Authentication → Sign In / Providers → Email**: deja activado *Confirm email*.
4. **Hacerla privada** (las dos capas):
   - SQL Editor → `insert into private.signup_allowlist (email) values ('tu-email@dominio.com');`
   - Cuando ya hayas creado tu cuenta: *Authentication → Sign In / Providers → desactivar "Allow new users to sign up"*.
5. **Email**: el servidor de correo por defecto de Supabase solo envía a los miembros de tu organización y con un límite muy bajo por hora. Para una sola persona basta; si no te llega el email, configura un SMTP propio en *Authentication → Emails → SMTP Settings* (p. ej. Resend).
6. Opcional recomendado: *Authentication → Policies* → longitud mínima de contraseña 8+ y protección contra contraseñas filtradas (si tu plan la incluye).
7. **2FA**: *Authentication → Multi-Factor* → activa *TOTP (App Authenticator)*. Después actívala en la app: Ajustes → Seguridad.
8. **Recordatorios cada 5 minutos** (pg_cron + pg_net, incluidos en el plan gratuito). En *Database → Extensions* activa `pg_cron` y `pg_net`, y en el *SQL Editor* ejecuta (con tu dominio y tu `CRON_SECRET`):
   ```sql
   select vault.create_secret('<TU_CRON_SECRET>', 'cron_secret');
   select cron.schedule('vasyzz-reminders', '*/5 * * * *', $$
     select net.http_get(
       url := 'https://<tu-dominio>/api/cron/reminders',
       headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret'))
     );
   $$);
   ```
   Comprobar: `select * from cron.job_run_details order by start_time desc limit 5;`. (El cron de Vercel no sirve en el plan Hobby: solo permite una ejecución al día.)

### Vercel (vercel.com → Add New → Project)

1. Importa el repositorio de GitHub. *Framework preset*: Next.js (se detecta solo). No cambies los comandos de build.
2. *Environment Variables* (Production y Preview): todas las de la tabla de arriba (las `AI_*` son opcionales). `NEXT_PUBLIC_SITE_URL` con `https://`. Las claves VAPID son tuyas: genéralas una vez y no las cambies (si cambian, hay que volver a activar las notificaciones en cada dispositivo).
3. Deploy. Copia el dominio asignado y ponlo en *Site URL* / *Redirect URLs* de Supabase (paso 2) y en `NEXT_PUBLIC_SITE_URL`; vuelve a desplegar si lo cambiaste.
4. El asistente transmite la respuesta en streaming durante hasta 300 s (`maxDuration`); en el plan Hobby de Vercel el límite efectivo puede ser menor, pero las respuestas normales tardan segundos.
5. Recomendado: *Settings → Functions → Region* cerca de tu proyecto de Supabase (p. ej. `fra1` si Supabase está en Frankfurt).

### iPhone

1. Safari → tu dominio → Compartir → *Añadir a pantalla de inicio*. Ábrela siempre desde ese icono (modo app, sin barras de Safari).
2. Notificaciones (iOS 16.4+, solo desde el icono de inicio): Ajustes de la app → Notificaciones → *Activar notificaciones* → *Enviar prueba*.
3. Apple Health: Ajustes → Datos y copias → *Crear token* y sigue la guía del atajo de iOS que aparece allí.

Sin conexión verás una pantalla «Sin conexión»: por privacidad, ningún dato personal se guarda en el teléfono.
