import { createClient } from "@/lib/supabase/server";

export type Me = {
  staffId: string;
  name: string;
  role: "owner" | "manager";
  restaurantId: string;
  restaurantName: string;
};

// Who is signed in, and for which restaurant. null = signed in but not on any staff list.
export async function getMe(): Promise<Me | null> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return null;
  const { data } = await supabase
    .from("staff")
    .select("id, name, role, restaurant_id, restaurants(name)")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  const restaurant = data.restaurants as unknown as { name: string } | null;
  return {
    staffId: data.id,
    name: data.name,
    role: data.role,
    restaurantId: data.restaurant_id,
    restaurantName: restaurant?.name ?? "",
  };
}
