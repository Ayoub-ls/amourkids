# AmourKids

The React store serves Daridja and French shoppers. The English dashboard at /admin uses Supabase Auth, Postgres and Storage. Netlify Functions serve the catalogue, checkout and public admin configuration.

## Live checkout

[Public shop](https://amourkids.netlify.app/) · [Talking book](https://amourkids.netlify.app/toy/book) · [Admin](https://amourkids.netlify.app/admin)

The Netlify production site and both configured local servers submit real orders to the same AmourKids Supabase project. Use STORE_MODE=demo in an isolated copy for practice. The public store runs independently of the local servers.

Only the talking book is active. Each of the 69 listed wilayas accepts delivery requests for confirmation by phone. The list contains 1,541 communes, organized using the [69-wilaya dataset](https://github.com/wadiemendja/algeria-communes-wilayas) under the MIT license in licenses/communes.txt. Home and pickup are preferences. Confirm the street address or pickup location during the call and record it with the shipment. The submitted order reserves stock, holds the merchandise subtotal, and leaves delivery and total empty. Under Orders, open the pending order, confirm availability and price by phone, enter the agreed fee in DA, select Confirmed and save. The database computes the final amount. A zero fee means free shipping. Cancel unfulfilled reservations to release stock.

## Open the project

Use Node 22.12+ or Node 24. From the directory containing package.json, run the following.

```sh
npm ci
npm run dev -- --host localhost --port 3000 --strictPort
```

- [Admin sign-in](http://localhost:3000/admin) opens the connected dashboard when the local environment is configured. Enter the approved email and open the sign-in link on this computer while the server is running. A password is only useful if you have already set one for this project's Auth account. Sign out when finished.
- [Sample dashboard](http://localhost:3000/admin?demo=1) is available while checkout is off. It uses fictional orders. Its edits stay in this browser and also affect the sample shop on reload. Choose Reset sample data to start over. With no project configuration, /admin opens this sample directly.
- [Talking book](http://localhost:3000/toy/book) shows the product and the narrated video. The sample store simulates checkout and never sends or saves customer contact details. The browser retains language, favourites and basket.
- Run `npm run build` and `npm run preview -- --host localhost --port 3000 --strictPort` with the dev server stopped to test the production build. Running `npm run offline` creates preview/index.html, a standalone store demo with the book video embedded. Admin and live checkout require the server.

## Using the dashboard

**Check the badge before editing.** Sample data means local practice. Supabase means that edits and uploads affect the connected project even when customer checkout is off. Preview catalogue shows saved Supabase products, including inactive items, in the same tab with simulated checkout. It only lists enabled delivery destinations. View store opens the customer experience.

- Overview shows delivered merchandise sales by order date in Algeria time, excluding delivery fees. The order count and status breakdown use the selected period. To confirm covers all pending orders. Low stock means active products with fewer than ten units available. Refresh to fetch new orders.
- Orders supports search, date and status filters and CSV export of all matching records. Protect downloaded files because they contain customer information. Confirm a new order by phone, book the shipment with Guepex manually, add tracking and change status to Shipped, then Delivered. Checkout reserves stock. Cancelling a pending or confirmed order releases those units once. For returns, inspect the item before adding it back manually.
- Products lets you edit both languages, photos, video, pricing, age range, stock and availability. The two-unit price applies to every pair, plus the standard price for an odd unit. The book uses 7,900 DA for one and 14,400 DA for two. Bundled files use public/media, including book-vsl.mp4 and book-vsl.webp. Product uploads go to a public bucket immediately. Removing media from a product detaches it without deleting the stored file.
- Delivery lets you enter each wilaya's home and pickup fees in whole DA. Leave an unsupported method blank. Zero is free delivery. Each order uses one flat fee for its method and wilaya. Verify the fee schedule, destinations and manually entered commune or agency before dispatch. Weight or commune pricing would require changes to the checkout and SQL.
- If another edit or checkout changes a record, refresh and reopen it before applying your changes.

## Connection and launch

The AmourKids project in Yube, Paris, is already initialized. Do not rerun the schema on that database. At setup there were five inactive products, 70 units of the book, 58 inactive zones without fees and no real orders. The other products and sample rates are illustrative. The ten product photos are generated mockups. Review them along with ages, descriptions, pricing, contact details, privacy, returns and delivery terms before selling.

The working copy uses an ignored .env.local. The CHECKOUT_SERVER_TOKEN in that file authenticates the server to the private amour-checkout Edge Function. The project secret stays in Supabase. The function checks this token itself before accessing the catalogue or placing orders. The deployment contains only its SHA-256 fingerprint. Keep the local checkout token off Netlify. Never send it in chat, include it in client code or commit it.

To rotate the token, remove the old token line in the local environment, run `node scripts/checkout-token.js`, redeploy supabase/functions/amour-checkout with its new fingerprint and the existing custom authentication setting, and update the server environment. Coordinate deployments to avoid downtime. Running this script alone does not change the deployed function.
 The source archive excludes local environment files. For a new copy, copy .env.example to .env.local and enter SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY from the [AmourKids project](https://supabase.com/dashboard/project/oyhtzqkfywfsskpklfat). Keep STORE_MODE=demo while preparing the shop. Never put SUPABASE_SECRET_KEY in client code, a VITE_ variable, chat or version control.

For a different, empty Supabase project only, run supabase/schema.sql, supabase/admin.sql, supabase/phone-shipping.sql and supabase/templates.sql in that order in SQL Editor. The templates start with zero stock. Keep email confirmation on. Add the owner's email in SQL Editor, replacing the example.

```sql
insert into amour_private.admins(email) values (lower('owner@example.org')) on conflict do nothing;
```

Only approved accounts with a confirmed email can access store records. To revoke access remove the email from amour_private.admins and revoke the user's sessions. For email links, check [Supabase Auth URL Configuration](https://supabase.com/dashboard/project/oyhtzqkfywfsskpklfat/auth/url-configuration) and include the exact URLs https://amourkids.netlify.app/admin and http://localhost:3000/admin under Redirect URLs. Verify where the link opens on the same device.

## Updating Netlify

1. Use the existing [amourkids project](https://app.netlify.com/projects/amourkids) on team aybDev. This was a manual deployment. Local edits require another deployment. Database updates through the dashboard are live immediately.
2. Production uses only SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and STORE_MODE=live. Keep server secrets off Netlify. The guest endpoint on Supabase is amour-storefront, deployed from supabase/functions/amour-checkout/storefront.ts as index.ts with checkout.js, validate.js and communes.js. It verifies the public project key itself and permits only catalogue reads and validated guest orders. The separate private function amour-checkout uses the original index.ts and fingerprint.js. If shared validation changes, update both functions and test each path.
3. After testing, prepare a clean source folder with package.json, package-lock.json, index.html, vite.config.js, netlify.toml, public, licenses, src, netlify, api, server, and the three shared JS files under supabase/functions/amour-checkout. Exclude all environment files and local credentials. The sibling AmourKids-Netlify directory is the initial upload snapshot. Refresh it with current files before reuse.
4. Use the Netlify connector to deploy the clean folder to the existing project. Netlify builds with Node 24, npm run build, dist and netlify/functions. A static dist upload alone omits the API. Verify the product, VSL, checkout, admin gate and both languages on the live URL. Review free-plan usage before advertising.

## Meta measurement

The Netlify production shop loads Meta Pixel 938366407778561 automatically after opt-in. Customers can opt in or withdraw in the privacy settings accessible from the footer and checkout. The checkout form has no advertising checkbox. The client sends PageView, ViewContent, AddToCart and InitiateCheckout. Never configure Purchase on a form submission, receipt page, button or admin session. Check the dataset for old automatic or manually configured Purchase rules before advertising.

For a fresh Supabase project only, apply delivery-69.sql after the product and zone templates, then confirmed-purchases.sql and send-purchases.sql. Apply first-confirmation.sql once for the internal dashboard. First confirmations counts each order by first confirmation date in Algeria regardless of advertising preferences or later status changes. These scripts are already installed in AmourKids. The two Edge Functions both include communes.js. The guest order handler requires a valid commune and wilaya pair. Existing orders keep their delivery information.

Save the Meta Conversions API token as META_CAPI_ACCESS_TOKEN in Supabase Vault. Do not include this value in source files or Netlify. The private scheduled job runs every minute. It skips delivery without a token. With opt-in, confirmation sends merchandise subtotal in DZD, a stable event ID, the timestamp of confirmation, order reference, item IDs and counts, page URL, browser user agent, ad identifiers when available, and the SHA-256 hash of the normalized phone. Unconfirmed and cancelled orders are excluded. No event is sent to reverse an already accepted purchase. Pending attribution is cleared after 30 days. Undelivered events expire after 6 days 23 hours or 46 hours after the first delivery attempt, whichever comes first.

For troubleshooting, inspect only non-identifying counts in the Supabase SQL editor.

```sql
select result, count(*) from amour_private.meta_orders
where confirmed_at is not null group by result;
```

Run `node tests/meta-browser.js` after a production build with CHROMIUM set. Adding `--live` uses the public site for reads. Both modes intercept checkout and Meta calls so they do not create orders or conversions.

## Checks

`npm test` runs local database, privilege and API tests. Set CHROMIUM to your Chrome or Chromium executable. With a separate demo server on localhost:3000 run `npm run test:dashboard` for the sample workspace and mocked sign-in, or `node tests/browser.js http://localhost:3000/` for store and video checks. Only run the store test against a demo server. `npm run test:browser` checks the standalone demo.
