BEGIN;

-- Extend the isolated payment-attempt ledger to support Chapa without changing
-- existing ArifPay attempts or enabling either provider for customers.
ALTER TABLE public.payment_attempts
  DROP CONSTRAINT IF EXISTS payment_attempts_provider_check;
ALTER TABLE public.payment_attempts
  ADD CONSTRAINT payment_attempts_provider_check
  CHECK (provider IN ('arifpay','chapa'));

ALTER TABLE public.payment_attempt_events
  DROP CONSTRAINT IF EXISTS payment_attempt_events_provider_check;
ALTER TABLE public.payment_attempt_events
  ADD CONSTRAINT payment_attempt_events_provider_check
  CHECK (provider IN ('arifpay','chapa'));

INSERT INTO public.payment_methods (id,label,payment_type,is_enabled,sort_order,instructions)
VALUES ('chapa_checkout','Chapa online checkout','online_payment',false,51,'Online payment through Chapa hosted checkout. Disabled until merchant approval and end-to-end validation.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.schema_migrations(version)
VALUES ('013_chapa_hosted_checkout')
ON CONFLICT (version) DO NOTHING;

COMMIT;
