# Project Context: VaratiyaDesk

- **Project Name**: VaratiyaDesk (Web-based rental & property management platform for Dhaka, Bangladesh).
- **Tech Stack**: Next.js (App Router), TypeScript, Tailwind CSS, Supabase (Auth + PostgreSQL).
- **Database Tables** (already created in Supabase with RLS):
  - `profiles` (`id`, `name`, `phone`, `role`)
  - `properties` (`id`, `owner_id`, `caretaker_id`, `title`, `property_type`, `address`, `details`)
  - `units` (`id`, `property_id`, `unit_name`, `base_rent`, `status`)
  - `tenants` (`id`, `user_id`, `unit_id`, `move_in_date`, `lease_status`)
  - `rent_payments` (`id`, `tenant_id`, `billing_month`, `amount_due`, `amount_paid`, `payment_date`, `status`)
  - `utility_bills` (`id`, `unit_id`, `bill_type`, `billing_month`, `amount`, `status`)
  - `requests` (`id`, `tenant_id`, `unit_id`, `category`, `subject`, `description`, `status`)
- **User Roles**: `'owner'`, `'caretaker'`, `'tenant'`.
- **Rules**:
  - Always write clean, responsive UI with Tailwind CSS.
  - Handle errors gracefully.
  - Use `@supabase/ssr` for server/client auth.
  - Do not modify database tables directly; they are already set up with RLS.
