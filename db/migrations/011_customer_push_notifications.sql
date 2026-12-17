BEGIN;

CREATE TABLE IF NOT EXISTS public.customer_push_tokens (
  id bigserial PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  expo_push_token text NOT NULL CHECK (length(expo_push_token) BETWEEN 20 AND 255),
  is_active boolean NOT NULL DEFAULT true,
  consented_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_id, expo_push_token)
);

CREATE INDEX IF NOT EXISTS customer_push_tokens_order_active_idx
  ON public.customer_push_tokens (order_id) WHERE is_active=true;

GRANT SELECT, INSERT, UPDATE ON public.customer_push_tokens TO cloudl_app;
GRANT USAGE, SELECT ON SEQUENCE public.customer_push_tokens_id_seq TO cloudl_app;

INSERT INTO public.schema_migrations (version)
VALUES ('011_customer_push_notifications')
ON CONFLICT (version) DO NOTHING;

COMMIT;
