# Inventory and Data Management API

A small REST API for a product catalogue, built with Node.js, Express, Mongoose, MongoDB, and dotenv.

## Run locally

1. Install Node.js 18+ and start a local MongoDB server (or use a MongoDB connection string).
2. In this folder, install the dependencies:

   ```sh
   npm install
   ```

3. Copy `.env.example` to `.env` and set `MONGODB_URI` (and optionally `PORT`).
4. Start the server:

   ```sh
   npm start
   ```

The API listens on `http://localhost:3000` by default. `npm run dev` runs Node's built-in watch mode.

## Product fields

| Field | Rules |
| --- | --- |
| `name` | Required, 2–100 characters |
| `sku` | Required, unique, stored uppercase, 2–40 characters |
| `description` | Optional, up to 500 characters |
| `category` | Required, up to 60 characters |
| `price` | Required, finite number, at least 0 |
| `stock` | Whole number, at least 0; defaults to 0 |
| `reorderLevel` | Whole number, at least 0; defaults to 5 |

## API routes

All routes are under `/api`. Successful responses use `{ "success": true, "data": ... }`; errors include `success: false` and a readable `message`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Check that the API is running |
| POST | `/products` | Create a product |
| GET | `/products` | List products with filters, sorting, and pagination |
| GET | `/products/:id` | Get one product |
| PATCH | `/products/:id` | Update product details (stock is adjusted through stock routes) |
| DELETE | `/products/:id` | Delete a product |
| POST | `/products/:id/restock` | Increase stock atomically |
| POST | `/products/:id/sale` | Decrease stock if enough units are available |
| GET | `/reports/low-stock` | List products at or below their reorder level |
| GET | `/reports/category-summary` | Aggregate product count, units, and inventory value by category |

### Create a product

```http
POST /api/products
Content-Type: application/json
```

```json
{
  "name": "Hex Bolt Pack",
  "sku": "HW-BOLT-01",
  "description": "Pack of 20 zinc-plated bolts",
  "category": "Hardware",
  "price": 4.5,
  "stock": 25,
  "reorderLevel": 5
}
```

### List, filter, sort, and paginate

`GET /api/products?category=Hardware&search=bolt&minPrice=1&maxPrice=10&inStock=true&sortBy=price&order=asc&page=1&limit=10`

Every query parameter is optional. `search` checks name, SKU, and description. Sort fields are `name`, `price`, `stock`, `category`, and `createdAt`; `order` is `asc` or `desc`. Page defaults to 1 and limit to 10 (maximum 100). The response includes `pagination` metadata.

### Adjust stock

Send a positive whole-number quantity. The sale operation checks available stock as part of the database update, preventing stock from dropping below zero.

```http
POST /api/products/PRODUCT_ID/restock
Content-Type: application/json
```

```json
{ "quantity": 10 }
```

Use the same request shape at `/api/products/PRODUCT_ID/sale` to record a sale.

## Error behavior

Invalid product fields return HTTP 400 with validation details. A duplicate SKU returns 409. Missing records return 404, and a sale exceeding available stock returns 409. Unmatched routes and unexpected errors pass through centralized error middleware.
