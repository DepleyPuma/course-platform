-- CUTOVER: run only after the new app is live, because the old app changes
-- passwords through this function. The new app uses Supabase Auth directly.
drop function public.change_user_password(text, text);
