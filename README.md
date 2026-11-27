# PrintFlow

PrintFlow is a responsive printing-business management dashboard built with React and Vite.

## Run locally

Run `npm install`, then in separate terminals:

```bash
npm run server
npm run dev
```

Open the Vite URL and use the API at `http://localhost:4173`.
For one-process production output, run `npm run start`.

Persistent demo data is stored in `data/printflow.json`.

## UI demo sign-in

- Admin: `admin@printflow.demo` / `admin123`
- Customer: `mia.santos@email.com` / `print123`

Customers can also create an account from the sign-in page. Sign-in uses server-side demo sessions. This project is a demo and should be replaced with hardened authentication before production use.

## Customer print requests

Customers can attach one PDF, common image (JPG, PNG, GIF, WebP, or TIFF), or Office document (DOC/DOCX, PPT/PPTX, or XLS/XLSX) up to 25 MB per print request. Uploads are stored in `data/uploads/`, are not publicly served, and can be downloaded by authorized shop staff from the Orders page. Customer account password hashes are stored separately in `data/accounts.json`.

Customers choose a print service and page quantity; the estimated order total updates automatically as the service rate multiplied by quantity and is saved with the request. An administrator may adjust the final total and records payment once received. Cash or GCash records the requested method only; payments are not processed online. Orders need a positive total before completion, and customers can download a PDF receipt after the order is marked complete.

Administrators can manage customer and employee accounts, manually mark accounts as verified, and review profile/payment changes in the activity log. No email verification is sent. Users can update their profile and password from Profile & security and switch between light and dark themes. Theme preference is saved in the current browser.

## Record management

Administrators can create, view, edit, and delete orders, inventory products, and customer records from their workspace pages. Account records can be created, viewed, and edited; disabling an account is used instead of hard deletion to preserve access and audit safety. Sales transactions are generated from completed orders and remain read-only.

The Products page shows stock and optional purchase cost per stock unit. Existing products without a recorded cost display “Not set”; this value is informational and does not change customer service rates.

## Source files

- `index.html` — Vite application entry
- `src/main.jsx` — responsive React application and customer portal
- `styles.css` — application UI styles
- `server.mjs` — demo API, session authentication, persistence, and inventory transactions
