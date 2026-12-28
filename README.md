# Learning Platform Backend

A small Express + MongoDB REST API for an online learning platform: users can register, log in, browse courses and enroll in them, and admins can create and delete courses.

## Stack

| Layer | Choice |
| --- | --- |
| Runtime | Node.js (CommonJS) |
| Framework | Express 5 |
| Database | MongoDB via Mongoose |
| Auth | JWT (`jsonwebtoken`) + `bcrypt` password hashing |
| Validation | `express-validator` |
| Config | `dotenv` |

## Project structure

```
app.js                  express app: middleware + route mounting
server.js               entry point, reads PORT and starts listening
config/database.js      mongoose connection
routes/                 URL definitions, attaches middleware per route
controllers/            request/response handling only
services/               business logic and database calls
models/                 mongoose schemas
middlewares/            auth (JWT), role check, validation, error handler
validators/             express-validator rules for register and login
```

Requests flow `route -> controller -> service -> model`. Controllers never touch Mongoose directly, and services never touch `req`/`res`.

## Database collections

**`users`** (`models/User.js`)

| Field | Type | Notes |
| --- | --- | --- |
| `fullName` | String | required, trimmed |
| `email` | String | required, unique, lowercased |
| `password` | String | required, min 6 chars, bcrypt-hashed by a `pre("save")` hook |
| `role` | String | `student` (default), `instructor`, `admin` |
| `enrolledCourses` | [ObjectId] | refs `Course` |
| `createdAt` / `updatedAt` | Date | from `timestamps` |

**`courses`** (`models/Course.js`)

| Field | Type | Notes |
| --- | --- | --- |
| `title` | String | required |
| `instructor` | String | required (a plain name, not a ref) |
| `price` | Number | required |
| `image` | String | defaults to an Unsplash URL |
| `category` | String | defaults to `"Programming"` |
| `rating` | Number | defaults to `5` |
| `createdAt` / `updatedAt` | Date | from `timestamps` |

How they relate: enrollment is stored as an array of course ids on the user document (`User.enrolledCourses`). A course does not keep a list of its students, so "who is enrolled in course X" means querying users by that array. `Course.instructor` is a free-text name, so there is no link from a course back to a user document.

## Setup

```bash
# 1. install dependencies
npm install

# 2. create your .env from the example and fill in real values
cp .env.example .env

# 3. run it
npm start        # or: npm run dev  (nodemon, restarts on change)
```

The server listens on `http://localhost:3000` (or whatever `PORT` is set to). A quick check: `GET /test` returns `{"message":"API Works"}`.

There is also `node test.js`, a throwaway script that only connects to `MONGO_URI` and exits, useful for checking the database connection string on its own.

### Creating the first admin

Registration always creates a `student`. To get an admin, register normally and then change the role in the database:

```js
// mongosh
use learning-platform
db.users.updateOne({ email: "you@example.com" }, { $set: { role: "admin" } })
```

An admin then has to send `adminCode` (matching `ADMIN_CODE` in `.env`) with every login request.

## API

Base URL: `http://localhost:3000`

| Method | Path | Auth required | What it does |
| --- | --- | --- | --- |
| GET | `/test` | none | Health check |
| POST | `/api/auth/register` | none | Create a student account |
| POST | `/api/auth/login` | none | Log in, returns a JWT (`adminCode` required for admins) |
| GET | `/api/auth/profile` | Bearer token | Current user's own record |
| GET | `/api/courses` | none | List all courses |
| POST | `/api/courses` | Bearer token, role `admin` | Create a course |
| DELETE | `/api/courses/:id` | Bearer token, role `admin` | Delete a course |
| POST | `/api/courses/:id/enroll` | Bearer token (any role) | Enroll the logged-in user in a course |
| GET | `/api/courses/my-courses` | Bearer token (any role) | Courses the logged-in user is enrolled in |

Every response is JSON in the shape `{ "success": true, ... }` or `{ "success": false, "message": "..." }`.

Auth failures: `401` when the token is missing or invalid, `403` when the token is valid but the role is not allowed.

### Register

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"fullName":"Test Student","email":"student@example.com","password":"secret123"}'
```

Response `201`:

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "_id": "6750f...",
    "fullName": "Test Student",
    "email": "student@example.com",
    "role": "student",
    "enrolledCourses": [],
    "createdAt": "2026-12-28T20:00:00.000Z",
    "updatedAt": "2026-12-28T20:00:00.000Z"
  }
}
```

### Login

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"student@example.com","password":"secret123"}'
```

Response `200`:

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": { "_id": "6750f...", "fullName": "Test Student", "email": "student@example.com", "role": "student" },
    "token": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```

Use the token on protected routes:

```bash
curl http://localhost:3000/api/auth/profile -H "Authorization: Bearer <token>"
```

## Not built yet

- **Categories, reviews, a separate enrollments collection, user routes** - there are no models, routes, controllers or services for these. The empty placeholder files for them were removed.
- **Course validation** - `POST /api/courses` accepts whatever body it gets; only register and login are validated.
- **Proper status codes** - the error middleware returns `500` for every error, including "Email already exists" or "Invalid email or password", which should be `400`/`401`. Deleting a course id that does not exist still returns `200`.
- **Enrollment checks** - enrolling does not verify that the course id exists.
- **Refresh tokens, logout, password reset** - not implemented.
- **Role management through the API** - roles can only be changed directly in the database.
- **Role is read from the database on every request** - the role check uses the role on the user document, not the role inside the token. Promoting a user to admin therefore takes effect at once, even for a token issued before the promotion. If that is not what you want, compare against the role inside the JWT instead.
- **Instructor features** - the `instructor` role exists in the schema but no route uses it.
- **Pagination, search and filtering** - `GET /api/courses` returns every course.
- **Tests** - no automated tests.
