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
| `SUPABASE_SECRET_KEY` | solo servidor (borrado de cuenta, Fase 5) | Supabase → API Keys → *Secret key* (`sb_secret_…`) | **Sí** — nunca con prefijo `NEXT_PUBLIC_` |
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

### Vercel (vercel.com → Add New → Project)

1. Importa el repositorio de GitHub. *Framework preset*: Next.js (se detecta solo). No cambies los comandos de build.
2. *Environment Variables* (Production y Preview): las 4 primeras de la tabla de arriba, más `ANTHROPIC_API_KEY` para el asistente. `NEXT_PUBLIC_SITE_URL` con `https://`.
3. Deploy. Copia el dominio asignado y ponlo en *Site URL* / *Redirect URLs* de Supabase (paso 2) y en `NEXT_PUBLIC_SITE_URL`; vuelve a desplegar si lo cambiaste.
4. El asistente transmite la respuesta en streaming durante hasta 300 s (`maxDuration`); en el plan Hobby de Vercel el límite efectivo puede ser menor, pero las respuestas normales tardan segundos.
5. Recomendado: *Settings → Functions → Region* cerca de tu proyecto de Supabase (p. ej. `fra1` si Supabase está en Frankfurt).

### iPhone

Safari → tu dominio → Compartir → *Añadir a pantalla de inicio*. (Modo app completo, offline y notificaciones: Fase 5.)
