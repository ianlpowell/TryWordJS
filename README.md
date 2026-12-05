# TryWord (JavaScript Web Version)

A standalone JavaScript web application that replicates the **TryWord** Android game.

## Overview & Architecture

This application faithfully replicates every component, calculation, sound effect, and UI screen of the original Jetpack Compose Android app:

1. **Dictionary & Encoding Engine (`js/dictionary.js`, `js/words-data.js`)**:
   - Encodes 5-letter English words in base-26 integers: `result = result * 26 + (char - 'A')`.
   - Reverses encoding with `decode(code)` back to 5-letter uppercase strings.
   - Exact replication of binary search lookup against the 3,107 dictionary words.
   - Calculates the target daily word based on epoch day (`Math.floor(Date.now() / 86400000)`), dictionary length, and daylist mappings (Word 1, Word 2, Word 3).

2. **Game State Management (`js/game.js`)**:
   - Range pruning: Prunes remaining letter possibilities position-by-position based on alphabetical comparison to the target word.
   - Calculates exact count of remaining possible words.
   - Generates up to 20 random suggested words fitting the current range constraints.
   - Automatically saves and restores game state in `localStorage` under `tryword_prefs` (using the same serial key `1.4` and data keys as the Android SharedPreferences).

3. **UI & Screen Proportions (`css/styles.css`, `index.html`)**:
   - Custom Material 3 Dark Slate theme (`#0F172A`, `#1E293B`, `#334155`).
   - Exact proportional layout:
     - **Top Actions** (8% height): `Possibilities`, `New Word`, `Words`, `Meaning` (opens Google definition when game ends).
     - **Ranges Panel** (20% height): 5 range lines; isolated letters highlight in Neon Green (`#22C55E`).
     - **Guesses Board** (24% height): 6 rows × 5 columns; correct letters in Neon Green, incorrect letters in Accent Red (`#EF4444`), invalid submission highlights row in red.
     - **Virtual Keyboard** (48% height): 6 rows × 5 keys (`A-E`, `F-J`, `K-O`, `P-T`, `U-Y`, `Z/Help/Clr/Bsp/Go`).
   - Physical keyboard input support (`A-Z`, `Enter` = Go, `Backspace` = Bsp, `Escape`/`Delete` = Clr, `?`/`F1` = Help).
   - Screen wake lock with 5-minute inactivity timeout matching the Android Activity window behavior.

4. **Dialogs & Modals**:
   - **Help Dialog**: Detailed rules, strategy, color descriptions, and button behaviors.
   - **New Game Dialog**: Choose between a Random word, 1st word of the day, 2nd word of the day, or 3rd word of the day.
   - **Possible Words Dialog**: Interactive list of words or single-word fill shortcut.
   - **Game Won / Game Over Dialog**: Triggered upon completion with victory or defeat messages.

5. **Audio Effects (`js/audio.js`)**:
   - Victory fanfare (`audio/fanfair.mp3`)
   - Game over downfare (`audio/downfair.mp3`)
   - Built-in Web Audio API synthesizer fallback.

6. **Offline & PWA Support**:
   - Standalone manifest (`manifest.json`) and service worker (`sw.js`).
   - Works fully offline and can be opened directly via `file:///` or served via any static web server.

## How to Run

### Option 1: Direct File Opening
Double-click [index.html](file:///g:/My%20Drive/SoftwareDevelopment/Antigravity/TryWordJS/index.html) in any modern browser.

### Option 2: Local HTTP Server (Python)
Run the following in PowerShell / Command Prompt:
```powershell
python -m http.server 8000
```
Then visit `http://localhost:8000` in your web browser.

### Option 3: Unit Tests
Open [test.html](file:///g:/My%20Drive/SoftwareDevelopment/Antigravity/TryWordJS/test.html) in your browser to verify all unit tests and algorithms.
