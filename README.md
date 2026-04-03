# Ventas Edniel

Aplicacion ecommerce estilo Shopify con frontend en React + Vite y backend en Express + SQLite.

## Requisitos

- Node.js 20+
- npm 10+

## Variables de entorno obligatorias

Antes de iniciar backend, define estas variables en `.env`:

- `JWT_SECRET` (minimo 32 caracteres)
- `ADMIN_PASSWORD` (minimo 12 caracteres)
- `FIELD_ENCRYPTION_KEY` (Base64 de 32 bytes para AES-256-GCM)

Ejemplo para generar `FIELD_ENCRYPTION_KEY` en PowerShell:

```powershell
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
```

Nota: el backend ahora bloquea el arranque si faltan estas variables o son inseguras.

## Ejecutar proyecto

```bash
npm install
npm run dev:full
```

Frontend: `http://localhost:5173`

Backend API: `http://localhost:5000`

## Cuenta admin por defecto

Al iniciar el backend por primera vez, se crea una cuenta administradora y se siembra el catalogo en base a `public/mock/products.json`.

- Email: `admin@ventas-edniel.com`
- Password: definido por `ADMIN_PASSWORD`

Puedes cambiarlo por variables de entorno:

- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`

## Panel admin

Ruta protegida: `/admin/configuracion`

Desde ese panel puedes:

- Crear articulos
- Editar nombre, categoria, subcategoria, precio, imagen, descripcion y features
- Eliminar articulos

## API de productos

- `GET /api/products` publico
- `GET /api/products/:id` publico
- `POST /api/products` admin
- `PUT /api/products/:id` admin
- `DELETE /api/products/:id` admin

## Tracking real en API

Puedes habilitar tracking real (live) con EasyPost, UPS o FedEx.

Variables de entorno (backend):

- `CARRIER_TRACKING_ENABLED=true`
- `CARRIER_PROVIDER=auto` (opciones: `auto`, `easypost`, `ups`, `fedex`)

EasyPost:

- `EASYPOST_API_KEY=tu_api_key`

UPS directo:

- `UPS_CLIENT_ID=tu_client_id`
- `UPS_CLIENT_SECRET=tu_client_secret`

FedEx directo:

- `FEDEX_CLIENT_ID=tu_client_id`
- `FEDEX_CLIENT_SECRET=tu_client_secret`

Si no configuras estas variables, el sistema usa tracking simulado (fallback) para no romper flujo.

### Endpoint admin para cargar guia real

- `PATCH /api/orders/:orderGroupId/tracking`

Body JSON:

```json
{
	"shippingCompany": "UPS",
	"trackingCode": "1Z0694EA0319654935",
	"estimatedDeliveryAt": "2026-04-04T21:00:00.000Z"
}
```

Al guardar una guia real, `GET /api/orders/my` intentara consultar estado real del proveedor configurado y devolvera eventos live cuando esten disponibles.

## Scripts

- `npm run dev` inicia frontend
- `npm run server` inicia backend con nodemon
- `npm run dev:full` inicia frontend + backend
- `npm run lint` ejecuta ESLint
- `npm run build` genera build de produccion
