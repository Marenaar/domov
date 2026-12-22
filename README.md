# Domov 🏡

Domácí webová aplikace pro dva lidi (já + manželka): sdílený nákupní seznam řazený podle nejlevnějšího obchodu, společný kalendář, úkoly, recepty a rychlé odkazy do obchodů.

Aplikace je čisté HTML + CSS + JavaScript rozdělený do ES modulů (`js/`). Nemá build krok ani závislosti, hostuje se zdarma na GitHub Pages a dá se nainstalovat na plochu jako PWA (funguje i offline).

**Repozitář:** https://github.com/Marenaar/domov

---

## Funkce

Mazání se dá vždy vrátit tlačítkem „Vrátit“ v oznámení dole (na počítači i Ctrl+Z). Stav ukládání ukazuje štítek v záhlaví; podrobnosti případné chyby jsou v Nastavení. Na počítači fungují zkratky: `/` přidat, `1`–`5` záložky. **Obnovit** (šipka v záhlaví, na telefonu i stažení stránky dolů) odešle a stáhne změny a načte nejnovější verzi aplikace; když vyjde nová verze, aplikace sama nabídne „Načíst“. Přehled změn je v [CHANGELOG.md](CHANGELOG.md) a v aplikaci v Nastavení › Co je nového (při vydání nové verze přidejte nahoru nový oddíl `## X.Y · datum`).

| Sekce | Co dělá |
|---|---|
| **Domů** | Co dnes potřebujete: datum a dnešní události (s osobou), kam nakoupit (obchody s počtem položek a cenou) a otevřené úkoly, které jde rovnou odškrtnout. |
| **Nákup** | Seznam položek s počtem kusů. Klepnutím na název se položka odškrtne, klepnutím na cenu (tužku) se otevře úprava názvu, počtu a cen v obchodech; aplikace položku zařadí do karty obchodu, kde je nejlevnější (nejvíc položek nahoře). Ceny jdou psát s čárkou. Koupené položky si aplikace pamatuje: při dalším přidání doplní minulé ceny (našeptávač) a nabízí je v sekci „Koupit znovu“. |
| **Kalendář** | Měsíční mřížka s legendou osob (měsíc se mění šipkami, přejetím prstu nebo klávesami ←/→). Události mají čas a přiřazenou osobu, jdou upravit klepnutím na tužku. Umí import z Google Kalendáře (jen čtení). |
| **Úkoly** | Seznam s přiřazením osoby, odškrtáváním a úpravou v dialogu. |
| **Recepty** | Recepty se surovinami, postupem a odkazem na zdroj, oblíbené nahoře, hledání podle názvu i suroviny. Zaškrtnuté suroviny jdou jedním klepnutím na nákupní seznam: „2 vejce“ se přidá jako *vejce × 2*, „500 g mouky“ jako *mouky (500 g)*. Co už na seznamu je (i v jiném pádě, např. mouka/mouky), se nepřidá podruhé. |
| **Nastavení** | Otevírá se ozubeným kolem v záhlaví. Přihlášení, přezdívka, pozvání partnera, seznam obchodů (přidat, smazat, odkazy, Kupi.cz), import Google kalendáře (Client ID je v „Pokročilé“), záloha a obnova dat. |

---

## Jak aplikaci spustit

1. V repozitáři zapni **Settings → Pages → Deploy from a branch → `main` / root**.
2. Aplikace pak poběží na `https://marenaar.github.io/domov/`.
3. Otevři ji na telefonu a přidej na plochu (Přidat na plochu / Instalovat). Díky `manifest.json` a service workeru (`sw.js`) má aplikace vlastní ikonu a otevře se i bez připojení; změny provedené offline se odešlou, jakmile je zařízení zase online.

Lokálně spusť v kořeni repozitáře jednoduchý server, např. `python3 -m http.server 8000`, a otevři `http://localhost:8000`. Přímé otevření `index.html` ze souboru nefunguje, protože prohlížeč nenačte ES moduly z `file://`. Service worker se registruje jen na `https://`.

**Testy:** `npm test` (potřebuje jen Node 20+, žádné balíčky). Na GitHubu je spouští workflow `.github/workflows/test.yml` při každém pushi.

---

## Ukládání dat a synchronizace

- **Lokálně:** data jsou v `localStorage` prohlížeče (klíč `domov`), nastavení v `domov-cfg`, stav synchronizace v `domov-sb`. Aplikace funguje i bez přihlášení a bez sítě.
- **Sdílení mezi zařízeními:** přes **Supabase** (Postgres). Každý se přihlásí svým Google účtem, oba jste členy jedné „domácnosti“ a databáze pustí ke každé domácnosti jen její členy (Row Level Security). V prohlížeči není žádný token s přístupem k ničemu jinému.
- **Jména:** každý si po přihlášení nastaví svou přezdívku (Nastavení → Účet a sdílení). Výchozí je křestní jméno z Google účtu. Přezdívky se ukládají u členů domácnosti a aplikace je používá všude, kde dřív byla „Já“ a „Manželka“.
- **Data v databázi:** tabulka `records`, jeden řádek na záznam (položka, událost, úkol, recept, obchod, jména, události z Googlu). Smazaný záznam zůstane jako náhrobek (`deleted`), aby se nevrátil z druhého zařízení.
- **Slučování změn:** každý záznam má časové razítko poslední úpravy `m`, vyhrává novější. Databáze starší verzí novější nepřepíše (funkce `push_records`).
- **Kdy se synchronizuje:** po každé změně (se zpožděním 1,5 s), hned když druhé zařízení něco změní (Supabase Realtime), při návratu na záložku, po obnovení připojení a každých 60 s. Stahují se jen záznamy změněné od poslední synchronizace.
- **Neodeslané změny:** zařízení si pamatuje, kterou verzi každého záznamu už server má. Co je místně novější, se odešle při další synchronizaci, i po výpadku sítě nebo zavření aplikace.

### Nastavení Supabase (jednorázově)

1. **Databáze:** v Supabase otevři *SQL Editor → New query*, vlož celý soubor [`supabase/schema.sql`](supabase/schema.sql) a spusť (*Run*). Skript jde spustit i opakovaně.
2. **Google přihlášení:** v [Google Cloud Console](https://console.cloud.google.com) v projektu s kalendářem otevři *Pověření → ID klienta OAuth* (stávající webového klienta, nebo vytvoř nový typu *Webová aplikace*):
   - do *Autorizovaných URI přesměrování* přidej `https://ywfpcvstjkenzwhkziez.supabase.co/auth/v1/callback`,
   - zkopíruj *Client ID* a *Client secret*.
   - Obrazovka souhlasu ve stavu *Testování* s vašimi dvěma e-maily jako testovacími uživateli zajistí, že se nikdo jiný nepřihlásí.
3. V Supabase *Authentication → Sign In / Providers → Google* zapni poskytovatele a vlož Client ID a Client secret.
4. V Supabase *Authentication → URL Configuration* nastav *Site URL* na `https://marenaar.github.io/domov/` a do *Redirect URLs* přidej `https://marenaar.github.io/domov/` (pro lokální vývoj i `http://localhost:8000/`).
5. V Supabase *Project Settings → API Keys* zkopíruj klíč **anon** (nebo *publishable*) a vlož ho do `js/config.js` jako `SUPABASE_KEY`. Tento klíč je veřejný (je vidět v každém prohlížeči), data chrání pravidla v databázi. **Klíč `service_role` / *secret* sem nikdy nedávej.**
6. Volitelně vlož do `js/config.js` i `GOOGLE_CLIENT_ID` (pro import kalendáře), ať ho není potřeba zadávat na každém zařízení.

### Aby se projekt v Supabase nepozastavil

Bezplatný tarif pozastaví projekt, který má za posledních 7 dní málo dotazů do databáze. Proto [`.github/workflows/supabase-keepalive.yml`](.github/workflows/supabase-keepalive.yml) dvakrát denně pošle do databáze pár neškodných dotazů (funkce `my_email()` bez přihlášení, vrací prázdný text). Ručně: GitHub → *Actions → Supabase – udržet v provozu → Run workflow*. Když Supabase neodpovídá, běh selže a GitHub pošle e-mail. Pozastavený projekt se obnoví v Supabase tlačítkem *Restore project*.

### Propojení a převod ze starého sdílení přes Gist

1. Na zařízení, které mělo nastavený GitHub token: **Nastavení → Přihlásit se přes Google → Založit domácnost**.
2. Tamtéž **Pozvat**: zadej e-mail Google účtu partnera.
3. Klikni na **Převést data z gistu**. Aplikace stáhne poslední stav z gistu, sloučí ho s daty v zařízení, nahraje ho do Supabase a token ze zařízení smaže. Data, která byla jen v zařízení, se nahrají i bez tohoto kroku hned po připojení.
4. Partner na svém telefonu: **Nastavení → Přihlásit se přes Google**. Do domácnosti se přidá sám podle pozvánky a stáhne všechna data. Pokud měl také token, může stejně kliknout na „Převést data z gistu“.
5. Nakonec na GitHubu token smaž (*Settings → Developer settings → Personal access tokens*). Gist můžeš nechat jako zálohu, nebo ho smazat.

---

## Google Kalendář (jen čtení)

Události se načítají na každém zařízení zvlášť tlačítkem v kalendáři a ukládají se pod osobu, které zařízení patří (po přihlášení podle účtu, jinak „Toto zařízení patří“ v nastavení). Události, které jsou v obou kalendářích, se zobrazí jako společné.

**Získání Client ID:**
1. Na [console.cloud.google.com](https://console.cloud.google.com) vytvoř projekt a zapni **Google Calendar API**.
2. Nastav obrazovku souhlasu: typ *Externí*, stav *Testování*, přidej oba e-maily jako testovací uživatele.
3. **Pověření → ID klienta OAuth → Webová aplikace**. Do *Autorizovaných zdrojů JavaScriptu* zadej adresu aplikace bez cesty (např. `https://marenaar.github.io`).
4. Client ID vlož do nastavení (nebo do `js/config.js`). Při prvním přihlášení se zobrazí varování o neověřené aplikaci: zvol *Rozšířené* a pokračuj.

Import čte události od minulého měsíce do čtyř měsíců dopředu (se stránkováním, tedy i víc než 250 událostí na kalendář). Vícedenní celodenní události se rozdělí po dnech (max. 31).

---

## Záloha

V **Nastavení → Záloha** lze stáhnout celý stav jako JSON (`domov-RRRR-MM-DD.json`) a později ho nahrát zpět. Obnova se nejdřív potvrdí a nahradí stav na všech propojených zařízeních: položky, které v záloze nejsou, se smažou i v databázi.

---

## Struktura kódu

| Soubor | Obsah |
|---|---|
| `index.html` | Jen kostra stránky (hlavička, navigace, dialogy) a načtení `js/main.js`. |
| `css/app.css`, `css/mobile.css` | Základní vzhled a mobilní/tabletový vzhled (spodní lišta, dotykové cíle, safe-area). |
| `js/main.js` | Vstupní bod: poskládá záložky v pořadí navigace a spustí synchronizaci. |
| `js/model.js` | Čistá logika stavu: výchozí data, `stamp()`, `merge()`, `prune()`, záloha, `allEvents()`, `best()`. Bez DOM, testuje se v Node. |
| `js/ingredients.js` | Převod surovin z receptu na položky nákupu (`parseIng()`, `stem()`, `toShopping()`). Bez DOM, testuje se v Node. |
| `js/store.js` | Stav `S` a nastavení `CFG` v `localStorage`, `save()` a háčky pro vykreslení a synchronizaci. |
| `js/ui.js` | `render()`, registr záložek `TABS`, akce tlačítek přes `on('nazev', fn)`, `status()`, `toast()`. |
| `js/config.js` | Adresa a veřejný klíč Supabase, výchozí Google Client ID. |
| `js/sync.js` | Přihlášení (Supabase Auth), domácnost a pozvánky, synchronizace a Realtime. |
| `js/records.js` | Převod mezi stavem `S` a řádky tabulky `records` (co odeslat, jak sloučit stažené). Bez DOM, testuje se v Node. |
| `js/gist.js` | Jednorázové načtení dat ze starého gistu při převodu. |
| `supabase/schema.sql` | Tabulky, pravidla přístupu (RLS) a funkce v databázi. |
| `js/google.js` | Import z Google Kalendáře. |
| `js/views/*.js` | Jednotlivé záložky: `home`, `shop`, `calendar`, `tasks`, `recipes`, `settings` (+ `stores` jako karta v Nastavení). |
| `tests/*.test.js` | Testy (`node --test`). `sw.test.js` hlídá, že service worker ukládá všechny soubory z `js/` a `css/`. |
| `tests/sql/` | Test databázového schématu (pravidla přístupu, pozvánky, slučování) proti obyčejnému Postgresu, spouští ho CI. |
| `manifest.json`, `sw.js`, `icon-*.png` | PWA: instalace na plochu a offline režim. |

Konvence:

- **Stav:** objekt `S` (`stores`, `items`, `events`, `tasks`, `recipes`, `names`, `del`, `g`, `updated`), konfigurace zařízení `CFG` (Client ID, `me`). Ostatní moduly čtou `S` z `store.js`, celý ho nahrazuje jen `replaceState()`.
- **Změna dat:** upravit `S` a zavolat `save()`. To orazítkuje změněné záznamy, uloží je, překreslí a naplánuje synchronizaci.
- **Pohled:** soubor v `js/views/` s default exportem `{id, label, icon, view, nav?}` (icon = název ikony z `js/icons.js`, `nav:false` = není ve spodní liště). `view()` vrací HTML (uživatelský text vždy přes `esc()`). Tlačítka mají `data-a="akce"` a `data-i="id"`, obsluha se registruje přes `on('akce', (tlačítko, id) => …)`, formuláře přes `onSubmit('idFormuláře', fn)`.
- **Nový soubor** je potřeba přidat do `SHELL` v `sw.js` (hlídá to test) a při změně souborů zvýšit `CACHE`.
- **Vzhled:** CSS proměnné v `:root`, automatický tmavý režim přes `prefers-color-scheme`.

---

## Bezpečnost

- Přihlášení je přes Google účet (Supabase Auth). Relace je v `localStorage` tohoto prohlížeče, platí jen pro tuto aplikaci a dá se ukončit odhlášením.
- Databáze pouští ke každé domácnosti jen její členy. Aplikace zapisuje jen přes funkce v databázi, které vždy pracují s domácností přihlášeného uživatele, přímý zápis do tabulek je zakázaný. Domácnost má nejvýš dva členy a přidat se do ní dá jen pozvánkou na konkrétní e-mail.
- Klíč Supabase v `js/config.js` je veřejný klíč typu *anon*. Tajný klíč *service_role* do aplikace nepatří.
- Pokud Google obrazovka souhlasu zůstane ve stavu *Testování*, přihlásí se jen vy dva (testovací uživatelé).
- Odkazy obchodů musí začínat `http://` nebo `https://` (jiné adresy, např. `javascript:`, se nepřijmou ani nevykreslí).

---

## Možná vylepšení

- Historie cen a sledování změn
- Opakované události v kalendáři
- Kategorie nebo oddělené seznamy nákupů
- Úprava událostí v kalendáři (zatím jen přidat a smazat)
- Písmo uložené přímo v repozitáři (teď ho service worker ukládá z Google Fonts při první návštěvě)
