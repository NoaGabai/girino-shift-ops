-- Trigger functions are never called directly.
revoke execute on function public.link_staff_on_signup() from public, anon, authenticated;
revoke execute on function public.link_staff_on_insert() from public, anon, authenticated;
-- The privacy helpers are needed by RLS for signed-in staff only; they only reveal the caller's own restaurants.
revoke execute on function public.my_restaurant_ids() from public, anon;
revoke execute on function public.is_owner(uuid) from public, anon;
grant execute on function public.my_restaurant_ids() to authenticated;
grant execute on function public.is_owner(uuid) to authenticated;
