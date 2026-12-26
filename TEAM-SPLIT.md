# LG 7 - the project in 5 parts

The team could not work at the same time. So the work is divided into 5 parts.
Each part has one owner, one set of files, one commit and one branch.
The 5 parts together build the same project that is on `main`.

## 1. The 5 parts

| Part | Owner | What the part does | Main files (same names in both phases, under `src/`) | Endpoints |
|---|---|---|---|---|
| 1 | Godsharapwad Harshith Reddy | Server core: config, database, logging, error handler, token check, role check, and the job card API | `server.js`, `app.js`, `config/`, `db/`, `utils/`, `middleware/`, `services/access.js`, `routes/index.js`, `routes/jobCards.routes.js`, `controllers/jobCards.controller.js`, `validators/common.js`, `validators/jobCards.schema.js`, `models/JobCard.js`, `models/index.js` | `POST/GET/PATCH/DELETE /job-cards`, `PATCH /job-cards/:id/assign`, `PATCH /job-cards/:id/close`, `PATCH /job-cards/:id/tasks/:taskId` |
| 2 | Gandla Bala Abhishikth | Sign-in, staff and customer records, and the seed script | `routes/auth.routes.js`, `routes/customers.routes.js`, `controllers/auth.controller.js`, `controllers/customers.controller.js`, `validators/auth.schema.js`, `validators/customers.schema.js`, `scripts/seed.js`, `models/User.js`, `models/Customer.js` | `/auth/register`, `/auth/login`, `/auth/me`, `/auth/staff`, `/customers` |
| 3 | Gorrela Vijayendra | Vehicles and the work tasks on a job card | `routes/vehicles.routes.js`, `routes/tasks.routes.js`, `controllers/vehicles.controller.js`, `controllers/tasks.controller.js`, `validators/vehicles.schema.js`, `validators/tasks.schema.js`, `models/Vehicle.js` | `/vehicles`, `/job-cards/:id/tasks` |
| 4 | Gummadidala Hemanth Venkata Sai | Parts, part lines on a job card, and the CSV price import | `routes/parts.routes.js`, `controllers/parts.controller.js`, `controllers/partLines.controller.js`, `validators/parts.schema.js`, `services/partsImport.js`, `samples/parts-price-list.csv`, `models/Part.js` | `/parts`, `POST /parts/import`, `/job-cards/:id/parts` |
| 5 | Gunda Pardhiv Ganesh Chandra | Invoices, the invoice file writer and the download endpoint | `routes/invoices.routes.js`, `controllers/invoices.controller.js`, `validators/invoices.schema.js`, `services/invoiceFile.js`, `models/Invoice.js`, `models/Counter.js` | `POST /job-cards/:id/invoice`, `GET /invoices`, `GET /invoices/:id`, `GET /invoices/:id/download` |

The shared files are in the base commit: `package.json`, `package-lock.json`,
`.env.example`, `.gitignore`, `README.md`, `public/` (the web UI) and the Postman collection.

## 2. The 5 commits

Branch `split/five-parts` has the base commit plus these 5 commits, in this order:

1. `Add the server core and the job card API with role checks.` - 40 files
2. `Add sign-in, staff and customer management, and the seed script.` - 16 files
3. `Add the vehicle and task endpoints.` - 13 files
4. `Add parts, part lines, CSV import and the sample file.` - 13 files
5. `Add invoices, the invoice file writer and the download endpoint.` - 10 files

## 3. The 5 branches

Each branch starts from the base commit and holds one commit with only that part's files.

| Branch | Part |
|---|---|
| `part-1-core-and-job-cards` | 1 |
| `part-2-auth-and-customers` | 2 |
| `part-3-vehicles-and-tasks` | 3 |
| `part-4-parts-and-csv-import` | 4 |
| `part-5-invoices` | 5 |

A part branch alone does not start, because the routers load each other.
The server starts when all 5 parts are together, for example on `split/five-parts`.

## 4. The 5 folders

No file moved on disk. Moving the source into 5 folders would break every `require` path,
and the app would stop. Instead, part 4 of this file is the file map: each part owns a
list of folders and files. Read the map as 5 virtual folders over `src/`:

```
part 1: src/{server.js,app.js,config,db,utils,middleware}  services/access.js  jobs...
part 2: src/{routes/auth,customers}   controllers/auth,customers   validators/auth,customers   scripts/seed.js
part 3: src/{routes/vehicles,tasks}   controllers/vehicles,tasks   validators/vehicles,tasks
part 4: src/{routes/parts}            controllers/parts,partLines  services/partsImport.js      samples/
part 5: src/{routes/invoices}         controllers/invoices         services/invoiceFile.js
```

## 5. How each member pushes their part

1. `git fetch origin`
2. `git checkout part-<n>-<name>`
3. If you want your own name on the commit, change the author and commit again:
   `git commit --amend --no-edit --author="Your Name <you@example.com>"`
4. `git push origin part-<n>-<name>`

An empty branch is a problem: check `git log --oneline` shows your commit before you push.
