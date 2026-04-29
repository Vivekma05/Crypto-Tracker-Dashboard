-- ============================================
-- CryptoTrack Supabase Database FIX
-- Run this in Supabase SQL Editor to fix RLS policies
-- This drops old policies and recreates them properly
-- ============================================

-- ============================================
-- Drop ALL existing policies first
-- ============================================
DROP POLICY IF EXISTS "Profiles are viewable by authenticated users" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;

DROP POLICY IF EXISTS "Users can view own watchlist" ON public.watchlists;
DROP POLICY IF EXISTS "Users can add to own watchlist" ON public.watchlists;
DROP POLICY IF EXISTS "Users can delete from own watchlist" ON public.watchlists;

DROP POLICY IF EXISTS "Users can view own portfolio" ON public.portfolio_holdings;
DROP POLICY IF EXISTS "Users can add to own portfolio" ON public.portfolio_holdings;
DROP POLICY IF EXISTS "Users can delete from own portfolio" ON public.portfolio_holdings;

DROP POLICY IF EXISTS "Admins can view all activity" ON public.activity_log;
DROP POLICY IF EXISTS "Authenticated users can insert activity" ON public.activity_log;
DROP POLICY IF EXISTS "System can insert activity" ON public.activity_log;

-- Also drop any admin policies if they exist
DROP POLICY IF EXISTS "Admins can view all watchlists" ON public.watchlists;
DROP POLICY IF EXISTS "Admins can view all portfolios" ON public.portfolio_holdings;
DROP POLICY IF EXISTS "Admins can update any profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can delete any profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can delete activity" ON public.activity_log;

-- ============================================
-- RLS Policies — Profiles
-- ============================================
-- All authenticated users can read all profiles
CREATE POLICY "Profiles are viewable by authenticated users"
  ON public.profiles FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- Users can update their own profile
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

-- Users can insert their own profile
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Admins can update ANY profile (for role changes)
CREATE POLICY "Admins can update any profile"
  ON public.profiles FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- Admins can delete any profile
CREATE POLICY "Admins can delete any profile"
  ON public.profiles FOR DELETE
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- ============================================
-- RLS Policies — Watchlists
-- ============================================
-- Users can see their own watchlist
CREATE POLICY "Users can view own watchlist"
  ON public.watchlists FOR SELECT
  USING (auth.uid() = user_id);

-- Admins can see ALL watchlists
CREATE POLICY "Admins can view all watchlists"
  ON public.watchlists FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- Users can add to their own watchlist
CREATE POLICY "Users can add to own watchlist"
  ON public.watchlists FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can delete from their own watchlist
CREATE POLICY "Users can delete from own watchlist"
  ON public.watchlists FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================
-- RLS Policies — Portfolio
-- ============================================
-- Users can see their own portfolio
CREATE POLICY "Users can view own portfolio"
  ON public.portfolio_holdings FOR SELECT
  USING (auth.uid() = user_id);

-- Admins can see ALL portfolios
CREATE POLICY "Admins can view all portfolios"
  ON public.portfolio_holdings FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- Users can add to their own portfolio
CREATE POLICY "Users can add to own portfolio"
  ON public.portfolio_holdings FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can delete from their own portfolio
CREATE POLICY "Users can delete from own portfolio"
  ON public.portfolio_holdings FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================
-- RLS Policies — Activity Log
-- ============================================
-- Admins can view all activity
CREATE POLICY "Admins can view all activity"
  ON public.activity_log FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- Any authenticated user can INSERT activity (for login/register/logout logging)
CREATE POLICY "Authenticated users can insert activity"
  ON public.activity_log FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- Admins can delete activity (clear log)
CREATE POLICY "Admins can delete activity"
  ON public.activity_log FOR DELETE
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- ============================================
-- Store email in profiles table for easier admin access
-- ============================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'email'
  ) THEN
    ALTER TABLE public.profiles ADD COLUMN email TEXT;
  END IF;
END$$;

-- ============================================
-- Update trigger to also store email
-- ============================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', 'User'),
    NEW.email,
    'user'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- Backfill emails for existing users from auth.users
-- ============================================
UPDATE public.profiles
SET email = auth_users.email
FROM auth.users AS auth_users
WHERE profiles.id = auth_users.id
AND (profiles.email IS NULL OR profiles.email = '');

-- ============================================
-- Set admin role for vivekma.23cse@cambridge.edu.in
-- ============================================
UPDATE public.profiles
SET role = 'admin'
WHERE email = 'vivekma.23cse@cambridge.edu.in';

-- Also try matching via auth.users in case email column wasn't populated yet
UPDATE public.profiles
SET role = 'admin'
WHERE id IN (
  SELECT id FROM auth.users WHERE email = 'vivekma.23cse@cambridge.edu.in'
);

-- ============================================
-- Done! Verify the admin was set:
-- ============================================
SELECT id, name, email, role FROM public.profiles WHERE role = 'admin';
