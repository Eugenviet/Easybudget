-- ============================================================================
-- EasyBudget: Strict Single-Owner RLS Isolation for households, household_users,
-- and transactions.
-- Safe to run multiple times (idempotent).
-- ============================================================================

-- 1. Ensure RLS is enabled on target tables and anon has zero direct access
ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.households FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.household_users FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.transactions FROM PUBLIC, anon;

GRANT SELECT, INSERT, UPDATE ON TABLE public.households TO authenticated;
GRANT SELECT, INSERT ON TABLE public.household_users TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.transactions TO authenticated;

-- 2. Remove any legacy/over-permissive policies on households, household_users,
--    and transactions so no weak OR-policy remains active.
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('households', 'household_users', 'transactions')
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON %I.%I',
      pol.policyname,
      pol.schemaname,
      pol.tablename
    );
  END LOOP;
END $$;

-- 3. Strict single-owner policies for public.households
CREATE POLICY "households_select_own"
  ON public.households
  FOR SELECT
  TO authenticated
  USING (owner_user_id = auth.uid());

CREATE POLICY "households_insert_own"
  ON public.households
  FOR INSERT
  TO authenticated
  WITH CHECK (owner_user_id = auth.uid());

CREATE POLICY "households_update_own"
  ON public.households
  FOR UPDATE
  TO authenticated
  USING (owner_user_id = auth.uid())
  WITH CHECK (owner_user_id = auth.uid());

-- 4. Strict policies for public.household_users
-- Prevents joining another user's household directly via REST API.
CREATE POLICY "household_users_select_own"
  ON public.household_users
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "household_users_insert_own_owned_household"
  ON public.household_users
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.households h
      WHERE h.id = household_id
        AND h.owner_user_id = auth.uid()
    )
  );

-- 5. Strict single-owner policies for public.transactions
CREATE POLICY "transactions_select_own"
  ON public.transactions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.households h
      WHERE h.id = transactions.household_id
        AND h.owner_user_id = auth.uid()
    )
  );

CREATE POLICY "transactions_insert_own"
  ON public.transactions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.households h
      WHERE h.id = transactions.household_id
        AND h.owner_user_id = auth.uid()
    )
  );

CREATE POLICY "transactions_update_own"
  ON public.transactions
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.households h
      WHERE h.id = transactions.household_id
        AND h.owner_user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.households h
      WHERE h.id = transactions.household_id
        AND h.owner_user_id = auth.uid()
    )
  );

CREATE POLICY "transactions_delete_own"
  ON public.transactions
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.households h
      WHERE h.id = transactions.household_id
        AND h.owner_user_id = auth.uid()
    )
  );

-- 6. Immutability guard: prevent changing transaction.household_id on UPDATE
CREATE OR REPLACE FUNCTION public.prevent_transaction_household_reassignment()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.household_id IS DISTINCT FROM OLD.household_id THEN
    RAISE EXCEPTION 'Forbidden: household_id of a transaction cannot be changed'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_transaction_household_reassignment ON public.transactions;
CREATE TRIGGER trg_prevent_transaction_household_reassignment
  BEFORE UPDATE ON public.transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_transaction_household_reassignment();
