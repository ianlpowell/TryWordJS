/**
 * DictionaryData: Manages dictionary and daily word lists with base-26 encoding.
 * Exact replication of Android app's Dictionary.kt.
 */
(function(window) {
    'use strict';

    function binarySearch(arr, target) {
        let low = 0;
        let high = arr.length - 1;

        while (low <= high) {
            const mid = (low + high) >>> 1;
            const midVal = arr[mid];

            if (midVal < target) {
                low = mid + 1;
            } else if (midVal > target) {
                high = mid - 1;
            } else {
                return mid; // key found
            }
        }
        return -(low + 1); // key not found, return -(insertionPoint + 1)
    }

    const DictionaryData = {
        Dictionary: [],
        DayList: [],
        isInitialized: false,

        initialize() {
            if (this.isInitialized && this.Dictionary.length > 0) return;
            if (window.TRYWORD_DICTIONARY && window.TRYWORD_DAY_LIST) {
                this.Dictionary = window.TRYWORD_DICTIONARY;
                this.DayList = window.TRYWORD_DAY_LIST;
                this.isInitialized = true;
            }
        },

        decode(code) {
            let tempCode = code;
            let result = '';
            const A = 'A'.charCodeAt(0);
            for (let i = 0; i < 5; i++) {
                const letter = String.fromCharCode((tempCode % 26) + A);
                result = letter + result;
                tempCode = Math.floor(tempCode / 26);
            }
            return result;
        },

        encode(word) {
            let result = 0;
            const upper = (word || '').toUpperCase();
            const A = 'A'.charCodeAt(0);
            if (upper.length === 5) {
                for (let i = 0; i < 5; i++) {
                    result = result * 26 + (upper.charCodeAt(i) - A);
                }
            }
            return result;
        },

        checkWord(word) {
            if (!word || word.length !== 5) return false;
            const wordCode = this.encode(word);
            return binarySearch(this.Dictionary, wordCode) >= 0;
        },

        getLetterIndex(letter) {
            const wordCode = this.encode(letter.toUpperCase() + 'AAAA');
            const index = binarySearch(this.Dictionary, wordCode);
            const insertionPoint = index >= 0 ? index : -index - 1;
            return insertionPoint;
        }
    };

    window.DictionaryData = DictionaryData;
})(window);
