/**
 * Main Application Controller for TryWord Web App.
 * Handles DOM rendering, UI events, modal interactions, and keyboard inputs.
 */
(function(window) {
    'use strict';

    // Wake Lock Controller matching Android's FLAG_KEEP_SCREEN_ON 5-minute timeout
    class WakeLockController {
        constructor() {
            this.wakeLock = null;
            this.timeoutId = null;
            this.isKeptOn = false;
        }

        async requestWakeLock() {
            if ('wakeLock' in navigator) {
                try {
                    this.wakeLock = await navigator.wakeLock.request('screen');
                    this.isKeptOn = true;
                    this.wakeLock.addEventListener('release', () => {
                        this.isKeptOn = false;
                        this.updateIndicator();
                    });
                    this.updateIndicator();
                } catch (e) {
                    // Wake lock could not be acquired or not allowed
                    this.isKeptOn = false;
                }
            }
        }

        releaseWakeLock() {
            if (this.wakeLock) {
                this.wakeLock.release().catch(() => {});
                this.wakeLock = null;
                this.isKeptOn = false;
                this.updateIndicator();
            }
        }

        resetTimer() {
            if (this.timeoutId) {
                clearTimeout(this.timeoutId);
            }
            if (!this.wakeLock) {
                this.requestWakeLock();
            }
            this.timeoutId = setTimeout(() => {
                this.releaseWakeLock();
            }, 5 * 60 * 1000); // 5 minutes inactivity
        }

        updateIndicator() {
            const el = document.getElementById('awakeStatus');
            if (el) {
                if (this.isKeptOn) {
                    el.classList.remove('dimmed');
                } else {
                    el.classList.add('dimmed');
                }
            }
        }
    }

    window.wakeLockController = new WakeLockController();

    // ── Inhibit pinch / double-tap / ctrl+wheel zoom ─────────────────────────
    // The viewport meta tag already requests no zoom, but some browsers ignore
    // it (iOS Safari, Chrome with "Force enable zoom"), so block the gestures.
    (function preventZoom() {
        const opts = { passive: false };
        // Two-finger pinch (Android Chrome, iOS)
        document.addEventListener('touchmove', e => {
            if (e.touches.length > 1 || (e.scale !== undefined && e.scale !== 1)) e.preventDefault();
        }, opts);
        document.addEventListener('touchstart', e => {
            if (e.touches.length > 1) e.preventDefault();
        }, opts);
        // iOS Safari gesture events
        ['gesturestart', 'gesturechange', 'gestureend'].forEach(t =>
            document.addEventListener(t, e => e.preventDefault(), opts));
        // Double-tap zoom (rapid taps on keys must not zoom)
        let lastTouchEnd = 0;
        document.addEventListener('touchend', e => {
            const now = Date.now();
            if (now - lastTouchEnd < 350) {
                e.preventDefault();
                // preventDefault cancels the synthetic click, so re-issue it
                const t = e.target.closest('button, .suggested-word-item');
                if (t && !t.disabled) t.click();
            }
            lastTouchEnd = now;
        }, opts);
        document.addEventListener('dblclick', e => e.preventDefault(), opts);
        // Desktop: Ctrl + mouse wheel / trackpad pinch
        window.addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, opts);
    })();

    document.addEventListener('DOMContentLoaded', () => {
        const game = new GameState();
        window.game = game;

        // Cache DOM elements
        const btnPossibilities = document.getElementById('btnPossibilities');
        const btnNewWord = document.getElementById('btnNewWord');
        const btnWords = document.getElementById('btnWords');
        const btnMeaning = document.getElementById('btnMeaning');

        const rangesCard = document.getElementById('rangesCard');
        const guessesBoard = document.getElementById('guessesBoard');
        const keyboard = document.getElementById('keyboard');

        // Modals
        const helpModal = document.getElementById('helpModal');
        const btnHelpExit = document.getElementById('btnHelpExit');

        const newGameModal = document.getElementById('newGameModal');
        const btnNewGameCancel = document.getElementById('btnNewGameCancel');
        const choiceButtons = document.querySelectorAll('.choice-btn');

        const suggestedWordsModal = document.getElementById('suggestedWordsModal');
        const btnSuggestedExit = document.getElementById('btnSuggestedExit');
        const suggestedWordsBody = document.getElementById('suggestedWordsBody');

        const gameOverModal = document.getElementById('gameOverModal');
        const gameOverTitle = document.getElementById('gameOverTitle');
        const gameOverDesc = document.getElementById('gameOverDesc');
        const btnGameOverOk = document.getElementById('btnGameOverOk');

        let lastLockedState = false;

        // Initialize Keyboard HTML
        const KEYBOARD_LAYOUT = [
            ['A', 'B', 'C', 'D', 'E'],
            ['F', 'G', 'H', 'I', 'J'],
            ['K', 'L', 'M', 'N', 'O'],
            ['P', 'Q', 'R', 'S', 'T'],
            ['U', 'V', 'W', 'X', 'Y'],
            ['Z', 'Help', 'Clr', 'Bsp', 'Go']
        ];

        function renderKeyboard() {
            keyboard.innerHTML = '';
            KEYBOARD_LAYOUT.forEach(rowKeys => {
                const rowEl = document.createElement('div');
                rowEl.className = 'keyboard-row';

                rowKeys.forEach(key => {
                    const keyBtn = document.createElement('button');
                    keyBtn.className = 'keyboard-key';
                    keyBtn.textContent = key;
                    keyBtn.dataset.key = key;

                    if (key === 'Go') keyBtn.classList.add('key-go');
                    else if (key === 'Clr') keyBtn.classList.add('key-clr');
                    else if (key === 'Help') keyBtn.classList.add('key-help');
                    else if (key === 'Bsp') keyBtn.classList.add('key-bsp');

                    keyBtn.addEventListener('click', () => handleKeyClick(key));
                    rowEl.appendChild(keyBtn);
                });

                keyboard.appendChild(rowEl);
            });
        }

        // Initialize Guesses Board HTML (6 rows x 5 cells)
        function renderGuessesBoardSkeleton() {
            guessesBoard.innerHTML = '';
            for (let r = 0; r < 6; r++) {
                const rowEl = document.createElement('div');
                rowEl.className = 'board-row';
                rowEl.dataset.row = r;

                for (let c = 0; c < 5; c++) {
                    const cellEl = document.createElement('div');
                    cellEl.className = 'board-cell';
                    cellEl.dataset.col = c;
                    rowEl.appendChild(cellEl);
                }
                guessesBoard.appendChild(rowEl);
            }
        }

        // Initialize Ranges Card Skeleton (5 range lines)
        function renderRangesSkeleton() {
            rangesCard.innerHTML = '';
            for (let i = 0; i < 5; i++) {
                const rangeEl = document.createElement('div');
                rangeEl.className = 'range-row';
                rangeEl.dataset.rangeIndex = i;
                rangesCard.appendChild(rangeEl);
            }
        }

        function updateUI(state) {
            // 1. Top Actions
            if (state.showCountToggled) {
                btnPossibilities.textContent = state.possibleWordsCount === 0 ? '...' : state.possibleWordsCount;
            } else {
                btnPossibilities.textContent = 'Possible';
            }

            btnMeaning.disabled = !state.lockGame;

            // 2. Ranges Card
            const rangeElements = rangesCard.querySelectorAll('.range-row');
            state.ranges.forEach((rangeStr, idx) => {
                const el = rangeElements[idx];
                if (el) {
                    el.textContent = rangeStr;
                    if (rangeStr.length === 1) {
                        el.classList.add('locked');
                    } else {
                        el.classList.remove('locked');
                    }
                }
            });

            // 3. Guesses Board
            const rows = guessesBoard.querySelectorAll('.board-row');
            const numCompleted = state.wordList.length;

            rows.forEach((rowEl, rIdx) => {
                const cells = rowEl.querySelectorAll('.board-cell');
                const isCompletedRow = rIdx < numCompleted;
                const isCurrentRow = rIdx === numCompleted && !state.lockGame;
                const isErrorRow = rIdx === numCompleted && !state.entryFlagNormal;

                if (isErrorRow) {
                    rowEl.classList.add('error-row');
                } else {
                    rowEl.classList.remove('error-row');
                }

                let rowWord = '';
                if (isCompletedRow) {
                    rowWord = state.wordList[rIdx];
                } else if (isCurrentRow) {
                    rowWord = state.entryWord;
                }

                cells.forEach((cellEl, cIdx) => {
                    const char = cIdx < rowWord.length ? rowWord[cIdx] : '';
                    cellEl.textContent = char;

                    // Clean classes
                    cellEl.classList.remove('correct', 'incorrect');

                    if (isCompletedRow && char) {
                        const targetChar = state.targetWord[cIdx];
                        if (char === targetChar) {
                            cellEl.classList.add('correct');
                        } else {
                            cellEl.classList.add('incorrect');
                        }
                    }
                });
            });

            // 4. Keyboard State
            const keyButtons = keyboard.querySelectorAll('.keyboard-key');
            keyButtons.forEach(btn => {
                const key = btn.dataset.key;
                if (state.lockGame) {
                    btn.disabled = key !== 'Help';
                } else {
                    btn.disabled = false;
                }
            });

            // 5. Game Over Dialog trigger
            if (state.lockGame && !lastLockedState) {
                showGameOverDialog(state);
            }
            lastLockedState = state.lockGame;
        }

        function handleKeyClick(key) {
            game.resetWakeLockTimer();
            if (!game.lockGame) {
                switch (key) {
                    case 'Help':
                        openHelpModal();
                        break;
                    case 'Clr':
                        game.clear();
                        break;
                    case 'Bsp':
                        game.backspace();
                        break;
                    case 'Go':
                        game.submit();
                        break;
                    default:
                        if (key.length === 1 && key >= 'A' && key <= 'Z') {
                            game.inputLetter(key);
                        }
                        break;
                }
            } else {
                if (key === 'Help') {
                    openHelpModal();
                }
            }
        }

        // Top Action Listeners
        btnPossibilities.addEventListener('click', () => {
            game.showCountToggled = !game.showCountToggled;
            game.resetWakeLockTimer();
            updateUI(game);
        });

        btnNewWord.addEventListener('click', () => {
            game.resetWakeLockTimer();
            openNewGameModal();
        });

        btnWords.addEventListener('click', () => {
            game.generateSuggestedWords();
            openSuggestedWordsModal();
        });

        btnMeaning.addEventListener('click', () => {
            game.openMeaningInBrowser();
            game.resetWakeLockTimer();
        });

        // Modals Logic
        function openHelpModal() {
            helpModal.classList.add('active');
        }

        function closeHelpModal() {
            helpModal.classList.remove('active');
            game.resetWakeLockTimer();
        }

        btnHelpExit.addEventListener('click', closeHelpModal);

        function openNewGameModal() {
            newGameModal.classList.add('active');
        }

        function closeNewGameModal() {
            newGameModal.classList.remove('active');
            game.resetWakeLockTimer();
        }

        btnNewGameCancel.addEventListener('click', closeNewGameModal);

        choiceButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const choice = parseInt(btn.dataset.choice, 10);
                game.startNewGame(choice);
                closeGameOverModal();
                closeNewGameModal();
            });
        });

        function openSuggestedWordsModal() {
            suggestedWordsBody.innerHTML = '';

            if (game.lockGame) {
                suggestedWordsBody.innerHTML = `
                    <div class="single-word-container">
                        <div class="dialog-message">The Target Word was ${game.targetWord}</div>
                    </div>
                `;
            } else if (game.singleSuggestedWordMsg) {
                const word = game.singleSuggestedWordMsg;
                suggestedWordsBody.innerHTML = `
                    <div class="single-word-container">
                        <div class="dialog-message">Only one word left</div>
                        <button class="fill-guess-btn" id="btnFillGuess">Fill in Guess</button>
                    </div>
                `;
                document.getElementById('btnFillGuess').addEventListener('click', () => {
                    game.useSuggestedWord(word);
                    closeSuggestedWordsModal();
                });
            } else if (game.suggestedWordsList.length === 0) {
                suggestedWordsBody.innerHTML = `
                    <div class="dialog-hint">
                        Make at least one guess to show possibilities.
                    </div>
                `;
            } else {
                const intro = document.createElement('div');
                intro.className = 'suggested-intro';
                intro.textContent = 'Showing up to 21 possibilities:';
                suggestedWordsBody.appendChild(intro);

                const grid = document.createElement('div');
                grid.className = 'suggested-words-grid';

                game.suggestedWordsList.forEach(word => {
                    const item = document.createElement('div');
                    item.className = 'suggested-word-item';
                    item.textContent = word;
                    item.addEventListener('click', () => {
                        game.useSuggestedWord(word);
                        closeSuggestedWordsModal();
                    });
                    grid.appendChild(item);
                });

                suggestedWordsBody.appendChild(grid);
            }

            suggestedWordsModal.classList.add('active');
        }

        function closeSuggestedWordsModal() {
            suggestedWordsModal.classList.remove('active');
            game.resetWakeLockTimer();
        }

        btnSuggestedExit.addEventListener('click', closeSuggestedWordsModal);

        function showGameOverDialog(state) {
            const lastGuess = state.wordList[state.wordList.length - 1];
            const gameWon = lastGuess === state.targetWord;

            if (gameWon) {
                gameOverTitle.textContent = 'Game Won!';
                gameOverDesc.textContent = `Congratulations! You guessed the target word: ${state.targetWord}`;
            } else {
                gameOverTitle.textContent = 'Game Over';
                gameOverDesc.textContent = `You ran out of tries! The target word was: ${state.targetWord}`;
            }

            gameOverModal.classList.add('active');
        }

        function closeGameOverModal() {
            gameOverModal.classList.remove('active');
            game.resetWakeLockTimer();
        }

        btnGameOverOk.addEventListener('click', closeGameOverModal);

        // Close modals on clicking overlay backdrop
        [helpModal, newGameModal, suggestedWordsModal, gameOverModal].forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    modal.classList.remove('active');
                    game.resetWakeLockTimer();
                }
            });
        });

        // Physical Keyboard Support
        window.addEventListener('keydown', (e) => {
            if (e.repeat) return;

            // If any modal is active, Escape key closes it
            const activeModal = document.querySelector('.modal-overlay.active');
            if (activeModal) {
                if (e.key === 'Escape') {
                    activeModal.classList.remove('active');
                    game.resetWakeLockTimer();
                }
                return;
            }

            const key = e.key;

            if (/^[a-zA-Z]$/.test(key)) {
                handleKeyClick(key.toUpperCase());
            } else if (key === 'Backspace') {
                handleKeyClick('Bsp');
            } else if (key === 'Enter') {
                handleKeyClick('Go');
            } else if (key === 'Escape' || key === 'Delete') {
                handleKeyClick('Clr');
            } else if (key === '?' || key === 'F1') {
                handleKeyClick('Help');
            }
        });

        // Initialization
        renderKeyboard();
        renderGuessesBoardSkeleton();
        renderRangesSkeleton();

        game.subscribe(updateUI);
        game.init();

        // Start wake lock tracking
        window.wakeLockController.resetTimer();
    });
})(window);
