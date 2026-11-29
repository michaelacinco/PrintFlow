# PrintFlow

PrintFlow is a responsive printing-business management dashboard built with React and Vite.

## Run locally

Run `npm install`, then in separate terminals:

```bash
npm run server
npm run dev
```

`npm run dev` opens the administrator login at `http://localhost:5173/admin`. Vite proxies API requests to `http://localhost:4173`; keep both terminals running.
For one-process production output, run `npm run start`.

PrintFlow connects to the local MongoDB server at `mongodb://127.0.0.1:27017/printflow` by default. On first startup, existing MongoDB `app_state` data (or legacy JSON files in `data/`) is migrated into separate `users`, `customers`, `inventory`, `rates`, `settings`, `orders`, `sales`, and `activity_logs` collections. The old `app_state` document is retained as a migration snapshot; subsequent changes use the separate collections. Print files remain in `data/uploads/`.

In MongoDB Compass, connect to `mongodb://127.0.0.1:27017` and open the `printflow` database to browse those collections. To use another MongoDB deployment, set `MONGODB_URI` before starting the server.

## Optional MySQL schema

`printflow-schema.sql` creates a MySQL 8.0 schema based on the current website fields. It is a relational schema reference only: the running website remains connected to MongoDB, and the script creates tables without inserting or exporting records. SQL names use `snake_case`; customer order labels, sales order links, and nested activity fields are mapped to relational columns. Uploaded file contents remain in `data/uploads/`, with file metadata stored on orders.

## User access

Customers can create an account from the sign-in page. Administrator and staff accounts are managed by an authorized administrator. Sign-in uses server-side sessions. Existing MongoDB user records are preserved when the application starts.

## Customer print requests

Customers can attach one PDF, common image (JPG, PNG, GIF, WebP, or TIFF), or Office document (DOC/DOCX, PPT/PPTX, or XLS/XLSX) up to 25 MB per print request. Uploads are stored in `data/uploads/`, are not publicly served, and can be downloaded by authorized shop staff from the Orders page. Account records, including password hashes, are stored in MongoDB's `users` collection.

Customers choose a print service and page quantity; the estimated order total updates automatically as the service rate multiplied by quantity and is saved with the request. An administrator may adjust the final total and records payment once received. Cash or GCash records the requested method only; payments are not processed online. Orders need a positive total before completion, and customers can download a PDF receipt after the order is marked complete.

Administrators can manage customer and employee accounts, manually mark accounts as verified, and review profile/payment changes in the activity log. No email verification is sent. Users can update their profile and password from Profile & security and switch between light and dark themes. Theme preference is saved in the current browser.

## Record management

Administrators can manage order operations and inventory, but cannot change an order's customer identity or ownership after creation. Customer records and user accounts are read-only in the admin workspace; customers and users update their own account information. Backup imports preserve the existing customer records.

The initial demo dataset contains ten customer records. When an existing PrintFlow MongoDB database starts, missing demo customer records are added without replacing matching or existing customer records.

The Products page shows stock and optional purchase cost per stock unit. Existing products without a recorded cost display “Not set”; this value is informational and does not change customer service rates.

## Source files

- `index.html` — Vite application entry
- `src/main.jsx` — responsive React application and customer portal
- `styles.css` — application UI styles
- `server.mjs` — API, session authentication, persistence, and inventory transactions
