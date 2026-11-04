# Domov 🏡

Domácí webová aplikace pro dva lidi (já + manželka): sdílený nákupní seznam řazený podle nejlevnějšího obchodu, společný kalendář, úkoly a rychlé odkazy do obchodů.

Celá aplikace je jediný soubor `index.html` (HTML + CSS + JavaScript). Nemá build krok ani závislosti, hostuje se zdarma na GitHub Pages.

**Repozitář:** https://github.com/Marenaar/domov

---

## Funkce

| Sekce | Co dělá |
|---|---|
| **Domů** | Dlaždicová úvodní stránka: dnešní datum a události, počet věcí k nakoupení, otevřené úkoly, další událost, rychlé odkazy do obchodů. |
| **Nákup** | Seznam položek s počtem kusů. U každé položky se vyplní ceny v jednotlivých obchodech (tlačítko „Ceny“) a aplikace ji zařadí do karty obchodu, kde je nejlevnější. Počítá součet za obchod a úsporu oproti nejdražšímu obchodu. Položky bez ceny jsou v kartě „Bez ceny“. |
| **Kalendář** | Měsíční mřížka. Události mají čas a přiřazenou osobu (já / manželka / oba), barevně odlišenou. Umí import z Google Kalendáře (jen čtení). |
| **Úkoly** | Jednoduchý seznam s přiřazením osoby a odškrtáváním. |
| **Obchody** | Odkazy na Albert, Lidl, Kaufland, Billa, Penny, Tesco, Rohlík.cz a Globus, plus Kupi.cz s akčními letáky. Obchody lze přidávat a mazat. |
| **Nastavení** | Jména osob, sdílení mezi zařízeními, Google Client ID, záloha a obnova dat. |

---

## Jak aplikaci spustit

1. V repozitáři zapni **Settings → Pages → Deploy from a branch → `main` / root**.
2. Aplikace pak poběží na `https://marenaar.github.io/domov/`.
3. Otevři ji na telefonu a přidej na plochu (Přidat na plochu / Instalovat).

Lokálně stačí otevřít `index.html` v prohlížeči.

---

## Ukládání dat a synchronizace

- **Lokálně:** data jsou v `localStorage` prohlížeče (klíč `domov`), nastavení v klíči `domov-cfg`.
- **Sdílení mezi zařízeními:** přes soukromý **GitHub Gist** (soubor `domov.json`).
  1. Na GitHubu vytvoř token s oprávněním pouze `gist`.
  2. Vlož ho v **Nastavení → Sdílení mezi zařízeními** a klikni na „Uložit a synchronizovat“. ID gistu se vyplní samo.
  3. Na druhém zařízení použij „Zkopírovat odkaz pro druhého“. Odkaz nastaví token, gist i Client ID automaticky.
- **Slučování změn:** každý záznam má časové razítko poslední úpravy, vyhrává novější. Smazané položky se evidují jako „náhrobky“, aby se po synchronizaci nevrátily.
- **Kdy se synchronizuje:** po každé změně (se zpožděním 1,5 s), při návratu na záložku a každých 60 s.

---

## Google Kalendář (jen čtení)

Události se načítají na každém zařízení zvlášť tlačítkem v kalendáři a ukládají se pod osobu, které zařízení patří („Toto zařízení patří“ v nastavení). Události, které jsou v obou kalendářích, se zobrazí jako společné.

**Získání Client ID:**
1. Na [console.cloud.google.com](https://console.cloud.google.com) vytvoř projekt a zapni **Google Calendar API**.
2. Nastav obrazovku souhlasu: typ *Externí*, stav *Testování*, přidej oba e-maily jako testovací uživatele.
3. **Pověření → ID klienta OAuth → Webová aplikace**. Do *Autorizovaných zdrojů JavaScriptu* zadej adresu aplikace bez cesty (např. `https://marenaar.github.io`).
4. Client ID vlož do nastavení. Při prvním přihlášení se zobrazí varování o neověřené aplikaci: zvol *Rozšířené* a pokračuj.

Import čte události od minulého měsíce do čtyř měsíců dopředu (max. 250 událostí na kalendář). Vícedenní celodenní události se rozdělí po dnech (max. 31).

---

## Záloha

V **Nastavení → Záloha** lze stáhnout celý stav jako JSON (`domov-RRRR-MM-DD.json`) a později ho nahrát zpět.

---

## Struktura kódu

Vše je v `index.html`:

- **Stav:** objekt `S` (`stores`, `items`, `events`, `tasks`, `names`, `del`, `g`, `updated`), konfigurace `CFG` (token, gist, Client ID, `me`).
- **Synchronizace:** `stamp()` a `merge()` (slučování), `pull()` / `push()` / `sync()` (komunikace s Gist API).
- **Google:** `gAuth()` a `gImport()` (OAuth přes Google Identity Services).
- **Pohledy:** funkce `home()`, `shop()`, `cal()`, `tasks()`, `stores()`, `settings()` vracejí HTML, `render()` je vykreslí.
- **Události:** jeden globální `click` listener s atributy `data-a` a `data-i`, plus `submit` a `change` listenery.
- **Vzhled:** CSS proměnné v `:root`, automatický tmavý režim přes `prefers-color-scheme`.

---

## Bezpečnost

- GitHub token je v `localStorage` v čitelné podobě. Používej token **jen s oprávněním `gist`**.
- Odkaz „pro druhého“ obsahuje token jen zakódovaný (base64), ne šifrovaný. Posílej ho pouze soukromě a po nastavení zařízení případně token obnov.
- Gist je soukromý, ale kdo má token, má k němu přístup.

---

## Možná vylepšení

- Historie cen a sledování změn
- Opakované události v kalendáři
- Šifrování tokenu a dat v gistu
- PWA (offline režim, instalace s ikonou)
- Kategorie nebo oddělené seznamy nákupů
