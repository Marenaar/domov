# Domov 🏡

Domácí webová aplikace pro dva lidi (já + manželka): sdílený nákupní seznam řazený podle nejlevnějšího obchodu, společný kalendář, úkoly, recepty a rychlé odkazy do obchodů.

Aplikace je čisté HTML + CSS + JavaScript rozdělený do ES modulů (`js/`). Nemá build krok ani závislosti, hostuje se zdarma na GitHub Pages a dá se nainstalovat na plochu jako PWA (funguje i offline).

**Repozitář:** https://github.com/Marenaar/domov

---

## Funkce

| Sekce | Co dělá |
|---|---|
| **Domů** | Dlaždicová úvodní stránka: dnešní datum a události, počet věcí k nakoupení, otevřené úkoly, další událost, rychlé odkazy do obchodů. |
| **Nákup** | Seznam položek s počtem kusů. Tlačítkem „Upravit“ se mění název, počet a ceny v jednotlivých obchodech; aplikace položku zařadí do karty obchodu, kde je nejlevnější. Počítá součet za obchod a úsporu oproti nejdražšímu obchodu. Položky bez ceny jsou v kartě „Bez ceny“. |
| **Kalendář** | Měsíční mřížka (na telefonu se měsíc mění přejetím prstu). Události mají čas a přiřazenou osobu (já / manželka / oba), barevně odlišenou. Umí import z Google Kalendáře (jen čtení). |
| **Úkoly** | Jednoduchý seznam s přiřazením osoby a odškrtáváním. |
| **Recepty** | Recepty se surovinami, postupem a odkazem na zdroj, oblíbené nahoře, hledání podle názvu i suroviny. Zaškrtnuté suroviny jdou jedním klepnutím na nákupní seznam: „2 vejce“ se přidá jako *vejce × 2*, „500 g mouky“ jako *mouky (500 g)*. Co už na seznamu je (i v jiném pádě, např. mouka/mouky), se nepřidá podruhé. |
| **Obchody** | Odkazy na Albert, Lidl, Kaufland, Billa, Penny, Tesco, Rohlík.cz a Globus, plus Kupi.cz s akčními letáky. Obchody lze přidávat a mazat. |
| **Nastavení** | Jména osob, sdílení mezi zařízeními, Google Client ID, záloha a obnova dat. |

---

## Jak aplikaci spustit

1. V repozitáři zapni **Settings → Pages → Deploy from a branch → `main` / root**.
2. Aplikace pak poběží na `https://marenaar.github.io/domov/`.
3. Otevři ji na telefonu a přidej na plochu (Přidat na plochu / Instalovat). Díky `manifest.json` a service workeru (`sw.js`) má aplikace vlastní ikonu a otevře se i bez připojení; změny provedené offline se odešlou, jakmile je zařízení zase online.

Lokálně spusť v kořeni repozitáře jednoduchý server, např. `python3 -m http.server 8000`, a otevři `http://localhost:8000`. Přímé otevření `index.html` ze souboru nefunguje, protože prohlížeč nenačte ES moduly z `file://`. Service worker se registruje jen na `https://`.

**Testy:** `npm test` (potřebuje jen Node 20+, žádné balíčky). Na GitHubu je spouští workflow `.github/workflows/test.yml` při každém pushi.

---

## Ukládání dat a synchronizace

- **Lokálně:** data jsou v `localStorage` prohlížeče (klíč `domov`), nastavení v klíči `domov-cfg`.
- **Sdílení mezi zařízeními:** přes soukromý **GitHub Gist** (soubor `domov.json`).
  1. Na GitHubu vytvoř token (doporučeno *fine-grained* jen s oprávněním **Gists: Read and write** a s datem vypršení; klasický token se scope `gist` funguje taky).
  2. Vlož ho v **Nastavení → Sdílení mezi zařízeními** a klikni na „Uložit a synchronizovat“. ID gistu se vyplní samo.
  3. Na druhém zařízení použij „Zkopírovat odkaz pro druhého“. Odkaz nastaví token, gist i Client ID; před použitím se aplikace zeptá na potvrzení.
- **Slučování změn:** každý záznam má časové razítko poslední úpravy, vyhrává novější. Smazané položky se evidují jako „náhrobky“, aby se po synchronizaci nevrátily; náhrobky starší než 90 dní se zahazují.
- **Kdy se synchronizuje:** po každé změně (se zpožděním 1,5 s), při návratu na záložku, po obnovení připojení a každých 60 s. Najednou běží vždy jen jedna synchronizace.
- **Neodeslané změny:** příznak `domov-dirty` v `localStorage` si pamatuje, že místní změny ještě nejsou v gistu (např. po výpadku sítě). Při další synchronizaci se odešlou, i když mezitím nic dalšího nezměníš. Odesílá se také vždy, když gist neobsahuje všechno, co má zařízení místně (řeší souběžný zápis z obou telefonů).

---

## Google Kalendář (jen čtení)

Události se načítají na každém zařízení zvlášť tlačítkem v kalendáři a ukládají se pod osobu, které zařízení patří („Toto zařízení patří“ v nastavení). Události, které jsou v obou kalendářích, se zobrazí jako společné.

**Získání Client ID:**
1. Na [console.cloud.google.com](https://console.cloud.google.com) vytvoř projekt a zapni **Google Calendar API**.
2. Nastav obrazovku souhlasu: typ *Externí*, stav *Testování*, přidej oba e-maily jako testovací uživatele.
3. **Pověření → ID klienta OAuth → Webová aplikace**. Do *Autorizovaných zdrojů JavaScriptu* zadej adresu aplikace bez cesty (např. `https://marenaar.github.io`).
4. Client ID vlož do nastavení. Při prvním přihlášení se zobrazí varování o neověřené aplikaci: zvol *Rozšířené* a pokračuj.

Import čte události od minulého měsíce do čtyř měsíců dopředu (se stránkováním, tedy i víc než 250 událostí na kalendář). Vícedenní celodenní události se rozdělí po dnech (max. 31).

---

## Záloha

V **Nastavení → Záloha** lze stáhnout celý stav jako JSON (`domov-RRRR-MM-DD.json`) a později ho nahrát zpět. Obnova se nejdřív potvrdí a nahradí stav na všech propojených zařízeních: položky, které v záloze nejsou, se smažou i v gistu.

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
| `js/sync.js` | Synchronizace přes GitHub Gist (zámek proti souběhu, příznak `dirty`). |
| `js/google.js` | Import z Google Kalendáře. |
| `js/views/*.js` | Jednotlivé záložky: `home`, `shop`, `calendar`, `tasks`, `recipes`, `stores`, `settings`. |
| `tests/*.test.js` | Testy (`node --test`). `sw.test.js` hlídá, že service worker ukládá všechny soubory z `js/` a `css/`. |
| `manifest.json`, `sw.js`, `icon-*.png` | PWA: instalace na plochu a offline režim. |

Konvence:

- **Stav:** objekt `S` (`stores`, `items`, `events`, `tasks`, `recipes`, `names`, `del`, `g`, `updated`), konfigurace `CFG` (token, gist, Client ID, `me`). Ostatní moduly čtou `S` z `store.js`, celý ho nahrazuje jen `replaceState()`.
- **Změna dat:** upravit `S` a zavolat `save()`. To orazítkuje změněné záznamy, uloží je, překreslí a naplánuje synchronizaci.
- **Pohled:** soubor v `js/views/` s default exportem `{id, label, icon, view, tile?}`. `view()` vrací HTML (uživatelský text vždy přes `esc()`). Tlačítka mají `data-a="akce"` a `data-i="id"`, obsluha se registruje přes `on('akce', (tlačítko, id) => …)`, formuláře přes `onSubmit('idFormuláře', fn)`.
- **Nový soubor** je potřeba přidat do `SHELL` v `sw.js` (hlídá to test) a při změně souborů zvýšit `CACHE`.
- **Vzhled:** CSS proměnné v `:root`, automatický tmavý režim přes `prefers-color-scheme`.

---

## Bezpečnost

- GitHub token je v `localStorage` v čitelné podobě. Používej token **jen s oprávněním pro gisty** – ideálně fine-grained s datem vypršení.
- I takový token má přístup ke **všem** tvým gistům, nejen k `domov.json`. Pokud gisty používáš i na jiné věci, zvaž samostatný GitHub účet jen pro tuto aplikaci.
- Odkaz „pro druhého“ obsahuje token jen zakódovaný (base64), ne šifrovaný. Posílej ho pouze soukromě a po nastavení zařízení případně token obnov. Aplikace se před použitím odkazu zeptá na potvrzení, takže podvržený odkaz nepřesměruje data bez vědomí uživatele.
- Odkazy obchodů musí začínat `http://` nebo `https://` (jiné adresy, např. `javascript:`, se nepřijmou ani nevykreslí).
- Gist je soukromý, ale kdo má token, má k němu přístup.

---

## Možná vylepšení

- Historie cen a sledování změn
- Opakované události v kalendáři
- Šifrování tokenu a dat v gistu
- Kategorie nebo oddělené seznamy nákupů
- Úprava událostí v kalendáři (zatím jen přidat a smazat)
- Písmo uložené přímo v repozitáři (teď ho service worker ukládá z Google Fonts při první návštěvě)
