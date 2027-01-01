# Finora: AI-powered Expense Tracker

Finora is a full-stack expense tracker. Type an expense the way you'd say it ("spent 250 on movie yesterday") and Finora fills in the form for you. Built with Java, Spring Boot, PostgreSQL and plain JavaScript.

## Live Demo
**Website:** https://expense-tracker-eftk.onrender.com

![App screenshot](docs/screenshot.png)

API: https://expense-tracker-eftk.onrender.com

Note: this runs on a free server that sleeps when idle, so the first request can take up to a minute to wake up. After that it responds quickly.

Swagger UI (try it live): https://expense-tracker-eftk.onrender.com/swagger-ui.html

How to try the website:
1. Sign up with a username and password, then log in
2. Type a sentence like "spent 120 on lunch today" in the AI box and click **Fill with AI**
3. Check the filled-in details and press **Add**
4. Watch the monthly total, category chart and summary update

How to try the API:
1. POST /api/auth/signup to create an account
2. POST /api/auth/login and copy the token
3. Click Authorize, paste the token
4. Try the expense endpoints

## Tech Stack
Java 21, Spring Boot, Spring Security (JWT, BCrypt), Spring Data JPA, PostgreSQL (Neon), Maven, Docker, Render, JUnit 5, Mockito, Swagger (springdoc), HTML, CSS, JavaScript, Chart.js, Google Gemini API

## Features
- Sign up and log in with BCrypt-hashed passwords and JWT tokens; every user only sees their own expenses
- **AI expense entry:** type a sentence, and the title, amount, category and date are filled in for you to confirm
- Web dashboard: monthly total card, doughnut chart by category and a monthly summary
- Add, view, update and delete expenses
- Input validation with clear error messages
- Consistent JSON error responses (404 for missing expenses)
- Stores expense records in PostgreSQL using Spring Data JPA
- Filter expenses by category (case-insensitive)
- Pagination and sorting for the expense list
- Monthly spending summary grouped by category (SQL aggregation)

## How the AI Feature Works
1. The browser sends your sentence to `POST /api/ai/parse` with your JWT token.
2. The Spring Boot backend adds today's date (India time) to a prompt and calls the Google Gemini API, asking for JSON with `title`, `amount`, `category` and `expenseDate`.
3. The backend returns that JSON and the form fills itself in.
4. You check the details and press Add. Nothing is saved until you confirm.

Design choices:
- The Gemini API key stays on the server (read from an environment variable) and is never sent to the browser.
- Only logged-in users can call the AI endpoint.
- Input must be 1 to 200 characters, which protects the free quota.
- If Gemini is busy or fails, the API returns a clean 502 error and the page tells the user to try again or fill the form by hand.

## Setup
1. Install Java 21 and PostgreSQL.
2. Create a database named `expense_tracker`.
3. Set these environment variables:
    - `DB_PASSWORD`: your PostgreSQL password
    - `JWT_SECRET`: a long random string (at least 64 characters)
    - `GEMINI_API_KEY`: optional; a free key from Google AI Studio. Without it, everything works except the AI button.
4. Run `./mvnw spring-boot:run` (on Windows: `mvnw.cmd spring-boot:run`).
5. The app runs at `http://localhost:8080`.

Never commit real secrets. The repository only reads them from environment variables.

## API Endpoints
Endpoints under `/api/expenses` and `/api/ai` need the header `Authorization: Bearer <token>`.

| Method | URL | What it does | Success status |
|---|---|---|---|
| POST | /api/auth/signup | Creates an account | 201 |
| POST | /api/auth/login | Returns a JWT token | 200 |
| POST | /api/ai/parse | Turns a sentence into expense fields | 200 |
| POST | /api/expenses | Adds a new expense | 201 |
| GET | /api/expenses | Retrieves your expenses | 200 |
| GET | /api/expenses/{id} | Retrieves an expense by ID | 200 |
| PUT | /api/expenses/{id} | Updates an existing expense | 200 |
| DELETE | /api/expenses/{id} | Deletes an expense | 204 |
| GET | /api/expenses/summary?year=2027&month=1 | Total spent per category for a month | 200 |

## Query Parameters
`GET /api/expenses` accepts these optional parameters:

| Parameter | Example | What it does |
|---|---|---|
| category | `?category=food` | Returns only that category (ignores capital letters) |
| page | `?page=0` | Which page to return, starting from 0 |
| size | `?size=5` | How many expenses per page |
| sort | `?sort=expenseDate,desc` | Sorts by a field, `asc` or `desc` |

Example: `GET /api/expenses?category=Food&page=0&size=5&sort=expenseDate,desc`

## Example Request
`POST /api/expenses`

```json
{
  "title": "Lunch",
  "amount": 150.50,
  "category": "Food",
  "expenseDate": "2027-01-01"
}
```

## Example Request and Response (AI parsing)
`POST /api/ai/parse`

```json
{ "text": "spent 250 on movie yesterday" }
```

Response:

```json
{ "title": "Movie", "amount": 250, "category": "Fun", "expenseDate": "2026-12-30" }
```

## Example Response (Monthly Summary)
`GET /api/expenses/summary?year=2027&month=1`

```json
[
  { "category": "Food", "total": 420.00 },
  { "category": "Travel", "total": 80.00 }
]
```

## What I Learned
- Classes in `src/test` aren't part of the running app. I put my exception handler there by mistake, so validation errors kept using Spring's default response until I moved it to `src/main`.
- A `@RestControllerAdvice` class handles errors for every endpoint in one place, so the controller methods don't repeat error checks and every error has the same JSON shape.
- `findById` returns an `Optional`, so I used `orElseThrow` to return a 404 when an expense doesn't exist.
- PostgreSQL doesn't reuse ids. After I deleted expenses 1 and 2, the next expense got id 3.
- Using a database entity directly as a request body lets a client send its own `id`, which can overwrite another user's row (mass assignment). I fixed signup by using a small `SignupRequest` record that only accepts a username and a password.
- Calling a third-party API means handling its failures: I catch Gemini errors and return a clean 502, and I validate input length before calling it.
- Secrets (database password, JWT secret, API key) come from environment variables, not from the code.
- Unit tests with mocks run anywhere, but a test that starts the whole Spring app needs a database. I marked that one as disabled with a reason.