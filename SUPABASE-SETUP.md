# SONAVIA GROCERY — Free Supabase setup

This repository includes the database schema starter for the SONAVIA admin backend.

## What is included
- Profiles with customer/admin/delivery roles
- Products and stock
- Orders and order items
- Delivery staff
- Delivery areas and PIN codes
- Store settings with Ormanjhi, Ranchi (835219) as the initial base location
- Row Level Security (RLS) policies: admin-only management for business data

## Create the free project
1. Open https://supabase.com and create/sign in to your own account.
2. Create a project and choose the **Free** plan. Do not add paid add-ons.
3. In the project dashboard, open **SQL Editor** → **New query**.
4. Copy all contents of `supabase/schema.sql`, paste it, and run it.
5. Open **Project Settings → API**. Copy the Project URL and the publishable/anon key.
6. Keep those two public client values ready for the website configuration step.

## Create the first admin securely
1. In Supabase **Authentication → Users**, create the admin user with an email/password that only the owner controls.
2. In SQL Editor, run this query after replacing the email with that exact admin email:

```sql
update public.profiles
set role = 'admin'
where id = (
  select id from auth.users
  where email = 'YOUR_ADMIN_EMAIL'
);
```

3. Confirm exactly one row was updated. Do not make public sign-up users admins.

## Security
- Never put the Supabase `service_role` / secret key in HTML, JavaScript, GitHub, or messages.
- The website may use only the Project URL and publishable/anon key. RLS policies protect database writes.
- Do not publish real customer data in screenshots or commit it to GitHub.
- Customer checkout and customer login must be wired to authenticated, server-validated order creation before accepting real orders. Never trust browser-supplied totals or payment status.

## Free-plan notes
Supabase Free currently includes a small database/storage allowance and may pause projects after a week of low activity. Check the current usage and pricing in the Supabase dashboard. Free hosting is suitable for a prototype/small pilot, not a guarantee of uninterrupted commercial operations.

## Current implementation status
The SQL schema is prepared, but no Supabase project is connected yet. The admin panel and storefront will not show live data until the owner creates the project, runs the SQL, and configures the public project URL/key. Real payment processing, SMS OTP, delivery maps/live tracking and notifications are separate integrations.
