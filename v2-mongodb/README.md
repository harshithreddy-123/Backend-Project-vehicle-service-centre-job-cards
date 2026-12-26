# Vehicle Service Centre Job Cards API
LG 7, Section AIML 2B, Backend Development Fundamentals. Phase 2 (MongoDB), tag `v2-mongodb`.

A workshop opens job cards for vehicles, assigns mechanics, records labour and parts, and produces invoices.
Roles: **manager** (service manager), **mechanic**, **customer**.

## Setup
You need:
- Node.js 20.19 or newer
- MongoDB running locally, or a MongoDB Atlas connection string in `MONGODB_URI`

```bash
npm install
cp .env.example .env      # Windows: copy .env.example .env
# edit .env and set JWT_SECRET to a long random string
npm run seed              # creates the first service manager
npm start                 # http://localhost:3000/health
```

## Web UI
Open http://localhost:3000/ in a browser after `npm start`. Sign in with the manager account from `.env`,
or click **Register as customer** to make a customer account.
- Manager: job cards (filter, sort, create), customers, vehicles, parts (create and CSV import), invoices, staff.
- Mechanic: own job cards, tasks, parts used.
- Customer: own job cards, vehicles, invoices, invoice file download.

The UI is plain HTML, CSS and JavaScript in `public/`. It needs no build step and calls the same `/api` routes
with the token from sign-in.

The sign-in screen lists three demo accounts (manager, mechanic, customer) and a short list of the sign-in steps.

After sign-in, the bar at the top of the page shows the 8 demo steps of one job card:
sign in, customer, vehicle, job card, assign, tasks and parts, close and invoice, download and paid.
- Press **Next** and **Prev** to move one step. The page for that step opens.
- Each step lists what happens: the exact API call, the checks, and the reply code.
- **Last call** shows the request the page just made and what the server did.
- **Hide what happens** closes the list. Use it when you want a clean screen.

A link like `#customers`, `#invoices` or `#jobcard/3` opens that page directly, so you can keep a link ready.

After that, the **Access & roles** page shows how authentication and authorization work:
- who you are, and the fields inside your token,
- the rights of each role, with your own column marked,
- four test buttons that send real calls and show 200, 401 or 403,
- a log of every call the page made, with the reply code.

## Environment variables
| Name | Meaning |
|---|---|
| `PORT` | Server port (3000) |
| `JWT_SECRET` | Signs login tokens. Required |
| `JWT_EXPIRES_IN` | Token lifetime (2h) |
| `MONGODB_URI` | MongoDB connection string |
| `INVOICE_DIR` | Where invoice text files are written |
| `LOG_DIR` | `requests.log` and `error.log` |
| `SEED_MANAGER_NAME`, `SEED_MANAGER_EMAIL`, `SEED_MANAGER_PASSWORD` | First manager account |

## Testing
Import `postman/vehicle-service.postman_collection.json` into Postman and run the **whole collection in order**
(requests pass tokens and ids to each other). It has 149 requests covering success and failure cases.
The collection's `managerEmail` and `managerPassword` must match `.env`.
From a terminal, with the server running: `npx newman run postman/vehicle-service.postman_collection.json`

## Endpoints
Send `Authorization: Bearer <token>` (from login) on every non-public route.

| Method | Path | Who | Owner |
|---|---|---|---|
| GET | `/health` | public | Godsharapwad Harshith Reddy |
| POST | `/api/auth/register` | public (creates a customer) | Gandla Bala Abhishikth |
| POST | `/api/auth/login` | public | Gandla Bala Abhishikth |
| GET | `/api/auth/me` | any logged-in user | Gandla Bala Abhishikth |
| GET | `/api/auth/staff` | manager | Gandla Bala Abhishikth |
| POST | `/api/auth/staff` | manager | Gandla Bala Abhishikth |
| GET | `/api/customers` | manager | Gandla Bala Abhishikth |
| POST | `/api/customers` | manager | Gandla Bala Abhishikth |
| GET | `/api/customers/:id` | manager, own customer | Gandla Bala Abhishikth |
| PUT | `/api/customers/:id` | manager, own customer | Gandla Bala Abhishikth |
| DELETE | `/api/customers/:id` | manager | Gandla Bala Abhishikth |
| GET | `/api/vehicles` | manager, own customer | Gorrela Vijayendra |
| POST | `/api/vehicles` | manager, customer (own) | Gorrela Vijayendra |
| GET | `/api/vehicles/:id` | manager, own customer | Gorrela Vijayendra |
| PUT | `/api/vehicles/:id` | manager | Gorrela Vijayendra |
| DELETE | `/api/vehicles/:id` | manager | Gorrela Vijayendra |
| GET | `/api/job-cards` (query endpoint) | manager, assigned mechanic, own customer | Godsharapwad Harshith Reddy |
| POST | `/api/job-cards` | manager | Godsharapwad Harshith Reddy |
| GET | `/api/job-cards/:id` | manager, assigned mechanic, own customer | Godsharapwad Harshith Reddy |
| PUT | `/api/job-cards/:id` | manager | Godsharapwad Harshith Reddy |
| PATCH | `/api/job-cards/:id/status` | manager, assigned mechanic | Godsharapwad Harshith Reddy |
| PATCH | `/api/job-cards/:id/assign` | manager | Godsharapwad Harshith Reddy |
| PATCH | `/api/job-cards/:id/close` | manager | Godsharapwad Harshith Reddy |
| DELETE | `/api/job-cards/:id` | manager | Godsharapwad Harshith Reddy |
| GET | `/api/job-cards/:id/tasks` | manager, assigned mechanic, own customer | Gorrela Vijayendra |
| POST | `/api/job-cards/:id/tasks` | manager, assigned mechanic | Gorrela Vijayendra |
| GET | `/api/job-cards/:id/tasks/:taskId` | manager, assigned mechanic, own customer | Gorrela Vijayendra |
| PUT | `/api/job-cards/:id/tasks/:taskId` | manager, assigned mechanic | Gorrela Vijayendra |
| DELETE | `/api/job-cards/:id/tasks/:taskId` | manager, assigned mechanic | Gorrela Vijayendra |
| POST | `/api/job-cards/:id/parts` | manager, assigned mechanic | Gummadidala Hemanth Venkata Sai |
| DELETE | `/api/job-cards/:id/parts/:partId` | manager, assigned mechanic | Gummadidala Hemanth Venkata Sai |
| GET | `/api/parts` | manager, mechanic | Gummadidala Hemanth Venkata Sai |
| POST | `/api/parts` | manager | Gummadidala Hemanth Venkata Sai |
| GET | `/api/parts/:id` | manager, mechanic | Gummadidala Hemanth Venkata Sai |
| PUT | `/api/parts/:id` | manager | Gummadidala Hemanth Venkata Sai |
| DELETE | `/api/parts/:id` | manager | Gummadidala Hemanth Venkata Sai |
| POST | `/api/parts/import` | manager | Gummadidala Hemanth Venkata Sai |
| GET | `/api/invoices` | manager, own customer | Gunda Pardhiv Ganesh Chandra |
| POST | `/api/invoices` | manager | Gunda Pardhiv Ganesh Chandra |
| GET | `/api/invoices/:id` | manager, own customer | Gunda Pardhiv Ganesh Chandra |
| PUT | `/api/invoices/:id` | manager | Gunda Pardhiv Ganesh Chandra |
| DELETE | `/api/invoices/:id` | manager | Gunda Pardhiv Ganesh Chandra |
| GET | `/api/invoices/:id/download` | manager, own customer | Gunda Pardhiv Ganesh Chandra |

Every JSON response is `{ "success": true, "data": ..., "meta": ... }` or
`{ "success": false, "error": { "message": ..., "details": [...] } }`. A 204 has no body.

### Query endpoint
`GET /api/job-cards?registration=TS09&status=in_progress&mechanic=6512f3&startDate=2026-12-01&endDate=2026-12-25&sortBy=date|billAmount&order=asc|desc&page=1&limit=10`

The short names `regNumber`, `mechanicId`, `from`, `to` and `sortBy=amount` also work.

## Job card flow
`open` -> `assigned` (manager sets a mechanic) -> `in_progress` (work starts) -> `completed` (all tasks done)
-> `invoice_generated` (manager closes the card, the bill is calculated and the invoice file is written).
`open`, `assigned` and `in_progress` can be `cancelled` by the manager, which returns parts to stock.
A second close request returns 409 and never makes a second invoice.

## File and stream tasks
**Parts price list import** (`POST /api/parts/import`): send the CSV as a multipart file field named `file`,
or as the raw request body with `Content-Type: text/csv`.
```bash
curl -X POST http://localhost:3000/api/parts/import -H "Authorization: Bearer $TOKEN" \
  -F "file=@samples/parts-price-list.csv"
```
In Postman choose Body > form-data, key `file` of type File. Columns: `part_code,name,price,stock`
(`unit_price` and `quantity` are also accepted).
New codes are inserted; for an existing code the new price and `stock` **replace** the stored values.
The response is `{ message, processed, inserted, updated, rejected, errors }`.

The upload is streamed to a temp file, parsed once to check the structure, then streamed again:
`createReadStream` -> csv-parse -> validating Transform -> Writable that saves, joined with `pipeline`.
Bad rows are skipped and reported with line numbers. The sample file has 5 good rows.

**Invoice file**: closing a job card writes `INVOICE_DIR/invoice_JC<number>.txt` with `fs/promises`,
for example `invoice_JC1001.txt`. The full file path is stored in `invoices.filePath`.
Download it from `GET /api/invoices/:id/download`.

## Data model
Collections: users, customers, vehicles, jobcards, parts, invoices, counters.
- Tasks and part lines are **embedded** in the job card: small, and only read with it.
- Vehicle, mechanic and customer are **referenced** and filled in with `populate`: they are shared and change on their own.
- A part line also stores `unitPrice`, so a later price change does not alter old bills.
- `invoices.filePath` stores the full path of the generated text file.

## Known limits
- The CSV import saves row by row. A broken file is rejected before anything is saved, but a database failure halfway can leave part of a file applied.
- If two requests edit the same job card at once, one gets 409 and should retry.
- An import replaces stock, so a file with old quantities can lower the stock of a part.
- The CSV upload limit is 5 MB. There is no GST calculation.
- Dates are stored and filtered in UTC.

## Who built which resource
| Member | Resources |
|---|---|
| Godsharapwad Harshith Reddy | Project setup, job cards, query endpoint |
| Gandla Bala Abhishikth | Authentication, customers |
| Gorrela Vijayendra | Vehicles, tasks |
| Gummadidala Hemanth Venkata Sai | Parts, parts used on job cards, CSV stream import |
| Gunda Pardhiv Ganesh Chandra | Invoices, invoice file |
