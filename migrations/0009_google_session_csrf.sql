-- Bind each direct Google session to a random CSRF token. The session cookie
-- remains HttpOnly; the separate CSRF cookie is readable by the same-origin SPA
-- and is checked against this hash on every cookie-authenticated mutation.
ALTER TABLE google_sessions ADD COLUMN csrf_hash TEXT;
