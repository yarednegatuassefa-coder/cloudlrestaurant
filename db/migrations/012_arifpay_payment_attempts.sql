BEGIN;

ALTER TABLE public.payment_methods
  DROP CONSTRAINT IF EXISTS payment_methods_check;
ALTER TABLE public.payment_methods
  DROP CONSTRAINT IF EXISTS payment_methods_payment_type_check;
ALTER TABLE public.payment_methods
  ADD CONSTRAINT payment_methods_payment_type_check
  CHECK (payment_type IN ('cash','manual_transfer','online_payment'));

INSERT INTO public.payment_methods (id,label,payment_type,is_enabled,sort_order,instructions)
VALUES ('arifpay_checkout','ArifPay online checkout','online_payment',false,50,'Online payment through ArifPay hosted checkout. Enabled only after production validation.')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_provider_verified_at timestamptz;

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_payment_status_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_payment_status_check
  CHECK (payment_status IN ('unpaid','awaiting_transfer','submitted','paid','rejected','refunded'));

DO $arifpay$
DECLARE constraint_row record;
BEGIN
  FOR constraint_row IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.orders'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%staff_payment_verified_at%'
  LOOP
    EXECUTE format('ALTER TABLE public.orders DROP CONSTRAINT %I', constraint_row.conname);
  END LOOP;
END $arifpay$;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_paid_verification_check
  CHECK (payment_status <> 'paid' OR staff_payment_verified_at IS NOT NULL OR payment_provider_verified_at IS NOT NULL);

ALTER TABLE public.order_events
  DROP CONSTRAINT IF EXISTS order_events_event_type_check;
ALTER TABLE public.order_events
  ADD CONSTRAINT order_events_event_type_check
  CHECK (event_type IN ('order_received','status_changed','payment_submitted','payment_verified','payment_provider_event','note'));

CREATE TABLE IF NOT EXISTS public.payment_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  provider text NOT NULL CHECK (provider IN ('arifpay')),
  nonce text NOT NULL UNIQUE,
  provider_session_id text UNIQUE,
  provider_transaction_id text,
  payment_url text,
  expected_amount_etb integer NOT NULL CHECK (expected_amount_etb > 0),
  currency text NOT NULL DEFAULT 'ETB' CHECK (currency = 'ETB'),
  status text NOT NULL DEFAULT 'creating'
    CHECK (status IN ('creating','create_unknown','created','pending','verification_pending','paid','failed','expired','cancelled')),
  provider_status text,
  create_response jsonb,
  last_verification jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  verified_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS payment_attempts_one_open_per_order
  ON public.payment_attempts(order_id)
  WHERE status IN ('creating','create_unknown','created','pending','verification_pending');

CREATE INDEX IF NOT EXISTS payment_attempts_order_created_idx
  ON public.payment_attempts(order_id,created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS payment_attempts_provider_transaction_unique
  ON public.payment_attempts(provider,provider_transaction_id)
  WHERE provider_transaction_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.payment_attempt_events (
  id bigserial PRIMARY KEY,
  payment_attempt_id uuid REFERENCES public.payment_attempts(id) ON DELETE SET NULL,
  provider text NOT NULL CHECK (provider IN ('arifpay')),
  event_key text NOT NULL UNIQUE,
  event_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  received_at timestamptz NOT NULL DEFAULT now(),
  verification_result jsonb
);

REVOKE ALL ON public.payment_attempts FROM PUBLIC;
REVOKE ALL ON public.payment_attempt_events FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE ON public.payment_attempts TO cloudl_app;
GRANT SELECT, INSERT, UPDATE ON public.payment_attempt_events TO cloudl_app;
GRANT USAGE, SELECT ON SEQUENCE public.payment_attempt_events_id_seq TO cloudl_app;

INSERT INTO public.schema_migrations(version)
VALUES ('012_arifpay_payment_attempts')
ON CONFLICT (version) DO NOTHING;

COMMIT;
