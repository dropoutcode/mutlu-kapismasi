import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";

type AyarlanacakCerezler = {
  name: string;
  value: string;
  options: CookieOptions;
}[];

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: AyarlanacakCerezler) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Server Component içinden çağrıldıysa yazamayız; middleware
            // zaten oturumu tazeliyor, sorun değil.
          }
        },
      },
    }
  );
}
