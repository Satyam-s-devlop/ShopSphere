# ShopSphere · COD portfolio demo

This local simulation records fictional orders only. No gateway, money collection, shipment, stock reservation or fulfillment is connected. Use fictional data only.

Local URL after startup — http://127.0.0.1:4200

## Run locally

Use Node.js 22.12+ (Node 24 LTS recommended), npm and a running MongoDB database.
Open a terminal in the extracted folder containing package.json. These macOS/Linux
commands install this project's packages and generate a private local configuration.
Run the configuration step once per project. It refuses to overwrite an existing .env.

~~~sh
npm install
node -e "const fs=require('node:fs');fs.writeFileSync('.env',fs.readFileSync('.env.example','utf8').replace('JWT_SECRET=', 'JWT_SECRET='+require('node:crypto').randomBytes(48).toString('hex')),{flag:'wx'})"
npm run dev
~~~

The default URI uses local MongoDB on port 27017. For a different server edit
MONGODB_URI in .env before startup and include a dedicated database name.
Use an empty development database. Keep .env private. The app binds to loopback.
Open the printed URL and choose **New here? Create an account**. Use a test email
and a unique password of at least eight characters. Ctrl+C stops the app.

If MongoDB is unreachable, check the URI and database service. If the port is
busy, set PORT in .env to another free port. Vite development updates also use
PORT + 10000. Restart after backend or environment changes.

## Test and build

- Run `npm test` for the Node test suite. These tests require only Node.
  Route tests use simulated collections and user identities. They do not exercise
  Express middleware, JWT verification, browser rendering or a live MongoDB instance.
- Stop the dev server, run `npm run build`, then `npm start` to serve dist locally.
- React calls the Express 5 REST API on the same origin. Account passwords are
  salted and hashed using Node scrypt. An eight-hour JWT is stored in an
  HTTP-only cookie. API writes include the custom X-App header set by src/shared.jsx.
  Sign-out clears the browser cookie. There is no server-side token revocation.
- Designed for local portfolio demonstrations. No email verification, password
  recovery or production infrastructure is included.

## Manual checks

1. Register and browse the six seeded items. Filter by category or search for Lamp.
2. Open the product, add it twice and verify the subtotal. Reload and check the cart.
3. Register another user and verify that the cart is empty. Return to the first
   account, decrease the quantity and remove the last item.
4. To manage products, promote a registered test account from a second terminal
   in this folder. Substitute the exact account email in the command below.

~~~sh
npm run admin -- shopper@example.com
~~~

Reload after promotion. Use New product, choose an illustration, enter a whole
rupee price, save, edit and remove the item. Check that an ordinary account has
no editing controls. Removed products are archived and disappear from the catalog
on refresh. Unavailable cart lines must be removed before checkout. Seeding does not restore archived items.

## API and scope

POST /api/register (name, email, password), POST /api/login (email, password),
GET /api/me and POST /api/logout handle sessions. Sign in to access the catalog.

- GET /api/products lists active items. Admins can POST /api/products or use
  PUT and DELETE /api/products/:id. Product fields are name, description,
  category, design and price (integer INR). See rules.js for allowed choices.
- GET /api/cart returns product IDs mapped to quantities. PUT /api/cart/:id
  sets an absolute quantity with a JSON body like {"qty":2} (1–99).
  DELETE /api/cart/:id removes a line. The ID is the product ID.
- React, Tailwind CSS 4 and original inline SVG illustrations power the storefront.

## Cash on delivery walkthrough

1. Sign in with a local test account. Add two Weekenders and one Halo Mini to the cart.
2. Select **Review COD checkout**. With the original sample prices, the total is
   ₹9,030 (2 × ₹3,290 + ₹2,450). Prices are whole INR. No extra fees or taxes apply.
3. Select **Place demo COD order** once. Check the confirmation, order number,
   date, line items and **Payment pending** status. No payment details or
   delivery address are requested. The saved cart should be empty.
4. Open **My orders**. Reload, sign out and back in, and restart the app and
   local database using the same data directory. The order should remain.
   A different test account should have a separate order history.
5. To test a stale review, change a product price from an admin account in
   another browser profile before confirming. Refresh the cart and review again.
   If the response was interrupted, check My orders before starting a new checkout.

## Checkout API and storage

All three routes run after the sign-in middleware. No user ID is accepted from
the request body. For API writes the existing client sends X-App: ShopSphere.

- GET /api/checkout reads the owner's cart and current active products. It
  validates quantities (1–99), prices and line items and calculates the INR total.
  The review key identifies this account, cart revision and priced items.
- POST /api/orders accepts only {"key":"<review key>"}. The server repeats the
  calculation and rejects missing items, extra fields, empty carts and stale
  reviews. New orders return 201 with method COD and paymentStatus pending.
  Retrying a completed review returns the same order (200). A concurrent
  cart change may return 409. Refresh before proceeding.
- GET /api/orders returns only the signed-in user's snapshots, newest first.
  Catalog edits do not change previously recorded prices.

MongoDB stores profiles in users, the catalog in products, and one shopping
document per account. On first access the original carts records are copied
into shopping and retained unchanged. Avoid running the old and new servers
against the same database concurrently. Use a separate local development database.

A revision check and one atomic document update save the order and clear the
cart together on standalone MongoDB. Product prices are sampled at validation
time. There is no catalog lock or inventory tracking. Embedded history is
intended for small demo datasets and subject to MongoDB's document size limit.

## Automated coverage

Run node --test with no database, account, network or installed npm packages.
Tests use an in-memory collection substitute and mock user identities. They
cover pricing, invalid records, tampering, account separation, price changes,
archived items, stale carts, retries, simultaneous submissions and history order.
The manual checks above cover real browser, session and database behavior.
