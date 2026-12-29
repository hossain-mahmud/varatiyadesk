-- VaratiyaDesk: Caretaker Provisioning, Account Status Lifecycle, and Multi-Property Assignments
-- This migration is idempotent and safe to run multiple times in Supabase SQL Editor.

-- 1. Add account status column to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'profiles_status_check'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_status_check
      CHECK (status IN ('active', 'on_hold', 'removed'));
  END IF;
END $$;

-- Optional metadata columns for audit/lifecycle visibility
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email TEXT;

-- 2. Create relational join table for caretaker <-> property assignments
CREATE TABLE IF NOT EXISTS public.caretaker_properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id bigint NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  caretaker_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT caretaker_properties_unique UNIQUE (property_id, caretaker_id)
);

CREATE INDEX IF NOT EXISTS idx_caretaker_properties_caretaker_id
  ON public.caretaker_properties(caretaker_id);

CREATE INDEX IF NOT EXISTS idx_caretaker_properties_property_id
  ON public.caretaker_properties(property_id);

-- 3. Backfill existing properties.caretaker_id assignments into caretaker_properties
INSERT INTO public.caretaker_properties (property_id, caretaker_id, assigned_by)
SELECT p.id, p.caretaker_id, p.owner_id
FROM public.properties p
WHERE p.caretaker_id IS NOT NULL
  AND EXISTS (SELECT 1 FROM public.profiles pr WHERE pr.id = p.caretaker_id)
ON CONFLICT (property_id, caretaker_id) DO NOTHING;

-- 4. Enable RLS on caretaker_properties
ALTER TABLE public.caretaker_properties ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "owners_manage_caretaker_properties" ON public.caretaker_properties;
CREATE POLICY "owners_manage_caretaker_properties"
  ON public.caretaker_properties
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.properties p
      WHERE p.id = caretaker_properties.property_id
        AND p.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.properties p
      WHERE p.id = caretaker_properties.property_id
        AND p.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "caretakers_read_own_assignments" ON public.caretaker_properties;
CREATE POLICY "caretakers_read_own_assignments"
  ON public.caretaker_properties
  FOR SELECT
  TO authenticated
  USING (caretaker_id = auth.uid());

-- 5. Helper function: verify user is an active caretaker assigned to a property
DROP FUNCTION IF EXISTS public.is_active_caretaker_for_property(uuid, uuid);
CREATE OR REPLACE FUNCTION public.is_active_caretaker_for_property(
  p_property_id bigint,
  p_user_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles pr
    WHERE pr.id = p_user_id
      AND pr.role = 'caretaker'
      AND pr.status = 'active'
  )
  AND (
    EXISTS (
      SELECT 1
      FROM public.caretaker_properties cp
      WHERE cp.property_id = p_property_id
        AND cp.caretaker_id = p_user_id
    )
    OR EXISTS (
      SELECT 1
      FROM public.properties p
      WHERE p.id = p_property_id
        AND p.caretaker_id = p_user_id
    )
  );
$$;

-- 6. Scoped RLS policies for active caretakers via caretaker_properties
-- Note: Permissive policies are OR'd in PostgreSQL. If you have older caretaker
-- policies that only check properties.caretaker_id without checking profiles.status = 'active',
-- consider replacing them with these policies in Supabase Dashboard > Authentication > Policies.

DROP POLICY IF EXISTS "caretakers_select_assigned_properties_v2" ON public.properties;
CREATE POLICY "caretakers_select_assigned_properties_v2"
  ON public.properties
  FOR SELECT
  TO authenticated
  USING (public.is_active_caretaker_for_property(id, auth.uid()));

DROP POLICY IF EXISTS "caretakers_select_assigned_units_v2" ON public.units;
CREATE POLICY "caretakers_select_assigned_units_v2"
  ON public.units
  FOR SELECT
  TO authenticated
  USING (public.is_active_caretaker_for_property(property_id, auth.uid()));

DROP POLICY IF EXISTS "caretakers_select_assigned_tenants_v2" ON public.tenants;
CREATE POLICY "caretakers_select_assigned_tenants_v2"
  ON public.tenants
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.units u
      WHERE u.id = tenants.unit_id
        AND public.is_active_caretaker_for_property(u.property_id, auth.uid())
    )
  );

DROP POLICY IF EXISTS "caretakers_manage_assigned_rent_payments_v2" ON public.rent_payments;
CREATE POLICY "caretakers_manage_assigned_rent_payments_v2"
  ON public.rent_payments
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.tenants t
      JOIN public.units u ON u.id = t.unit_id
      WHERE t.id = rent_payments.tenant_id
        AND public.is_active_caretaker_for_property(u.property_id, auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.tenants t
      JOIN public.units u ON u.id = t.unit_id
      WHERE t.id = rent_payments.tenant_id
        AND public.is_active_caretaker_for_property(u.property_id, auth.uid())
    )
  );

DROP POLICY IF EXISTS "caretakers_manage_assigned_utility_bills_v2" ON public.utility_bills;
CREATE POLICY "caretakers_manage_assigned_utility_bills_v2"
  ON public.utility_bills
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.units u
      WHERE u.id = utility_bills.unit_id
        AND public.is_active_caretaker_for_property(u.property_id, auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.units u
      WHERE u.id = utility_bills.unit_id
        AND public.is_active_caretaker_for_property(u.property_id, auth.uid())
    )
  );

DROP POLICY IF EXISTS "caretakers_select_assigned_requests_v2" ON public.requests;
CREATE POLICY "caretakers_select_assigned_requests_v2"
  ON public.requests
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.units u
      WHERE u.id = requests.unit_id
        AND public.is_active_caretaker_for_property(u.property_id, auth.uid())
    )
  );

DROP POLICY IF EXISTS "caretakers_update_assigned_requests_v2" ON public.requests;
CREATE POLICY "caretakers_update_assigned_requests_v2"
  ON public.requests
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.units u
      WHERE u.id = requests.unit_id
        AND public.is_active_caretaker_for_property(u.property_id, auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.units u
      WHERE u.id = requests.unit_id
        AND public.is_active_caretaker_for_property(u.property_id, auth.uid())
    )
  );
