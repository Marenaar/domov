/* Nastavení celé aplikace (stejné pro všechna zařízení).
   Klíč „anon“ / „publishable“ ze Supabase je veřejný: do prohlížeče se dostane tak jako tak
   a data chrání pravidla v databázi (supabase/schema.sql), ne utajení klíče. Proto může být v repozitáři.
   Najdeš ho v Supabase: Project Settings → API Keys. Bez klíče aplikace funguje jen v tomto zařízení. */
export const SUPABASE_URL='https://ywfpcvstjkenzwhkziez.supabase.co';
export const SUPABASE_KEY='sb_publishable_6JtIN8J0M9dYclh7BXU8JA_xPX5FwXO';

/* Google Client ID pro import kalendáře (nepovinné). Hodnota v Nastavení na zařízení má přednost. */
export const GOOGLE_CLIENT_ID='';
