-- ============================================================================
-- EasyBudget: Tariffs (FREE / PAID), Server-Side Quota & Admin Management
-- Safe to run multiple times (idempotent).
-- Canonical quota calendar month timezone: Asia/Ho_Chi_Minh (UTC+7).
-- ============================================================================

-- 1. Extend public.profiles with role, plan, and subscription_expires_at
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user',
  ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS subscription_expires_at TIMESTAMPTZ NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'profiles_role_check'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_role_check CHECK (role IN ('user', 'owner'));
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'profiles_plan_check'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_plan_check CHECK (plan IN ('free', 'paid'));
  END IF;
END $$;

-- 2. Protect role, plan, and subscription_expires_at against client tampering
CREATE OR REPLACE FUNCTION public.protect_profile_billing_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow trusted Supabase SQL Editor / service_role or verified admin RPC
  IF current_user IN ('postgres', 'supabase_admin', 'service_role')
     AND (auth.uid() IS NULL OR current_setting('easybudget.admin_rpc', true) = '1') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.role := 'user';
    NEW.plan := 'free';
    NEW.subscription_expires_at := NULL;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.plan IS DISTINCT FROM OLD.plan
       OR NEW.subscription_expires_at IS DISTINCT FROM OLD.subscription_expires_at THEN
      RAISE EXCEPTION 'Forbidden: role and subscription fields can only be updated by an administrator'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_billing_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_billing_columns
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_billing_columns();

-- 3. Monthly created-transactions counter (deletion does NOT restore monthly quota)
CREATE TABLE IF NOT EXISTS public.monthly_transaction_usage (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  month_key TEXT NOT NULL, -- 'YYYY-MM' in Asia/Ho_Chi_Minh
  created_count INTEGER NOT NULL DEFAULT 0 CHECK (created_count >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, month_key)
);

ALTER TABLE public.monthly_transaction_usage ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own monthly usage" ON public.monthly_transaction_usage;
CREATE POLICY "Users can view own monthly usage"
  ON public.monthly_transaction_usage
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Note: No INSERT/UPDATE/DELETE policies are granted on monthly_transaction_usage
-- so clients can never directly reset or alter their own monthly counters.
REVOKE ALL ON TABLE public.monthly_transaction_usage FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.monthly_transaction_usage TO authenticated;

CREATE INDEX IF NOT EXISTS idx_monthly_transaction_usage_month_key
  ON public.monthly_transaction_usage (month_key);

-- Backfill existing transactions using the same single-owner binding (h.owner_user_id)
INSERT INTO public.monthly_transaction_usage (user_id, month_key, created_count, updated_at)
SELECT
  h.owner_user_id AS user_id,
  to_char(COALESCE(t.created_at, NOW()) AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM') AS month_key,
  COUNT(*)::INTEGER AS created_count,
  NOW() AS updated_at
FROM public.transactions t
JOIN public.households h ON h.id = t.household_id
JOIN public.profiles p ON p.id = h.owner_user_id
GROUP BY h.owner_user_id, to_char(COALESCE(t.created_at, NOW()) AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM')
ON CONFLICT (user_id, month_key) DO UPDATE
  SET created_count = GREATEST(public.monthly_transaction_usage.created_count, EXCLUDED.created_count),
      updated_at = NOW();

-- 4. Atomic server-side enforcement on every new transaction (expenses + income combined)
-- Single-user budget model: quota is bound directly to auth.uid(), verified against h.owner_user_id.
CREATE OR REPLACE FUNCTION public.enforce_transaction_monthly_quota()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_household_owner_id UUID;
  v_quota_user_id UUID;
  v_month_key TEXT;
  v_plan TEXT;
  v_expires_at TIMESTAMPTZ;
  v_is_paid BOOLEAN;
  v_used INTEGER;
  c_free_limit CONSTANT INTEGER := 30;
BEGIN
  -- Canonical calendar month across all clients
  v_month_key := to_char(NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM');

  -- Resolve the budget owner from the target household
  SELECT h.owner_user_id
  INTO v_household_owner_id
  FROM public.households h
  WHERE h.id = NEW.household_id;

  IF v_household_owner_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: household not found'
      USING ERRCODE = '42501';
  END IF;

  -- Bind quota directly to the authenticated creator (auth.uid()),
  -- ensuring it matches the budget owner in this single-user-per-budget model.
  IF auth.uid() IS NOT NULL THEN
    IF auth.uid() IS DISTINCT FROM v_household_owner_id THEN
      RAISE EXCEPTION 'Forbidden: cannot create transaction in another user budget'
        USING ERRCODE = '42501';
    END IF;
    v_quota_user_id := auth.uid();
  ELSE
    -- Trusted backend / SQL Editor context
    v_quota_user_id := v_household_owner_id;
  END IF;

  SELECT p.plan, p.subscription_expires_at
  INTO v_plan, v_expires_at
  FROM public.profiles p
  WHERE p.id = v_quota_user_id;

  v_is_paid := (
    COALESCE(v_plan, 'free') = 'paid'
    AND (v_expires_at IS NULL OR v_expires_at > NOW())
  );

  -- Ensure usage row exists and lock it atomically to prevent parallel race conditions
  INSERT INTO public.monthly_transaction_usage (user_id, month_key, created_count, updated_at)
  VALUES (v_quota_user_id, v_month_key, 0, NOW())
  ON CONFLICT (user_id, month_key) DO NOTHING;

  SELECT u.created_count
  INTO v_used
  FROM public.monthly_transaction_usage u
  WHERE u.user_id = v_quota_user_id
    AND u.month_key = v_month_key
  FOR UPDATE;

  IF NOT v_is_paid AND COALESCE(v_used, 0) >= c_free_limit THEN
    RAISE EXCEPTION 'FREE_MONTHLY_LIMIT_REACHED'
      USING ERRCODE = 'P0001',
            DETAIL = json_build_object(
              'limit', c_free_limit,
              'used', v_used,
              'month', v_month_key
            )::TEXT;
  END IF;

  UPDATE public.monthly_transaction_usage
  SET created_count = created_count + 1,
      updated_at = NOW()
  WHERE user_id = v_quota_user_id
    AND month_key = v_month_key;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_transaction_monthly_quota ON public.transactions;
CREATE TRIGGER trg_enforce_transaction_monthly_quota
  BEFORE INSERT ON public.transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_transaction_monthly_quota();

-- 5. Helper: server-side owner verification
CREATE OR REPLACE FUNCTION public.is_app_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role = 'owner'
  );
$$;

REVOKE ALL ON FUNCTION public.is_app_owner() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_app_owner() TO authenticated;

-- 6. Current user's live subscription & monthly quota status
CREATE OR REPLACE FUNCTION public.get_my_subscription_status()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_month_key TEXT := to_char(NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM');
  v_role TEXT := 'user';
  v_plan TEXT := 'free';
  v_expires_at TIMESTAMPTZ := NULL;
  v_is_paid_active BOOLEAN := FALSE;
  v_effective_plan TEXT := 'free';
  v_used INTEGER := 0;
  c_free_limit CONSTANT INTEGER := 30;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
  END IF;

  SELECT p.role, p.plan, p.subscription_expires_at
  INTO v_role, v_plan, v_expires_at
  FROM public.profiles p
  WHERE p.id = v_user_id;

  v_is_paid_active := (
    COALESCE(v_plan, 'free') = 'paid'
    AND (v_expires_at IS NULL OR v_expires_at > NOW())
  );
  v_effective_plan := CASE WHEN v_is_paid_active THEN 'paid' ELSE 'free' END;

  SELECT COALESCE(u.created_count, 0)
  INTO v_used
  FROM public.monthly_transaction_usage u
  WHERE u.user_id = v_user_id
    AND u.month_key = v_month_key;

  v_used := COALESCE(v_used, 0);

  RETURN jsonb_build_object(
    'role', COALESCE(v_role, 'user'),
    'storedPlan', COALESCE(v_plan, 'free'),
    'effectivePlan', v_effective_plan,
    'isPaidActive', v_is_paid_active,
    'subscriptionExpiresAt', v_expires_at,
    'currentMonthKey', v_month_key,
    'usedThisMonth', v_used,
    'monthlyLimit', CASE WHEN v_is_paid_active THEN NULL ELSE c_free_limit END,
    'remainingThisMonth', CASE WHEN v_is_paid_active THEN NULL ELSE GREATEST(c_free_limit - v_used, 0) END,
    'canCreateTransaction', v_is_paid_active OR v_used < c_free_limit,
    'serverNow', NOW()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_subscription_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_subscription_status() TO authenticated;

-- 7. Admin RPC: List all users & real database statistics (owner only, no server pagination)
CREATE OR REPLACE FUNCTION public.admin_list_users(search_query TEXT DEFAULT '')
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_month_key TEXT := to_char(NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM');
  v_clean_search TEXT := lower(trim(COALESCE(search_query, '')));
  v_total_users INTEGER := 0;
  v_paid_users INTEGER := 0;
  v_free_users INTEGER := 0;
  v_total_tx INTEGER := 0;
  v_month_tx INTEGER := 0;
  v_users JSONB := '[]'::jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_app_owner() THEN
    RAISE EXCEPTION 'Forbidden: owner role required' USING ERRCODE = '42501';
  END IF;

  SELECT
    COUNT(*)::INTEGER,
    COUNT(*) FILTER (
      WHERE p.plan = 'paid'
        AND (p.subscription_expires_at IS NULL OR p.subscription_expires_at > NOW())
    )::INTEGER
  INTO v_total_users, v_paid_users
  FROM public.profiles p;

  v_free_users := GREATEST(v_total_users - v_paid_users, 0);

  SELECT COUNT(*)::INTEGER
  INTO v_total_tx
  FROM public.transactions;

  SELECT COALESCE(SUM(u.created_count), 0)::INTEGER
  INTO v_month_tx
  FROM public.monthly_transaction_usage u
  WHERE u.month_key = v_month_key;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', row_data.id,
        'email', row_data.email,
        'displayName', row_data.display_name,
        'createdAt', row_data.created_at,
        'role', row_data.role,
        'storedPlan', row_data.stored_plan,
        'effectivePlan', row_data.effective_plan,
        'subscriptionExpiresAt', row_data.subscription_expires_at,
        'subscriptionStatus', row_data.subscription_status,
        'currentMonthTransactions', row_data.month_tx_count,
        'totalTransactions', row_data.total_tx_count
      )
      ORDER BY row_data.created_at DESC
    ),
    '[]'::jsonb
  )
  INTO v_users
  FROM (
    SELECT
      p.id,
      p.email,
      p.display_name,
      p.created_at,
      p.role,
      p.plan AS stored_plan,
      CASE
        WHEN p.plan = 'paid'
             AND (p.subscription_expires_at IS NULL OR p.subscription_expires_at > NOW())
        THEN 'paid'
        ELSE 'free'
      END AS effective_plan,
      p.subscription_expires_at,
      CASE
        WHEN p.plan = 'paid'
             AND (p.subscription_expires_at IS NULL OR p.subscription_expires_at > NOW())
        THEN 'active'
        WHEN p.plan = 'paid'
             AND p.subscription_expires_at IS NOT NULL
             AND p.subscription_expires_at <= NOW()
        THEN 'expired'
        ELSE 'free'
      END AS subscription_status,
      COALESCE(u.created_count, 0)::INTEGER AS month_tx_count,
      COALESCE(tx_agg.total_count, 0)::INTEGER AS total_tx_count
    FROM public.profiles p
    LEFT JOIN public.monthly_transaction_usage u
      ON u.user_id = p.id
     AND u.month_key = v_month_key
    LEFT JOIN (
      SELECT h.owner_user_id, COUNT(*)::INTEGER AS total_count
      FROM public.transactions t
      JOIN public.households h ON h.id = t.household_id
      GROUP BY h.owner_user_id
    ) tx_agg
      ON tx_agg.owner_user_id = p.id
    WHERE v_clean_search = ''
       OR strpos(lower(p.email), v_clean_search) > 0
       OR strpos(lower(p.display_name), v_clean_search) > 0
  ) row_data;

  RETURN jsonb_build_object(
    'stats', jsonb_build_object(
      'totalUsers', v_total_users,
      'freeUsers', v_free_users,
      'paidUsers', v_paid_users,
      'totalTransactions', v_total_tx,
      'currentMonthTransactions', v_month_tx,
      'currentMonthKey', v_month_key
    ),
    'users', v_users
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_users(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_users(TEXT) TO authenticated;

-- 8. Admin RPC: Update user tariff & subscription expiration (owner only)
CREATE OR REPLACE FUNCTION public.admin_update_subscription(
  target_user_id UUID,
  next_plan TEXT,
  next_expires_at TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_plan TEXT := lower(trim(COALESCE(next_plan, '')));
  v_final_expires_at TIMESTAMPTZ;
  v_updated public.profiles%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_app_owner() THEN
    RAISE EXCEPTION 'Forbidden: owner role required' USING ERRCODE = '42501';
  END IF;

  IF target_user_id IS NULL THEN
    RAISE EXCEPTION 'Invalid target_user_id' USING ERRCODE = '22023';
  END IF;

  IF v_clean_plan NOT IN ('free', 'paid') THEN
    RAISE EXCEPTION 'Invalid plan: must be free or paid' USING ERRCODE = '22023';
  END IF;

  IF v_clean_plan = 'free' THEN
    v_final_expires_at := NULL;
  ELSE
    IF next_expires_at IS NULL THEN
      RAISE EXCEPTION 'Subscription expiration date is required for paid plan'
        USING ERRCODE = '22023';
    END IF;
    IF next_expires_at <= NOW() THEN
      RAISE EXCEPTION 'Subscription expiration date must be strictly in the future'
        USING ERRCODE = '22023';
    END IF;
    v_final_expires_at := next_expires_at;
  END IF;

  PERFORM set_config('easybudget.admin_rpc', '1', true);

  UPDATE public.profiles
  SET plan = v_clean_plan,
      subscription_expires_at = v_final_expires_at
  WHERE id = target_user_id
  RETURNING * INTO v_updated;

  PERFORM set_config('easybudget.admin_rpc', '0', true);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found' USING ERRCODE = 'P0002';
  END IF;

  RETURN jsonb_build_object(
    'id', v_updated.id,
    'email', v_updated.email,
    'displayName', v_updated.display_name,
    'role', v_updated.role,
    'storedPlan', v_updated.plan,
    'effectivePlan', CASE
      WHEN v_updated.plan = 'paid'
           AND (v_updated.subscription_expires_at IS NULL OR v_updated.subscription_expires_at > NOW())
      THEN 'paid'
      ELSE 'free'
    END,
    'subscriptionExpiresAt', v_updated.subscription_expires_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_subscription(UUID, TEXT, TIMESTAMPTZ) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_subscription(UUID, TEXT, TIMESTAMPTZ) TO authenticated;

-- ============================================================================
-- INITIAL OWNER SETUP (Run manually in Supabase SQL Editor after signing up):
--   UPDATE public.profiles
--   SET role = 'owner'
--   WHERE email = 'REPLACE_WITH_ADMIN_EMAIL';
-- ============================================================================
