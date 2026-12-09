# Digital Public Library and Book Exchange System

A responsive community project website where registered members can:
- Register and log in using email and password.
- Add a book for free donation or book exchange.
- Browse and search community book listings.
- Request another member's book.
- Accept or decline requests received for their own books.
- View sent and received request status.
- Remove their own book listings.

## Project files
- `index.html` — page layout and login/registration forms.
- `style.css` — responsive visual design.
- `app.js` — Supabase authentication and application logic.
- `supabase-schema.sql` — database tables, indexes, trigger and Row Level Security policies.

## Setup (required for login and shared community data)

### 1. Create a Supabase project
1. Visit https://supabase.com/ and create an account.
2. Create a new project and wait until it is ready.
3. Open **SQL Editor** in the project dashboard.
4. Open `supabase-schema.sql`, copy all its contents, paste into SQL Editor and click **Run**.

### 2. Connect this website to Supabase
1. In Supabase, open **Project Settings → API** (or **Data API** depending on dashboard layout).
2. Copy the **Project URL**.
3. Copy the **anon / publishable key**. Do not use the `service_role` or secret key.
4. Open `app.js` in a code editor.
5. At the top, paste the values into `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
6. Save the file.

### 3. Configure email confirmation
In Supabase, open **Authentication → Providers → Email**. Keep email confirmation enabled for a real deployment. For a quick classroom test, you can temporarily disable confirmation, then register and log in immediately. Re-enable it before public use and configure the email settings.

### 4. Run locally
1. Keep all four project files in the same folder.
2. Open the folder in VS Code.
3. Install the **Live Server** extension.
4. Right-click `index.html` and choose **Open with Live Server**.
5. Register two test accounts in separate browser profiles to test book requests and owner acceptance.

### 5. Publish it online
Deploy the folder to a static host such as Netlify or GitHub Pages. The Supabase database remains the shared backend, so users visiting the public URL can see the same listings after signing in. Configure your production site URL and allowed redirect URLs in Supabase Authentication URL Configuration.

## Important security notes
- The frontend uses only the Supabase anon/publishable key. Never expose a service-role or secret key.
- Row Level Security is enabled. Signed-in users can browse books; members can add and remove only their own listings; only the owner can respond to requests; request records are visible only to the requester and owner.
- This is a student-project starter, not a fully audited production marketplace. Add moderation, abuse reporting, rate limits, verified contact/messaging and a dispute process before real-world public use.
- Do not ask users to publish personal phone numbers or sensitive information in book descriptions.
