-- ============================================================================
-- EasyBudget: Internal Transfers Support (type = 'transfer')
-- Safe to run multiple times (idempotent).
-- Preserves all existing transactions, RLS policies, and monthly quota logic.
-- ============================================================================

-- 1. Add destination payment method column for transfers
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS to_payment_method_id TEXT NULL
    REFERENCES public.payment_methods(id);

-- 2. Allow NULL category_id so transfers do not belong to expense/income categories
ALTER TABLE public.transactions
  ALTER COLUMN category_id DROP NOT NULL;

-- 3. Update type CHECK constraint to include 'transfer'
DO $$
DECLARE
  con RECORD;
BEGIN
  FOR con IN
    SELECT c.conname
    FROM pg_constraint c
    WHERE c.conrelid = 'public.transactions'::regclass
      AND c.contype = 'c'
      AND (
        c.conname = 'transactions_type_check'
        OR pg_get_constraintdef(c.oid) ~* '\ytype\y'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.transactions DROP CONSTRAINT IF EXISTS %I', con.conname);
  END LOOP;

  ALTER TABLE public.transactions
    ADD CONSTRAINT transactions_type_check
    CHECK (type IN ('expense', 'income', 'transfer'));
END $$;

-- 4. Enforce structural integrity for expense/income vs transfer rows
ALTER TABLE public.transactions
  DROP CONSTRAINT IF EXISTS transactions_transfer_integrity_check;

ALTER TABLE public.transactions
  ADD CONSTRAINT transactions_transfer_integrity_check
  CHECK (
    (
      type IN ('expense', 'income')
      AND category_id IS NOT NULL
      AND to_payment_method_id IS NULL
    )
    OR
    (
      type = 'transfer'
      AND category_id IS NULL
      AND to_payment_method_id IS NOT NULL
      AND to_payment_method_id <> payment_method_id
    )
  );

-- 5. Index for destination payment method lookups
CREATE INDEX IF NOT EXISTS idx_transactions_to_payment_method_id
  ON public.transactions (to_payment_method_id)
  WHERE to_payment_method_id IS NOT NULL;

-- 6. Cross-household reference & amount validation trigger
-- Ensures payment_method_id, to_payment_method_id, and category_id belong
-- strictly to the transaction's own household_id.
CREATE OR REPLACE FUNCTION public.validate_transaction_household_references()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.amount IS NULL OR NEW.amount <= 0 THEN
    RAISE EXCEPTION 'Invalid transaction amount: must be greater than 0'
      USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.payment_methods pm
    WHERE pm.id = NEW.payment_method_id
      AND pm.household_id = NEW.household_id
  ) THEN
    RAISE EXCEPTION 'Forbidden: payment_method_id does not belong to target household'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.type = 'transfer' THEN
    NEW.category_id := NULL;

    IF NEW.to_payment_method_id IS NULL
       OR NEW.to_payment_method_id = NEW.payment_method_id THEN
      RAISE EXCEPTION 'Invalid transfer: source and destination accounts must differ'
        USING ERRCODE = '22023';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.payment_methods pm
      WHERE pm.id = NEW.to_payment_method_id
        AND pm.household_id = NEW.household_id
    ) THEN
      RAISE EXCEPTION 'Forbidden: to_payment_method_id does not belong to target household'
        USING ERRCODE = '42501';
    END IF;
  ELSE
    IF NEW.category_id IS NULL OR NOT EXISTS (
      SELECT 1
      FROM public.categories c
      WHERE c.id = NEW.category_id
        AND c.household_id = NEW.household_id
    ) THEN
      RAISE EXCEPTION 'Forbidden: category_id does not belong to target household'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_transaction_household_references ON public.transactions;
CREATE TRIGGER trg_validate_transaction_household_references
  BEFORE INSERT OR UPDATE ON public.transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_transaction_household_references();
