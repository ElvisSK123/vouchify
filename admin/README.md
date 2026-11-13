# Vouchify Admin

The founder's private site: users, companies, subscriptions, payments, usage, system health and the audit log.
It is a separate app from the customer app in `client/`, with its own address.

Only accounts whose email is listed in `FOUNDER_EMAILS` on the API server can sign in, and the API checks this on every request.

## Run locally

```bash
npm install
npm run dev
```

Opens on http://localhost:5175 and uses the API on http://localhost:4000 (start it with `npm run dev` in the project root).

## Settings (build time)

- `VITE_API_URL`: the API address, e.g. `https://vouchify-8tbo.onrender.com/api` (default `/api`, proxied in development)
- `VITE_APP_URL`: the customer app, for the "Company workspace" link
