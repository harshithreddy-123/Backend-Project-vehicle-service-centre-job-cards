# LG 7 - the work in 5 parts

The team could not work at the same time. So the work is divided into 5 parts.
Each part has one owner, one set of files, one branch and one commit.

**One rule: each member makes their own commit.** No one pushes a commit for another
member. On each part branch the only new commit is the member's own commit.

`main` already holds the full code, so every member can run the project from the start.
A member takes their part, checks it, makes a change in their own files, and commits it.
Then they open a pull request. This way every member has a real commit on the project.

## 1. The 5 parts

| Part | Owner | What the part does | Endpoints |
|---|---|---|---|
| 1 | Godsharapwad Harshith Reddy | Server core: config, database, logging, error handler, token check, role check, and the job card API | `POST/GET/PATCH/DELETE /job-cards`, `PATCH /job-cards/:id/assign`, `PATCH /job-cards/:id/close` |
| 2 | Gandla Bala Abhishikth | Sign-in, staff and customer records, and the seed script | `/auth/register`, `/auth/login`, `/auth/me`, `/auth/staff`, `/customers` |
| 3 | Gorrela Vijayendra | Vehicles and the work tasks on a job card | `/vehicles`, `/job-cards/:id/tasks` |
| 4 | Gummadidala Hemanth Venkata Sai | Parts, part lines on a job card, and the CSV price import | `/parts`, `POST /parts/import`, `/job-cards/:id/parts` |
| 5 | Gunda Pardhiv Ganesh Chandra | Invoices, the invoice file writer and the download endpoint | `POST /invoices`, `GET /invoices`, `GET /invoices/:id`, `GET /invoices/:id/download` |

The project has two phases with the same code shape: `v1-sqlite/` and `v2-mongodb/`.
Each part has the same files in both phases, except the model files.
A member changes the files in `v1-sqlite/` first, then the same files in `v2-mongodb/`.

## 2. Files of each part

### Part 1 - server core and job cards
```
v1-sqlite/src/server.js  app.js
v1-sqlite/src/config/env.js
v1-sqlite/src/db/database.js  db/schema.sql
v1-sqlite/src/middleware/{auth,errorHandler,logger,upload,validate}.js
v1-sqlite/src/utils/{ApiError,helpers,respond}.js
v1-sqlite/src/services/access.js
v1-sqlite/src/routes/{index,jobCards.routes}.js
v1-sqlite/src/controllers/jobCards.controller.js
v1-sqlite/src/validators/{common,jobCards.schema}.js
v2-mongodb/src/  same files, plus models/JobCard.js and models/index.js, and utils/shapes.js
```

### Part 2 - sign-in, staff, customers, seed
```
v1-sqlite/scripts/seed.js
v1-sqlite/src/routes/{auth,customers}.routes.js
v1-sqlite/src/controllers/{auth,customers}.controller.js
v1-sqlite/src/validators/{auth,customers}.schema.js
v2-mongodb/  same files, plus src/models/User.js and src/models/Customer.js
```

### Part 3 - vehicles and tasks
```
v1-sqlite/src/routes/{vehicles,tasks}.routes.js
v1-sqlite/src/controllers/{vehicles,tasks}.controller.js
v1-sqlite/src/validators/{vehicles,tasks}.schema.js
v2-mongodb/  same files, plus src/models/Vehicle.js
```

### Part 4 - parts, part lines, CSV import
```
v1-sqlite/src/routes/parts.routes.js
v1-sqlite/src/controllers/{parts,partLines}.controller.js
v1-sqlite/src/validators/parts.schema.js
v1-sqlite/src/services/partsImport.js
v1-sqlite/samples/parts-price-list.csv
v2-mongodb/  same files, plus src/models/Part.js
```

### Part 5 - invoices
```
v1-sqlite/src/routes/invoices.routes.js
v1-sqlite/src/controllers/invoices.controller.js
v1-sqlite/src/validators/invoices.schema.js
v1-sqlite/src/services/invoiceFile.js
v2-mongodb/  same files, plus src/models/Invoice.js and src/models/Counter.js
```

No file moved into 5 folders. Moving the code into 5 folders would break every
`require` path, and the app would stop. The lists above are the 5 folders in practice:
each member owns these files and no others.

## 3. What each member does

1. `git clone https://github.com/harshithreddy-123/Backend-Project-vehicle-service-centre-job-cards.git`
2. `cd Backend-Project-vehicle-service-centre-job-cards`
3. Make your own branch: `git checkout -b part-<n>-<name>`
4. `cd v1-sqlite`, then `npm install` and `copy .env.example .env` (on Git Bash: `cp .env.example .env`)
5. `npm start`, then open http://localhost:3000 and try your endpoints.
   The demo users are on the sign-in page of the web UI at http://localhost:3000.
6. Read your files. Then make one small change in your own files. For example:
   - Part 1: add a check that a job card has a vehicle before you close it.
   - Part 2: add a rule that a phone number must have 10 digits.
   - Part 3: add a filter `GET /vehicles?customer_id=...`.
   - Part 4: skip blank lines and rows with a bad price in the CSV import.
   - Part 5: add a `status` filter to `GET /invoices`.
7. Test your change. Call the endpoints again and look at the answer.
8. Commit only your files. Example for part 3:
   ```
   git add v1-sqlite/src/routes/vehicles.routes.js v1-sqlite/src/controllers/vehicles.controller.js
   git commit -m "Add a customer filter to the vehicle list."
   ```
9. Push your branch: `git push -u origin part-<n>-<name>`
10. Open a pull request to `main` on GitHub.

## 4. Commit messages

Use your own words. One line, active voice, for example:

- Part 1: `Add a vehicle check before a job card closes.`
- Part 2: `Add a 10 digit rule for phone numbers.`
- Part 3: `Add a customer filter to the vehicle list.`
- Part 4: `Skip bad rows in the CSV price import.`
- Part 5: `Add a status filter to the invoice list.`

## 5. Change after the split

If a member changes a file that another part owns, say it in the pull request.
Keep the change small. Do not commit `.env`, `node_modules` or `TEAM-GUIDE.md`.
The root `.gitignore` already keeps them out.
