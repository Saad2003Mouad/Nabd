# Vercel deployment audit

**Status: proposal only.** The repository contains two standalone Next.js applications. The Vercel team/project settings were not available for inspection, so this proposal must not be treated as a verified or production-ready deployment.

## Repository facts

- `apps/web` is the Next.js 16 web application. Its site, patient, doctor, organization, and admin screens are routes within this one application.
- `services/api` is a separate Next.js 16 API application. Its handlers live under `/api/v1/*`.
- Both applications share workspace packages in the monorepo. The API has its own package and runtime on port 4000 locally; the web app runs on port 3000.
- `apps/mobile` is a client app scaffold, not a Vercel request service.
- The web code calls the API through same-origin `/api/v1/*` routes. There is no server-side web-to-API call that needs a private service binding.
- `apps/web/next.config.ts` proxies `/api/*` to `NABD_API_URL` only for local development. On Vercel it disables that proxy, expecting the platform-level route to own `/api/*`.

## Proposed Vercel Services configuration

This matches Vercel's documented `services` and top-level rewrite shape. It is appropriate only if the Vercel project can use the Services framework setting. Services are a beta feature; that project setting and account availability must be confirmed in the Vercel dashboard.

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "services": {
    "web": {
      "root": "apps/web",
      "framework": "nextjs"
    },
    "api": {
      "root": "services/api",
      "framework": "nextjs"
    }
  },
  "rewrites": [
    {
      "source": "/api/(.*)",
      "destination": {
        "service": "api"
      }
    },
    {
      "source": "/(.*)",
      "destination": {
        "service": "web"
      }
    }
  ]
}
```

### Services and routes

| Service | Root | Framework | Public path |
| --- | --- | --- | --- |
| `web` | `apps/web` | Next.js | `/(.*)` after the API rule |
| `api` | `services/api` | Next.js | `/api/(.*)` |

Specific API paths are matched first. Vercel passes the original `/api/...` path into the API service, which matches the existing route handlers. Unmatched API requests receive the API service's own 404; they do not fall through to the website.

Both services receive public HTTP traffic in this design. Patient and administrative endpoints still need backend authentication and authorization. The web service calls the API through the public same-origin `/api` path, so no private binding is needed. The existing `NABD_API_URL` binding should be removed if this proposal is approved; Vercel-generated binding variables are only useful when server-side code makes an internal service call.

### Environment variables

Required at runtime for both the web and API services:

| Variable | Service | Reason |
| --- | --- | --- |
| `NABD_DATABASE_URL` | `web`, `api` | Both services query Prisma directly, including the web server's portal and session guards. Size pool settings for both services. |
| `NABD_AUTH_SECRET` | `web`, `api` | The API signs sessions and the web server validates them. The exact same high-entropy secret must be configured in both runtimes. |
| `NABD_SESSION_COOKIE` | `web`, `api` | Must match if customized; otherwise both use `nabd_session`. |

Set `NABD_DIRECT_URL` only on the service or CI job that runs migrations. Keep it separate from the runtime pooler URL when using Supabase. `NABD_API_URL` is only for local web-to-API proxying; it is not required by the Vercel same-origin rewrite. Other feature variables in `.env.example` are optional and should be added only when their feature is enabled. In particular, storage, AI, email, SMS, telemedicine, and payments are disabled by default.

If `NABD_AUTH_SECRET` is absent from the web runtime, or differs between web and API, login can succeed at the API while the next server-rendered portal request treats the cookie as unauthenticated. The shared auth package now reports an active token signed under a different runtime key as a configuration error instead of silently redirecting to login.

Do not set a binding variable manually. If a later feature adds a real server-side call between services, declare the binding on the caller and read Vercel's generated URL only inside a runtime server function.

## Decision gate

Before adopting or pushing this deployment configuration, confirm that the target Vercel project can select the Services framework and review the full JSON above. If Services is unavailable, the fallback is two Vercel projects rooted at `apps/web` and `services/api`, with an explicit API origin/rewrite arrangement; the existing Vercel configuration should not be assumed to work in that setup.

References: [Vercel Services](https://vercel.com/docs/services), [Services routing](https://vercel.com/docs/services/routing), and [service bindings](https://vercel.com/docs/services/bindings).
