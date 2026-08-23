# MongoOp - Template Manager

A React + Express web application for managing MongoDB templates from the `knd_templates` collection.

## Features

- **Dashboard** — Stats overview (total docs, by category, by care type)
- **Fetch Templates** — Run custom MongoDB queries with projection & limit, plus quick presets
- **Query Builder** — Structured filter UI (category, care type, purpose, component CID/version)
- **By Template IDs** — Fetch templates by comma-separated IDs with preset groups (MJHS, VNA, Hospice)
- **Component Extractor** — Extract unique components (cid, ver, lib) from a set of templates
- **Template Detail** — View full template JSON with component list, copy/download
- **Connection Settings** — Configure MongoDB URI, database, and collection at runtime
- **Export** — Download results as JSON or CSV

## Quick Start

### 1. Install dependencies

```bash
cd webapp/server
npm install

cd ../client
npm install
```

### 2. Start the backend (Express API on port 4000)

```bash
cd webapp/server
npm start
```

### 3. Start the frontend (Vite dev server on port 3000)

```bash
cd webapp/client
npm run dev
```

### 4. Open the app

Navigate to [http://localhost:3000](http://localhost:3000)

## Default Connection

- **URI:** `mongodb://192.168.7.164:27017`
- **Database:** `wrk-cdp_plt_ds`
- **Collection:** `knd_templates`

You can change these in the Connection Settings page.

## Tech Stack

- **Frontend:** React 18, Vite, TailwindCSS, React Router, Lucide Icons
- **Backend:** Express.js, MongoDB Node.js Driver
