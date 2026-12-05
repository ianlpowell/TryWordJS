/**
 * GameState: Core game model and rules replicating Android's GameViewModel.kt.
 */
(function(window) {
    'use strict';

    const PREFS_NAME = 'tryword_prefs';
    const KEY_SERIAL = 'serial_number';
    const KEY_TARGET = 'target';
    const KEY_WORD_LIST = 'word_list_row';
    const KEY_ENTRY = 'entry';
    const KEY_ENTRY_FLAG_NORMAL = 'entry_flag_normal';
    const KEY_LOCK_GAME = 'lock_game';

    const CURRENT_SERIAL = '1.4';
    const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

    class GameState {
        constructor() {
            this.wordList = [];
            this.targetWord = 'STORM';
            this.entryWord = '';
            this.entryFlagNormal = true;
            this.lockGame = false;
            this.ranges = [ALPHABET, ALPHABET, ALPHABET, ALPHABET, ALPHABET];

            this.possibleWordsCount = 0;
            this.showCountToggled = false;
            this.suggestedWordsList = [];
            this.singleSuggestedWordMsg = null;

            this.lastInteractionTime = Date.now();
            this.listeners = new Set();
        }

        subscribe(listener) {
            this.listeners.add(listener);
            return () => this.listeners.delete(listener);
        }

        notify() {
            this.listeners.forEach(fn => fn(this));
        }

        resetWakeLockTimer() {
            this.lastInteractionTime = Date.now();
            if (window.wakeLockController) {
                window.wakeLockController.resetTimer();
            }
        }

        init() {
            DictionaryData.initialize();
            this.loadState();
        }

        saveState() {
            try {
                const prefs = {
                    [KEY_SERIAL]: CURRENT_SERIAL,
                    [KEY_TARGET]: this.targetWord,
                    [KEY_WORD_LIST]: this.wordList.join(','),
                    [KEY_ENTRY]: this.entryWord,
                    [KEY_ENTRY_FLAG_NORMAL]: this.entryFlagNormal,
                    [KEY_LOCK_GAME]: this.lockGame
                };
                localStorage.setItem(PREFS_NAME, JSON.stringify(prefs));
            } catch (e) {
                console.error('Failed to save state:', e);
            }
        }

        loadState() {
            try {
                const raw = localStorage.getItem(PREFS_NAME);
                if (raw) {
                    const prefs = JSON.parse(raw);
                    if (prefs[KEY_SERIAL] === CURRENT_SERIAL) {
                        this.targetWord = prefs[KEY_TARGET] || 'STORM';
                        const savedListStr = prefs[KEY_WORD_LIST] || '';
                        this.wordList = savedListStr.length > 0 ? savedListStr.split(',') : [];
                        this.entryWord = prefs[KEY_ENTRY] || '';
                        this.entryFlagNormal = prefs[KEY_ENTRY_FLAG_NORMAL] !== undefined ? prefs[KEY_ENTRY_FLAG_NORMAL] : true;
                        this.lockGame = !!prefs[KEY_LOCK_GAME];
                        this.updateRanges();
                        this.notify();
                        return;
                    }
                }
            } catch (e) {
                console.error('Failed to load state:', e);
            }

            // No valid save game, initialize with daily word silently
            this.initTodaysWord();
        }

        updateRanges() {
            for (let i = 0; i < 5; i++) {
                this.ranges[i] = ALPHABET;
            }
            for (let k = 0; k < this.wordList.length; k++) {
                this.updateRangeStrings(this.wordList[k]);
            }
            this.possibleWordsCount = this.calculatePossibleWordsCount();
        }

        updateRangeStrings(word) {
            const w = (word || '').toUpperCase();
            const t = (this.targetWord || '').toUpperCase();

            for (let i = 0; i < 5; i++) {
                const targetLetter = t[i];
                const wordLetter = w[i];

                if (wordLetter === targetLetter) {
                    this.ranges[i] = targetLetter;
                } else {
                    const currentRange = this.ranges[i];
                    if (wordLetter < targetLetter) {
                        const idx = currentRange.indexOf(wordLetter);
                        if (idx >= 0) {
                            this.ranges[i] = currentRange.substring(idx + 1);
                        }
                    }
                    if (wordLetter > targetLetter) {
                        const idx = currentRange.indexOf(wordLetter);
                        if (idx >= 0) {
                            this.ranges[i] = currentRange.substring(0, idx);
                        }
                    }
                }
            }
        }

        inputLetter(char) {
            this.resetWakeLockTimer();
            const letter = (char || '').toUpperCase();
            if (this.entryWord.length < 5 && !this.lockGame) {
                this.entryWord += letter;
                this.entryFlagNormal = true;
                this.saveState();
                this.notify();
            }
        }

        backspace() {
            this.resetWakeLockTimer();
            if (this.entryWord.length > 0 && !this.lockGame) {
                this.entryWord = this.entryWord.slice(0, -1);
                this.entryFlagNormal = true;
                this.saveState();
                this.notify();
            }
        }

        clear() {
            this.resetWakeLockTimer();
            if (!this.lockGame) {
                this.entryWord = '';
                this.entryFlagNormal = true;
                this.saveState();
                this.notify();
            }
        }

        submit() {
            this.resetWakeLockTimer();
            if (this.entryWord.length === 5 && !this.lockGame) {
                if (this.wordList.length < 6 && DictionaryData.checkWord(this.entryWord)) {
                    this.wordList.push(this.entryWord);
                    if (this.entryWord.toUpperCase() === this.targetWord.toUpperCase()) {
                        this.lockGame = true;
                        this.playSuccessSound();
                    } else if (this.wordList.length >= 6) {
                        this.lockGame = true;
                        this.playFailureSound();
                    }
                    this.updateRanges();
                    this.entryWord = '';
                    this.entryFlagNormal = true;
                } else {
                    this.entryFlagNormal = false;
                }
                this.saveState();
                this.notify();
            }
        }

        startNewGame(choice) {
            this.resetWakeLockTimer();
            const day = Math.floor(Date.now() / 86400000);
            const size = DictionaryData.Dictionary.length;
            if (size === 0) return;

            let targetCode = 0;
            switch (choice) {
                case 1: { // 1st Word of the Day
                    const index = day % size;
                    targetCode = DictionaryData.Dictionary[DictionaryData.DayList[index]];
                    break;
                }
                case 2: { // 2nd Word of the Day
                    const index = Math.floor((day + size / 3) % size);
                    targetCode = DictionaryData.Dictionary[DictionaryData.DayList[index]];
                    break;
                }
                case 3: { // 3rd Word of the Day
                    const index = Math.floor((day + (2 * size) / 3) % size);
                    targetCode = DictionaryData.Dictionary[DictionaryData.DayList[index]];
                    break;
                }
                default: { // Random Word (choice 0)
                    const randomIdx = Math.floor(Math.random() * size);
                    targetCode = DictionaryData.Dictionary[randomIdx];
                    break;
                }
            }

            this.targetWord = DictionaryData.decode(targetCode);
            this.wordList = [];
            this.updateRanges();
            this.lockGame = false;
            this.entryWord = '';
            this.entryFlagNormal = true;

            this.saveState();
            this.notify();
        }

        initTodaysWord() {
            this.startNewGame(1);
        }

        generateSuggestedWords() {
            this.resetWakeLockTimer();
            this.suggestedWordsList = [];
            this.singleSuggestedWordMsg = null;

            if (this.wordList.length === 0) {
                return;
            }

            const firstRange = this.ranges[0];
            if (!firstRange || firstRange.length === 0) return;

            const firstRangeFirstLetter = firstRange[0];
            const firstRangeLastLetter = firstRange[firstRange.length - 1];
            const startIndex = DictionaryData.getLetterIndex(firstRangeFirstLetter);

            const matchingWords = [];
            const dictSize = DictionaryData.Dictionary.length;

            for (let i = startIndex; i < dictSize; i++) {
                const word = DictionaryData.decode(DictionaryData.Dictionary[i]);
                if (word[0] > firstRangeLastLetter) {
                    break;
                }
                if (firstRange.includes(word[0]) && this.wordWithinRanges(word)) {
                    matchingWords.push(word);
                }
            }

            if (matchingWords.length > 21) {
                // Shuffle, pick 21, and sort alphabetically
                const shuffled = matchingWords.slice();
                for (let i = shuffled.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
                }
                this.suggestedWordsList = shuffled.slice(0, 21).sort();
            } else if (matchingWords.length === 1) {
                this.suggestedWordsList = matchingWords.slice();
                this.singleSuggestedWordMsg = matchingWords[0];
            } else {
                this.suggestedWordsList = matchingWords.slice();
            }
        }

        wordWithinRanges(word) {
            for (let j = 1; j < 5; j++) {
                const char = word[j];
                if (!this.ranges[j].includes(char)) {
                    return false;
                }
            }
            return true;
        }

        calculatePossibleWordsCount() {
            if (this.wordList.length === 0) return 0;

            const firstRange = this.ranges[0];
            if (!firstRange || firstRange.length === 0) return 0;

            const firstRangeFirstLetter = firstRange[0];
            const firstRangeLastLetter = firstRange[firstRange.length - 1];
            const startIndex = DictionaryData.getLetterIndex(firstRangeFirstLetter);

            let count = 0;
            const dictSize = DictionaryData.Dictionary.length;

            for (let i = startIndex; i < dictSize; i++) {
                const word = DictionaryData.decode(DictionaryData.Dictionary[i]);
                if (word[0] > firstRangeLastLetter) {
                    break;
                }
                if (firstRange.includes(word[0]) && this.wordWithinRanges(word)) {
                    count++;
                }
            }
            return count;
        }

        useSuggestedWord(word) {
            this.resetWakeLockTimer();
            if (!this.lockGame) {
                this.entryWord = (word || '').toUpperCase();
                this.entryFlagNormal = true;
                this.saveState();
                this.notify();
            }
        }

        openMeaningInBrowser() {
            if (this.lockGame) {
                const url = 'https://www.google.com/search?q=meaning+' + this.targetWord.toLowerCase();
                window.open(url, '_blank');
            }
        }

        playSuccessSound() {
            if (window.soundManager) {
                window.soundManager.playSuccess();
            }
        }

        playFailureSound() {
            if (window.soundManager) {
                window.soundManager.playFailure();
            }
        }
    }

    window.GameState = GameState;
})(window);
