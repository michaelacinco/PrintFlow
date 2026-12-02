# PrintFlow

PrintFlow is a responsive printing-business management dashboard built with React and Vite.

## Run locally

Run `npm install`, then start everything with:

```bash
npm run dev
```

This starts both the backend at `http://localhost:4173` and Vite at `http://localhost:5173`. To start them separately, use `npm run server` and `npm run dev:client` in separate terminals.

Open the Vite URL and use the API at `http://localhost:4173`.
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

Administrators can manage customer and employee accounts and review profile/payment changes in the activity log. Users can update their profile and password from Profile & security and switch between light and dark themes. Theme preference is saved in the current browser.

## Record management

Administrators can create, edit, and delete orders, inventory, and customer records from the admin workspace. Editing a customer record also updates its linked customer account and order references. Customer users can update their own account information from the customer portal. Backup imports include customer records and user accounts.

The initial demo dataset contains ten customer records. When an existing PrintFlow MongoDB database starts, missing demo customer records are added without replacing matching or existing customer records.

The Products page links A4 Paper to Black & White Printing, Bond Paper to Photocopy, Ink Cartridge to Color Printing, Photo and Glossy Paper to Photo Printing, and Vinyl Sticker to Paper Cutting. Linked unit costs match the corresponding Pricing Matrix rates and update when those rates change. Other products require a manually entered unit cost.

## Source files

- `index.html` — Vite application entry
- `src/main.jsx` — responsive React application and customer portal
- `styles.css` — application UI styles
- `server.mjs` — API, session authentication, persistence, and inventory transactions
