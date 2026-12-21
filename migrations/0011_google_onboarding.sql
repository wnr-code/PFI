-- Conditional onboarding for newly provisioned Google accounts. Existing rows
-- default to 0 so returning/legacy users are not forced through the form.
ALTER TABLE users ADD COLUMN whatsapp TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN onboarding_required INTEGER NOT NULL DEFAULT 0;
