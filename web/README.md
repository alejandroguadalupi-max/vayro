# Vayro: la web detrás de la funda NFC (Next.js 16 + Supabase)

Vayro vende fundas para el móvil con un chip NFC que abre la tarjeta de su dueño. Esta web es esa tarjeta (modos Social, Night y Business, con «Guardar contacto» y teléfono), la agenda de tarjetas guardadas por categoría, el escáner de QR para quien no tiene NFC, el calendario de encuentros, las ligas Night entre amigos y la pausa del perfil.
La estrategia de producto está en `../docs/TAP_estrategia_producto.md`.

## Puesta en marcha

Requisitos: Node 22 y una de estas dos opciones:
- Docker Desktop, para Supabase local.
- Un proyecto de Supabase en la nube.

### Opción A: Supabase local (recomendada para desarrollar)

```bash
npm install
# Arranca Docker Desktop antes del siguiente paso.
npm run db:start                # imprime la URL, la publishable key y la secret key
cp .env.example .env.local      # pega esas claves y genera TAP_SECRET (≥ 32 caracteres)
npm run dev
```

- `npm run db:reset` vuelve a aplicar `supabase/migrations/` y `supabase/seed.sql`.
- Los emails de acceso no salen a internet. Llegan a Mailpit, en http://127.0.0.1:54324.

Para generar `TAP_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

### Opción B: Supabase en la nube

1. Crea el proyecto en la región UE (Frankfurt o París) y ejecuta `npx supabase link --project-ref <ref>`.
2. Ejecuta `npx supabase db push`, o pega cada archivo de `supabase/migrations/` en el SQL Editor, en orden. El seed no se aplica en producción.
3. Configura la autenticación en el dashboard:
   - En Authentication → URL Configuration, pon tu dominio como Site URL y añade `https://tu-dominio/auth/confirm` a las Redirect URLs.
   - En Authentication → Email Templates, usa el contenido de `supabase/templates/magic_link.html` para «Magic Link» y para «Confirm signup». El enlace debe usar `token_hash`.
   - Configura un SMTP propio (Resend, Postmark…). El SMTP de Supabase solo sirve para pruebas.
4. Rellena `.env.local`, o las variables del hosting, siguiendo `.env.example`.

### Fundas de prueba (seed local)

| Código de funda | Código de activación |
|---|---|
| `4H9JD2` | `K7M2QX` |
| `8F3K2Q` | `T4P7WN` |

El chip NFC lleva grabada la URL `https://tu-dominio/c/4H9JD2`.
Para activar una funda, toca el chip o abre `/c/4H9JD2`, que lleva a `/activar?code=4H9JD2`, o ve a Ajustes → Fundas, y escribe el código de activación impreso en la caja.

## Scripts

| Script | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción (necesita las dos variables `NEXT_PUBLIC_SUPABASE_*`) |
| `npm test` | Tests unitarios con Vitest: modos y horarios, visibilidad, vCard, agenda, tokens |
| `npm run typecheck` / `npm run lint` | TypeScript y ESLint |
| `npm run db:start` / `npm run db:reset` | Supabase local |
| `npm run db:types` | Genera tipos de la base local (todavía no se usan; los tipos están escritos a mano en `src/lib/profile.ts`) |

## Arquitectura

```
src/
  proxy.ts                 refresca la sesión de Supabase (en Next 16, proxy sustituye a middleware)
  lib/
    profile.ts             lógica pura: modos, horario en la zona del dueño, visibilidad, toPublic()
    validation.ts          esquemas zod de todos los formularios
    tokens.ts              token HMAC de 2 h que prueba un toque reciente; hash de IP
    dal.ts                 sesión y perfil propio (cacheados por petición)
    public-profile.ts      lectura del perfil público con la secret key (solo servidor)
    supabase/              clientes de servidor, de navegador y admin
  app/
    c/[code]               URL grabada en el chip → /@handle?via=nfc&t=token
    q/[handle]             QR → /@handle?via=qr
    u/[handle]             perfil público (se sirve como /@handle mediante un rewrite)
    (app)/                 zona privada: panel, editor, modos, contactos, ajustes
    login, auth/confirm    enlace mágico + código de 6 dígitos
    onboarding, activar
supabase/
  migrations/              esquema, RLS, triggers y RPC
  seed.sql                 fundas de prueba
  templates/               email de acceso
```

### Decisiones de seguridad y privacidad

- **La clave pública no lee nada.** RLS permite a cada usuario leer y escribir solo sus filas. El perfil público lo lee el servidor con la secret key, y `toPublic()` lo recorta al modo activo antes de renderizarlo. Ningún dato oculto llega al HTML.
- **El escaneo no da consentimiento.** Tocar la funda solo abre una página. Para recibir datos de quien escanea hace falta que esa persona envíe los suyos (botón «Enviar los míos») y que el dueño acepte la solicitud.
- **Nadie sabe quién le ha escaneado.** El contador de visitas solo guarda la fecha y el canal (nfc, qr o enlace), y se puede apagar.
- **Política de solicitudes.** El dueño elige entre «cualquiera», «solo tras un toque» (requiere el token HMAC del chip, válido 2 h) y «nadie». Las solicitudes caducan a los 30 días (`purge_expired()`).
- **Bloqueos y límites de envío.** A un remitente bloqueado se le muestra un «enviado» falso, para no revelarle el bloqueo. Hay límites por IP (huella HMAC, nunca la IP en claro) y por usuario. Turnstile es opcional.
- **Fundas.** Activar una funda requiere el código impreso. Se permiten 5 intentos por hora. Una funda perdida se puede desactivar.
- **Derechos RGPD.** El usuario puede exportar todos sus datos en JSON desde Ajustes y borrar su cuenta (cascada, más la retirada de fotos). Al borrar una cuenta, el vínculo `linked_profile_id` desaparece de las agendas ajenas.
- **Cabeceras.** `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`. Los perfiles públicos llevan `noindex`.

## Estado

**Hecho y verificado**
- Lint, typecheck y build de producción pasan.
- Los 26 tests unitarios pasan.
- El servidor arranca. `/`, `/login` y `/desactivada` responden 200, y las rutas privadas redirigen al login.

**Escrito pero sin probar contra una base de datos real**
- Todo lo que toca Supabase: la migración, el login, el onboarding, el editor con subida de foto, las solicitudes, la agenda, los ajustes y la activación de fundas.
- Esto es lo primero que hay que probar con `npm run db:start` y `npm run db:reset`.

**Pendiente (MVP 2 y siguientes)**
- Eventos «Estoy en…» (modo temporal ligado a un evento).
- Resumen semanal y recordatorios por email; ahora mismo los recordatorios solo se ven en el panel.
- Una tarea programada que llame a `purge_expired()` (pg_cron o un cron del hosting).
- Matching de oportunidades en TAP Business.
- Plan Plus con Stripe, pase de Wallet, analítica agregada y moderación de denuncias (las denuncias se guardan, pero no hay panel para revisarlas).
- Tests end-to-end (Playwright) y de RLS contra Supabase local.
