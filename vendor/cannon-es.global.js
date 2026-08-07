/* cannon-es global wrapper.
   cannon-es is ESM-only; a classic <script> cannot load it directly.
   This classic script dynamically imports the ESM bundle and exposes the
   module as window.CANNON, then fires a 'cannon-ready' event. */
(function () {
    'use strict';
    var ALREADY = '__cannonGlobalLoaded';

    function expose(mod) {
        window.CANNON = mod;
        window.dispatchEvent(new CustomEvent('cannon-ready', { detail: mod }));
    }

    function fail(err) {
        console.warn('[cannon-es] failed to load physics lib:', err);
        window.dispatchEvent(new CustomEvent('cannon-failed', { detail: err }));
    }

    if (window.CANNON) {
        expose(window.CANNON);
        return;
    }
    if (window[ALREADY]) {
        return;
    }
    window[ALREADY] = true;

    try {
        import('./cannon-es.min.js').then(expose, fail);
    } catch (err) {
        fail(err);
    }
})();
