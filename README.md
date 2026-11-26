# Revolutionals Resonance (Next.js + React + Supabase)

## Setup
1. Install Node.js 20.9 or newer.
2. Create a project at https://supabase.com, open **SQL Editor**, paste all of `supabase/schema.sql` and run it once.
   (Already ran it for the previous HTML version? Skip this; the database is unchanged.)
3. Copy `.env.example` to `.env.local` and add your Project URL and anon/publishable key.
4. Put `revolutionals-logo.png` and `time-problem-poster.png` in `public/images`.
5. Run `npm install`, then `npm run dev`, and open http://localhost:3000
6. In Supabase > Authentication > URL Configuration set Site URL to `http://localhost:3000`
   and add `http://localhost:3000/**` to Redirect URLs.
7. Sign up on the site, confirm the email in the same browser, then run in the SQL Editor:
   ```sql
   update public.profiles set is_admin = true
   where id = (select id from auth.users where email = 'you@example.com');
   ```
8. Go to Admin > Payment settings and Admin > Listings.

## Going live (Vercel)
1. Push this folder to GitHub (`.env.local` is ignored by git).
2. Import it at https://vercel.com and add both environment variables.
3. Deploy, then add the live address to Supabase's URL Configuration.
4. Set up custom SMTP in Supabase before real users join.

## Folders
- `app/` pages and global styles
- `components/` shared parts, account and admin screens
- `lib/` database client and formatting helpers
- `supabase/` database schema and security rules

Payments are confirmed manually: check the transaction ID and amount in your statement first.
