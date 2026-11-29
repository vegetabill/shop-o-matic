# Shop-o-matic API

Rails 8 API backend for the Shop-o-matic household shopping list app.

## Requirements

- Ruby 3.3+
- PostgreSQL 14+
- Bundler 2.x

## Setup

### 1. Install dependencies

```bash
cd api
bundle install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env` with your database credentials and a strong `JWT_SECRET`.

Alternatively, use Rails credentials:

```bash
bin/rails credentials:edit
```

Add:
```yaml
jwt_secret: your-strong-secret-here
```

### 3. Create and migrate the database

```bash
bin/rails db:create
bin/rails db:migrate
```

### 4. (Optional) Seed development data

```bash
bin/rails db:seed
```

This creates a demo user, household, and some sample items. It also prints a JWT you can use immediately for testing.

### 5. Start the server

```bash
bin/rails server
# or
bin/rails s -p 3000
```

The API will be available at `http://localhost:3000`.

---

## Authentication Flow

1. The mobile app obtains a Google ID token via Google Sign-In SDK.
2. POST the token to `/api/v1/auth/google`:
   ```json
   { "id_token": "<google_id_token>" }
   ```
3. The server verifies it with Google, creates/finds the user, and returns a JWT:
   ```json
   {
     "token": "<jwt>",
     "user": { "id": 1, "email": "...", "name": "...", "google_avatar_url": "..." }
   }
   ```
4. Include the JWT in all subsequent requests:
   ```
   Authorization: Bearer <jwt>
   ```

JWTs expire after 30 days.

---

## API Reference

### Auth

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/auth/google` | Exchange Google ID token for JWT |

**Request:**
```json
{ "id_token": "eyJ..." }
```

**Response (200):**
```json
{
  "token": "eyJ...",
  "user": { "id": 1, "email": "user@example.com", "name": "Jane", "google_avatar_url": "https://..." }
}
```

---

### Households

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/households` | List user's households |
| POST | `/api/v1/households` | Create a new household |
| GET | `/api/v1/households/:id` | Get a household |
| POST | `/api/v1/households/join` | Join via share token |

**Create household:**
```json
{ "household": { "name": "The Smith Family" } }
```

**Join household:**
```json
{ "share_token": "uuid-here" }
```

Creating or joining a household automatically seeds:
- 1 store: "Grocery Store" (#4CAF50)
- 14 default categories (Produce, Dairy Case, Meat & Seafood, etc.)

---

### Stores

All scoped under `/api/v1/households/:household_id/stores`

| Method | Path | Description |
|--------|------|-------------|
| GET | `/stores` | List stores |
| POST | `/stores` | Create store |
| PUT | `/stores/:id` | Update store |
| DELETE | `/stores/:id` | Delete store |

**Create/update store:**
```json
{ "store": { "name": "Costco", "color": "#E53935" } }
```

**Category order:** each store response includes `category_ids`, the store's custom category order for shopping mode. An empty list means the store uses the household's default order (the order `GET /categories` returns).

To set the order, send a top-level `category_ids` with `PUT /stores/:id`. It replaces the whole order; categories not listed appear after the listed ones in default order.

```json
{ "store": { "name": "Costco", "color": "#E53935" }, "category_ids": [12, 3, 7] }
```

- `"category_ids": []` resets the store to the default order.
- Leaving `category_ids` out keeps the current order.
- Ids that aren't the household's categories, or repeated ids, return 422 and change nothing.
- `POST /stores` ignores `category_ids`; new stores use the default order.
- Deleting a category removes it from every store's order.

---

### Categories

All scoped under `/api/v1/households/:household_id/categories`

| Method | Path | Description |
|--------|------|-------------|
| GET | `/categories` | List categories |
| POST | `/categories` | Create category |
| PUT | `/categories/:id` | Update category |
| DELETE | `/categories/:id` | Delete category |

**Create/update category:**
```json
{ "category": { "name": "International Foods" } }
```

---

### Descriptors

Descriptor words (such as "frozen" or "organic") are moved after a comma when item names are saved, so "Frozen spinach" becomes "Spinach, frozen". Each household starts with a default list and can edit it. A household's last descriptor can't be deleted. If a household somehow has no descriptors, the defaults are added back the next time the list is fetched or an item name is saved; a list with at least one word is never changed. Changing the list affects only names saved afterwards; existing items are not renamed.

All scoped under `/api/v1/households/:household_id/descriptors`

| Method | Path | Description |
|--------|------|-------------|
| GET | `/descriptors` | List descriptors (alphabetical) |
| POST | `/descriptors` | Create descriptor |
| PUT | `/descriptors/:id` | Update descriptor |
| DELETE | `/descriptors/:id` | Delete descriptor |

**Create/update descriptor:**
```json
{ "descriptor": { "word": "Roasted" } }
```

The word is stripped and lowercased (`"roasted"` is returned). It must be a single word (letters, digits, hyphens) and unique within the household; otherwise the response is `422` with `details` such as `["Descriptor already exists"]` or `["Descriptor must be a single word"]`.

Deleting a household's only descriptor returns `422` with `details: ["A household must keep at least one descriptor"]`.

**Descriptor response shape:**
```json
{ "id": 1, "word": "roasted", "household_id": 1, "created_at": "...", "updated_at": "..." }
```

---

### Items

All scoped under `/api/v1/households/:household_id/items`

| Method | Path | Description |
|--------|------|-------------|
| GET | `/items` | List items (supports `?on_list=true`, `?q=search`) |
| POST | `/items` | Create item and add to list, or reuse a matching item (see below) |
| PUT | `/items/:id` | Update item |
| PATCH | `/items/:id` | Partial update: only the fields sent change |
| POST | `/items/:id/add_to_list` | Put item back on list |
| POST | `/items/:id/purchase` | Mark item as purchased |
| POST | `/items/:id/unpurchase` | Unmark item as purchased |
| POST | `/items/:id/mark_unavailable` | Remove from list without purchasing |

**Create item:**
```json
{
  "item": {
    "name": "Almond Milk",
    "notes": "Unsweetened, 64oz",
    "category_id": 2,
    "store_ids": [1, 3]
  }
}
```

Item names are matched ignoring case, extra spaces, commas, and word order, so "Frozen spinach", "frozen  SPINACH", and "Spinach, frozen" are the same item. If a matching item already exists in the household, `POST /items` does not create a new one: it puts the existing item back on the list and returns it with **`200`**, leaving its name, notes, category, priority, and stores unchanged (any other fields sent are ignored). A new item returns **`201`**. When several pre-existing items match, the oldest is reused.

New names are saved in canonical form: whitespace collapsed, the first letter capitalized, and any of the household's [descriptors](#descriptors) moved after a comma in lowercase, alphabetically. For example, "organic Frozen spinach" is saved as "Spinach, frozen, organic". Names of items that existed before this rule are not changed.

**Update item:**
```json
{
  "item": {
    "name": "Oat Milk",
    "category_id": 2,
    "store_ids": [1]
  }
}
```

Renames (via PUT or PATCH) are canonicalized the same way. Renaming to a name that matches a *different* item returns `422`:

```json
{ "error": "Validation failed: Name matches existing item \"Spinach, frozen\"", "details": ["Name matches existing item \"Spinach, frozen\""] }
```

**Partial update (PATCH):**

Only the fields you send change. The `item` key is optional. `store_ids` is top-level and replaces the item's stores only when present; `[]` clears them.

```sh
# Remove all store tags, leaving everything else unchanged
curl -X PATCH http://localhost:8080/api/v1/households/1/items/5 \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"store_ids": []}'
```

**Item response shape:**
```json
{
  "id": 1,
  "name": "Almond Milk",
  "notes": "Unsweetened, 64oz",
  "on_list": true,
  "purchased_at": null,
  "household_id": 1,
  "category": { "id": 2, "name": "Dairy Case" },
  "stores": [{ "id": 1, "name": "Grocery Store", "color": "#4CAF50" }],
  "added_by_user_id": 1,
  "updated_by_user_id": 1,
  "created_at": "2024-01-01T00:00:00.000Z",
  "updated_at": "2024-01-01T00:00:00.000Z"
}
```

**Item filters:**
- `GET /items?on_list=true` — only items currently on the list
- `GET /items?q=milk` — search by name for autocomplete. Every word of the query must appear in the name, in any order, ignoring case and extra spaces; partial words match (`?q=froz spin` finds "Spinach, frozen").

---

### Shopping Mode

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/households/:household_id/shopping/end` | End shopping mode |

Ending shopping mode sets `on_list=false` and `purchased_at=nil` for all items that have been purchased. Items remain in the database for autocomplete history.

**Response:**
```json
{ "message": "Shopping mode ended", "items_cleared": 5 }
```

---

## Item Lifecycle

```
History (on_list=false, purchased_at=nil)
    ↑ end shopping / mark_unavailable
    |
    ├─ add_to_list → On List (on_list=true, purchased_at=nil)
    |                        ↓ purchase
    |                Purchased (on_list=true, purchased_at=<time>)
    |                        ↓ end shopping
    └─────────────────────────
```

Items are **never deleted** — they remain as autocomplete history. When a user types an item name, query `?q=<name>` to suggest previously used items.

---

## Error Responses

All errors return JSON with an `error` key:

```json
{ "error": "Unauthorized: Token has expired" }
```

Validation errors also include `details`:

```json
{
  "error": "Validation failed: Name can't be blank",
  "details": ["Name can't be blank"]
}
```

| Status | Meaning |
|--------|---------|
| 200 | Success |
| 201 | Created |
| 400 | Bad request (missing required param) |
| 401 | Unauthorized (missing/invalid/expired JWT) |
| 404 | Not found |
| 422 | Validation error |

---

## Health Check

```
GET /health
→ 200 { "status": "ok" }
```

---

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | Full Postgres URL (overrides individual DB_ vars) | — |
| `DB_HOST` | Postgres host | `localhost` |
| `DB_PORT` | Postgres port | `5432` |
| `DB_USERNAME` | Postgres username | — |
| `DB_PASSWORD` | Postgres password | — |
| `JWT_SECRET` | Secret key for signing JWTs | Dev fallback in development |
| `PORT` | Port to listen on | `3000` |
| `RAILS_ENV` | Rails environment | `development` |
| `RAILS_MAX_THREADS` | Puma thread count | `5` |
| `WEB_CONCURRENCY` | Puma worker count (production) | `2` |
