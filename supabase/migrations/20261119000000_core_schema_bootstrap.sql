CREATE TABLE IF NOT EXISTS public.drivers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  full_name text,
  phone_number text,
  ghana_card_number text,
  area_of_residence text,
  license_class text,
  years_experience integer,
  app_rating numeric(4, 2),
  preferred_car text,
  payment_preference text,
  deposit_ready text,
  has_two_guarantors boolean NOT NULL DEFAULT false,
  vetting_status text NOT NULL DEFAULT 'Pending',
  admin_notes text
);

CREATE TABLE IF NOT EXISTS public.vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  lot_name text,
  lot_location text,
  dealer_phone text,
  car_model text,
  car_year integer,
  plate_or_chassis text,
  dealer_cash_price numeric(12, 2),
  dealer_net_weekly numeric(12, 2),
  finders_fee_ghs numeric(12, 2),
  weekly_commission_ghs numeric(12, 2),
  driver_all_in_daily numeric(12, 2),
  driver_all_in_weekly numeric(12, 2),
  driver_all_in_monthly numeric(12, 2),
  contract_duration_months integer
);
