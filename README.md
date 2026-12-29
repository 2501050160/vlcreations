# VL Creations — Interactive Jewelry Catalog & Backend

A sunlit, animated, light-themed full-stack **Next.js App Router** web application for **VL Creations**, ready to deploy directly to **Vercel**.

## Key Features
- **Unique `VLA-XXX` Codes**: Every image from the `rates` folder is assigned a permanent unique code (`VLA-001` through `VLA-041`), optimized for fast loading (4.63 MB total down from 40.75 MB!).
- **Automatic Discount Pricing**: Primary sale rates extracted from filenames (ignoring bracketed variants like `(2)`, `(3)`), paired with realistic round-figure MRPs and live `% OFF` / `Save ₹` calculations.
- **Hide / Show All Prices Toggle**: One click hides all prices, strikethrough MRPs, discount badges, savings pills, and rate-tier filters for a clean photo-only showcase; click again to reveal everything smoothly.
- **Category Filters & Bulk Categorization**: Pre-built collections for *Pendant*, *Pendant & Earrings*, *Hair Clip*, *Only Hair Clips*, *Only Earrings*, *Hair Clip & Earrings*, *Earrings & Set*, *Earrings with Extension*, and *Uncategorized*.
- **Full Backend REST API**:
  - `GET /api/products` — filter by category, search (`VLA-001`, `005`, price, filename), price tier, and sort order
  - `GET /api/products/[code]` — single creation lookup
  - `PATCH /api/products/[code]` — update category, title, sale price, or MRP
  - `POST /api/categorize` — bulk assign `VLA` codes to a category
  - `GET /api/categories` — live categories with counts
  - `GET /api/stats` — catalog summary KPIs and price-tier breakdown
- **3 Views**: Responsive Grid, Editorial Masonry, and copyable **VLA Code Reference Sheet**.
- **Lightbox Modal**: Zoomable detail view with keyboard arrow navigation and inline edit form.

## Local Development
```bash
npm install
npm run dev
```
Open http://localhost:3000.

## Deploy to Vercel
1. Push this `vl-creations` folder to a GitHub repository (or run `npx vercel` inside `vl-creations`).
2. Vercel auto-detects Next.js and deploys both frontend and backend API routes with zero extra setup.

> **Note on cloud edits:** Local `PATCH`/`POST` edits save directly to `src/data/products.json`. On Vercel's serverless read-only filesystem, permanent cloud edits should be backed by Vercel Postgres/KV or committed directly to `src/data/products.json`.
