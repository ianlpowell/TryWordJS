/**
 * TextFitter: sizes fonts from the real measured width AND height of the
 * element they sit in, so text always fills its box proportionally on any
 * device (phone, tablet, PC), regardless of viewport/DPR quirks.
 *
 * Results are written to CSS custom properties on .app-container:
 *   --top-fs, --range-fs, --cell-fs, --key-fs, --fn-key-fs
 */
(function (window) {
    'use strict';

    const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const TOP_LABELS = ['Possible', 'New Word', 'Words', 'Meaning'];
    const FN_KEYS = ['Help', 'Clr', 'Bsp', 'Go'];
    const RANGE_LETTER_SPACING_EM = 0.02; // must match CSS letter-spacing

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    // Width of `text` rendered at a font-size of 1px
    function unitWidth(text, weight, family) {
        ctx.font = `${weight} 100px ${family}`;
        return ctx.measureText(text).width / 100;
    }

    function innerSize(el) {
        const cs = getComputedStyle(el);
        return {
            w: el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
            h: el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
        };
    }

    function fitAll() {
        const container = document.querySelector('.app-container');
        if (!container) return;
        const family = getComputedStyle(document.body).fontFamily;
        const set = (name, px) => container.style.setProperty(name, Math.max(8, px).toFixed(1) + 'px');

        // 0. Dialog base size: scales with the whole app's width and height
        //    (393x680 phone -> ~15.5px; scales up on wider/taller layouts)
        set('--ui-fs', Math.min(container.clientWidth / 24, container.clientHeight / 44));

        // 1. Top bar: widest label must fit the button width; also bounded by height
        const btn = container.querySelector('.top-action-btn');
        if (btn) {
            const { w, h } = innerSize(btn);
            const widest = Math.max(...TOP_LABELS.map(t => unitWidth(t, 700, family)));
            set('--top-fs', Math.min((w * 0.92) / widest, h * 0.42));
        }

        // 2. Ranges: full alphabet must fit the width; 5 rows share the height
        const card = container.querySelector('.ranges-card');
        if (card) {
            const { w, h } = innerSize(card);
            const perPx = unitWidth(ALPHABET, 800, family) + ALPHABET.length * RANGE_LETTER_SPACING_EM;
            set('--range-fs', Math.min((w * 0.96) / perPx, (h / 5) * 0.78));
        }

        // 3. Guess board cells
        const cell = container.querySelector('.board-cell');
        if (cell) {
            set('--cell-fs', Math.min(cell.clientHeight * 0.68, cell.clientWidth * 0.6));
        }

        // 4. Keyboard letters and function keys
        const key = container.querySelector('.keyboard-key');
        if (key) {
            const kw = key.clientWidth, kh = key.clientHeight;
            set('--key-fs', Math.min(kh * 0.5, kw * 0.55));
            const widestFn = Math.max(...FN_KEYS.map(t => unitWidth(t, 700, family)));
            set('--fn-key-fs', Math.min((kw * 0.8) / widestFn, kh * 0.4));
        }
    }

    let pending = false;
    function scheduleFit() {
        if (pending) return;
        pending = true;
        requestAnimationFrame(() => { pending = false; fitAll(); });
    }

    function start() {
        const container = document.querySelector('.app-container');
        if (!container) return;
        if ('ResizeObserver' in window) {
            new ResizeObserver(scheduleFit).observe(container);
        }
        window.addEventListener('resize', scheduleFit);
        window.addEventListener('orientationchange', scheduleFit);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleFit);
        fitAll();
    }

    window.TextFitter = { fitAll, scheduleFit };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start);
    } else {
        start();
    }
})(window);
