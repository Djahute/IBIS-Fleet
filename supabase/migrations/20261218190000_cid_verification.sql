ALTER TABLE public.drivers
  ADD COLUMN IF NOT EXISTS cid_officer_name text,
  ADD COLUMN IF NOT EXISTS cid_badge_number text,
  ADD COLUMN IF NOT EXISTS cid_station text,
  ADD COLUMN IF NOT EXISTS cid_officer_phone text,
  ADD COLUMN IF NOT EXISTS cid_reference_number text,
  ADD COLUMN IF NOT EXISTS cid_verification_status text DEFAULT 'Pending'
    CHECK (cid_verification_status IN ('Pending', 'Cleared', 'Flagged')),
  ADD COLUMN IF NOT EXISTS cid_fee_amount numeric DEFAULT 300,
  ADD COLUMN IF NOT EXISTS cid_fee_paid boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS cid_notes text;

REVOKE SELECT (
  cid_officer_name,
  cid_badge_number,
  cid_station,
  cid_officer_phone,
  cid_reference_number,
  cid_verification_status,
  cid_fee_amount,
  cid_fee_paid,
  cid_notes
) ON TABLE public.drivers FROM PUBLIC, anon;

GRANT SELECT (
  cid_officer_name,
  cid_badge_number,
  cid_station,
  cid_officer_phone,
  cid_reference_number,
  cid_verification_status,
  cid_fee_amount,
  cid_fee_paid,
  cid_notes
) ON TABLE public.drivers TO authenticated;

REVOKE UPDATE (
  cid_officer_name,
  cid_badge_number,
  cid_station,
  cid_officer_phone,
  cid_reference_number,
  cid_verification_status,
  cid_fee_amount,
  cid_fee_paid,
  cid_notes
) ON TABLE public.drivers FROM PUBLIC, anon;

GRANT UPDATE (
  cid_officer_name,
  cid_badge_number,
  cid_station,
  cid_officer_phone,
  cid_reference_number,
  cid_verification_status,
  cid_fee_amount,
  cid_fee_paid,
  cid_notes
) ON TABLE public.drivers TO authenticated;
