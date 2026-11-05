// Game State
var gameState = {
    balance: parseInt(localStorage.getItem('jhandiBurjaBalance')) || 1000,
    currentBet: 10,
    minBet: 10,
    maxBet: 1000,
    bets: {},
    isRolling: false,
    soundEnabled: true,
    vibrationEnabled: true,
    symbols: [
        { id: 1, name: 'Jhandi',  image: 'jhandi1.jpg', color: '#D32F2F' },
        { id: 2, name: 'Burja',   image: 'jhandi2.jpg', color: '#FF8F00' },
        { id: 3, name: 'Itta',    image: 'jhandi3.jpg', color: '#1565C0' },
        { id: 4, name: 'Paan',    image: 'jhandi4.jpg', color: '#C62828' },
        { id: 5, name: 'Chidi',   image: 'jhandi5.jpg', color: '#6A1B9A' },
        { id: 6, name: 'Hukum',   image: 'jhandi6.jpg', color: '#2E7D32' }
    ],
    diceResults: [],
    lastWin: 0,
    lastBets: {},
    rounds: loadRounds(),
    finishRollCalled: false,
    language: localStorage.getItem('jhandiBurjaLang') || 'en',
    shakeUsed: false
};

// 3D Engine References
var sceneManager = null;
var diceFactory = null;
var diceAnimation = null;
var diceCup = null;
var shakeController = null;
var is3DReady = false;
var readyTimer = null;

// DOM Elements
var elements = {
    balance: document.getElementById('balance'),
    currentBet: document.getElementById('current-bet'),
    rollBtn: document.getElementById('roll-btn'),
    rebetBtn: document.getElementById('rebet-btn'),
    clearBtn: document.getElementById('clear-btn'),
    decreaseBet: document.getElementById('decrease-bet'),
    increaseBet: document.getElementById('increase-bet'),
    winningsList: document.getElementById('winnings-list'),
    logEntries: document.getElementById('log-entries'),
    menuBtn: document.getElementById('menu-btn'),
    menuOverlay: document.getElementById('menu-overlay'),
    closeMenu: document.getElementById('close-menu'),
    soundToggle: document.getElementById('sound-toggle'),
    vibrationToggle: document.getElementById('vibration-toggle'),
    resetGame: document.getElementById('reset-game'),
    howToPlay: document.getElementById('how-to-play'),
    diceLoading: document.getElementById('dice-loading'),
    resultBanner: document.getElementById('result-banner'),
    resultText: document.getElementById('result-text'),
    resultAmount: document.getElementById('result-amount'),
    diceSection: document.querySelector('.dice-section'),
    betTotal: document.getElementById('bet-total'),
    shakeBtn: document.getElementById('shake-btn'),
    shakeHint: document.getElementById('shake-hint'),
    langBtn: document.getElementById('lang-btn'),
    langLabel: document.getElementById('lang-label'),
    menuLanguage: document.getElementById('menu-language'),
    menuLangLabel: document.getElementById('menu-lang-label'),
    menuHistory: document.getElementById('menu-history'),
    rulesModal: document.getElementById('rules-modal'),
    historyModal: document.getElementById('history-modal'),
    closeRules: document.getElementById('close-rules'),
    closeHistory: document.getElementById('close-history'),
    rulesBodyEn: document.getElementById('rules-body-en'),
    rulesBodyNe: document.getElementById('rules-body-ne'),
    historyList: document.getElementById('history-list'),
    historyEmpty: document.getElementById('history-empty')
};

// Audio Elements
var audio = {
    diceRoll: document.getElementById('diceSound')
};

// Translations (English / Nepali)
var translations = {
    en: {
        langBtn: 'EN',
        langMenu: 'English',
        shake: 'SHAKE',
        shakeHint: 'Hold & drag the table to shake',
        rolling: 'ROLLING...',
        roll: 'ROLL DICE',
        placeBet: 'PLACE BET',
        rebet: 'REBET',
        clear: 'CLEAR',
        rebetDone: 'Previous bets reapplied.',
        clearDone: 'All bets cleared.',
        noBetToShake: 'Place a bet first, then shake!',
        readyNext: 'Ready for the next round. Place your bets!',
        soundOn: 'Sound: On',
        soundOff: 'Sound: Off',
        vibrationOn: 'Vibration: On',
        vibrationOff: 'Vibration: Off',
        vibrationNA: 'Vibration: N/A',
        howTo: 'HOW TO PLAY JHANDI BURJA',
        howToLines: [
            '1. Tap a symbol to place your bet on it',
            '2. You can bet on multiple symbols',
            '3. Press ROLL to shake the cup and reveal the dice',
            '4. 2+ matching symbols = WIN! (Bet x Count)',
            '5. JACKPOT: All 6 dice match = Bet x 10!',
            '',
            '6 dice, 6 symbols, endless excitement!'
        ]
    },
    ne: {
        langBtn: 'ने',
        langMenu: 'नेपाली',
        shake: 'हल्लाउनुहोस्',
        shakeHint: 'टेबल थिचेर तान्नुहोस्',
        rolling: 'फाल्दै...',
        roll: 'डाइस फाल्नुहोस्',
        placeBet: 'दाउ लगाउनुहोस्',
        rebet: 'पुनः दाउ',
        clear: 'मेट्नुहोस्',
        rebetDone: 'अघिल्लो दाउ पुनः लाग्यो।',
        clearDone: 'सबै दाउ मेटियो।',
        noBetToShake: 'पहिले दाउ लगाउनुहोस्, अनि हल्लाउनुहोस्!',
        readyNext: 'अर्को राउन्डका लागि तयार। दाउ लगाउनुहोस्!',
        soundOn: 'आवाज: चालू',
        soundOff: 'आवाज: बन्द',
        vibrationOn: 'कम्पन: चालू',
        vibrationOff: 'कम्पन: बन्द',
        vibrationNA: 'कम्पन: छैन',
        howTo: 'जान्डी बुर्जा कसरी खेल्ने',
        howToLines: [
            '१. दाउ लगाउन चिन्हमा ट्याप गर्नुहोस्',
            '२. धेरै चिन्हमा दाउ लगाउन सकिन्छ',
            '३. डाइस फाल्न ROLL थिच्नुहोस्',
            '४. २+ मिल्ने चिन्ह = जित! (दाउ x सङ्ख्या)',
            '५. JACKPOT: ६ वटै डाइस मिले = दाउ x १०!',
            '',
            '६ डाइस, ६ चिन्ह, अनन्त रोमाञ्च!'
        ]
    }
};

function currentStrings() {
    return translations[gameState.language] || translations.en;
}

// Load external strings.json and merge over the built-in dictionary
function loadStringsFromFile() {
    return fetch('strings.json', { cache: 'no-cache' })
        .then(function(res) {
            if (!res.ok) throw new Error('HTTP ' + res.status);
            return res.json();
        })
        .then(function(data) {
            if (!data || typeof data !== 'object') return;
            Object.keys(translations).forEach(function(lang) {
                if (!data[lang] || typeof data[lang] !== 'object') return;
                var merged = {};
                Object.keys(translations[lang]).forEach(function(k) {
                    merged[k] = translations[lang][k];
                });
                Object.keys(data[lang]).forEach(function(k) {
                    merged[k] = data[lang][k];
                });
                translations[lang] = merged;
            });
        })
        .catch(function(err) {
            console.warn('strings.json unavailable, using built-in translations:', err);
        });
}

function applyLanguage(lang) {
    gameState.language = lang === 'ne' ? 'ne' : 'en';
    localStorage.setItem('jhandiBurjaLang', gameState.language);
    var t = currentStrings();

    if (elements.langLabel) elements.langLabel.textContent = t.langBtn;
    if (elements.menuLangLabel) elements.menuLangLabel.textContent = t.langMenu;

    if (elements.shakeBtn) {
        var shakeText = elements.shakeBtn.querySelector('.btn-text');
        if (shakeText) shakeText.textContent = t.shake;
    }
    if (elements.shakeHint) elements.shakeHint.textContent = t.shakeHint;

    if (elements.rebetBtn) {
        var rebetText = elements.rebetBtn.querySelector('.btn-text');
        if (rebetText) rebetText.textContent = t.rebet;
    }
    if (elements.clearBtn) {
        var clearText = elements.clearBtn.querySelector('.btn-text');
        if (clearText) clearText.textContent = t.clear;
    }

    if (!isMobileDevice() && elements.vibrationToggle) {
        elements.vibrationToggle.textContent = t.vibrationNA;
    }

    var showEn = gameState.language !== 'ne';
    if (elements.rulesBodyEn) elements.rulesBodyEn.style.display = showEn ? '' : 'none';
    if (elements.rulesBodyNe) elements.rulesBodyNe.style.display = showEn ? 'none' : '';

    updateUI();
}

function toggleLanguage() {
    applyLanguage(gameState.language === 'ne' ? 'en' : 'ne');
}

function isMobileDevice() {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

// Initialize 3D game (called after all scripts loaded)
function init3DGame() {
    var canvas = document.getElementById('diceCanvas');
    if (!canvas) {
        console.error('Dice canvas not found');
        return;
    }

    sceneManager = new SceneManager(canvas);
    sceneManager.init();

    diceFactory = new DiceFactory(sceneManager.scene);

    diceFactory.loadTextures().then(function() {
        diceFactory.createAllDice();

        // Create the cup
        diceCup = new DiceCup(sceneManager.scene);
        diceCup.build();

        diceAnimation = new DiceAnimationEngine();

        // Wire physics engine and shake controller (if available)
        initShakeController();

        var physicsReady = false;

        function setupPhysics() {
            if (physicsReady || !window.DicePhysics || !window.CANNON) return;
            physicsReady = true;
            try {
                var physics = new window.DicePhysics(sceneManager.scene, diceFactory.diceMeshes, diceCup.cupGroup, {
                    shakePower: 1.25,
                    boardGroup: diceCup.boardGroup
                });
                if (physics.init()) {
                    physics.onRattle = function(intensity) {
                        if (gameState.vibrationEnabled && navigator.vibrate) {
                            navigator.vibrate(Math.round(10 + intensity * 25));
                        }
                        if (sceneManager && sceneManager.addCameraShake) {
                            sceneManager.addCameraShake(0.03 + intensity * 0.18);
                        }
                    };
                    diceAnimation.attachPhysics(physics);
                }
            } catch (e) {
                console.error('Physics init failed, using scripted animation:', e);
            }
        }

        // cannon-es.global.js sets window.CANNON asynchronously (dynamic
        // import); wait for the cannon-ready event when it hasn't arrived yet.
        if (window.DicePhysics) {
            if (window.CANNON) {
                setupPhysics();
            } else {
                window.addEventListener('cannon-ready', setupPhysics, { once: true });
            }
        }

        is3DReady = true;

        // Wire camera toggle button
        var camBtn = document.getElementById('cam-toggle-btn');
        if (camBtn) {
            camBtn.addEventListener('click', function() {
                if (sceneManager) {
                    sceneManager.toggleCameraMode();
                    updateCamToggleButton();
                }
            });
            updateCamToggleButton();
        }

        if (elements.diceLoading) {
            elements.diceLoading.classList.add('hidden');
        }

        addLogMessage('3D dice loaded! Place your bets and roll!');
    });
}

function updateCamToggleButton() {
    var btn = document.getElementById('cam-toggle-btn');
    if (!btn || !sceneManager) return;
    var isTop = sceneManager.getCameraMode() === 'top';
    var icon = btn.querySelector('i');
    var label = document.getElementById('cam-toggle-label');
    if (icon) {
        icon.className = isTop ? 'fas fa-cube' : 'fas fa-video';
    }
    if (label) {
        label.textContent = isTop ? '3D VIEW' : 'TOP VIEW';
    }
    btn.setAttribute('title', isTop ? 'Switch to 3D Perspective View' : 'Switch to Top-Down View');
}

// Initialize the game
function initGame() {
    initAudio();
    initSymbolCards();
    applyLanguage(gameState.language);
    updateUI();
    setupEventListeners();
    addLogMessage('Welcome to Jhandi Burja! Place your bets and roll!');
}

function initAudio() {
    if (window.soundManager) {
        window.soundManager.setEnabled(gameState.soundEnabled);
    }
    if (audio.diceRoll) {
        audio.diceRoll.load();
        audio.diceRoll.volume = 0.3;
    }
}

function initSymbolCards() {
    var symbolCards = document.querySelectorAll('.symbol-card');
    symbolCards.forEach(function(card) {
        card.addEventListener('click', function() {
            placeBet(parseInt(card.dataset.symbol));
        });
    });
}

function setupEventListeners() {
    elements.decreaseBet.addEventListener('click', function() { updateBet(-10); });
    elements.increaseBet.addEventListener('click', function() { updateBet(10); });
    elements.rollBtn.addEventListener('click', rollDice);
    if (elements.rebetBtn) elements.rebetBtn.addEventListener('click', rebet);
    if (elements.clearBtn) elements.clearBtn.addEventListener('click', clearBets);
    elements.menuBtn.addEventListener('click', function() { toggleMenu(true); });
    elements.closeMenu.addEventListener('click', function() { toggleMenu(false); });
    elements.soundToggle.addEventListener('click', toggleSound);
    elements.vibrationToggle.addEventListener('click', toggleVibration);
    elements.resetGame.addEventListener('click', resetGame);
    elements.howToPlay.addEventListener('click', showHowToPlay);
    if (elements.menuHistory) elements.menuHistory.addEventListener('click', openHistory);
    if (elements.closeRules) elements.closeRules.addEventListener('click', function() { closeModal('rules-modal'); });
    if (elements.closeHistory) elements.closeHistory.addEventListener('click', function() { closeModal('history-modal'); });
    if (elements.rulesModal) {
        elements.rulesModal.addEventListener('click', function(e) {
            if (e.target === elements.rulesModal) closeModal('rules-modal');
        });
    }
    if (elements.historyModal) {
        elements.historyModal.addEventListener('click', function(e) {
            if (e.target === elements.historyModal) closeModal('history-modal');
        });
    }
    document.addEventListener('keydown', function(e) {
        if (e.key !== 'Escape') return;
        closeModal('rules-modal');
        closeModal('history-modal');
        toggleMenu(false);
    });
    elements.currentBet.addEventListener('change', handleBetInput);
    if (elements.langBtn) elements.langBtn.addEventListener('click', toggleLanguage);
    if (elements.menuLanguage) {
        elements.menuLanguage.addEventListener('click', function(e) {
            e.preventDefault();
            toggleLanguage();
        });
    }
    document.addEventListener('contextmenu', function(e) { e.preventDefault(); });
}

function initShakeController() {
    if (typeof ShakeController === 'undefined') return;
    var canvasContainer = document.getElementById('dice-canvas-container');
    var btn = elements.shakeBtn;
    if (!btn) return;

    shakeController = new ShakeController({
        btn: btn,
        dragTarget: canvasContainer,
        onShake: function() {
            if (gameState.isRolling) return;
            if (elements.shakeHint) elements.shakeHint.classList.add('hidden');
            if (Object.keys(gameState.bets).length === 0) {
                // Can't roll without bets — nudge instead of staying silent.
                addLogMessage(currentStrings().noBetToShake, 'warning');
                if (elements.rollBtn) {
                    elements.rollBtn.classList.remove('shake-nudge');
                    void elements.rollBtn.offsetWidth;
                    elements.rollBtn.classList.add('shake-nudge');
                    setTimeout(function() {
                        elements.rollBtn.classList.remove('shake-nudge');
                    }, 600);
                }
                return;
            }
            rollDice();
        },
        onEnergy: function(level) {
            btn.classList.toggle('shake-active', level > 0.05);
        }
    });
    shakeController.start();
    if (isMobileDevice()) {
        shakeController.enableDeviceMotion();
    }
}

function updateUI() {
    elements.balance.textContent = gameState.balance.toLocaleString();
    elements.currentBet.value = gameState.currentBet;
    elements.decreaseBet.disabled = gameState.currentBet <= gameState.minBet;
    elements.increaseBet.disabled = gameState.currentBet >= gameState.maxBet;

    var totalBet = Object.values(gameState.bets).reduce(function(sum, v) { return sum + v; }, 0);
    if (elements.betTotal) {
        elements.betTotal.textContent = totalBet.toLocaleString();
    }

    var hasBets = Object.keys(gameState.bets).length > 0;
    elements.rollBtn.disabled = !hasBets || gameState.isRolling;

    var hasLastBets = Object.keys(gameState.lastBets || {}).length > 0;
    if (elements.rebetBtn) {
        elements.rebetBtn.disabled = gameState.isRolling || !hasLastBets;
    }
    if (elements.clearBtn) {
        elements.clearBtn.disabled = gameState.isRolling || !hasBets;
    }

    if (gameState.isRolling) {
        elements.rollBtn.querySelector('.btn-text').textContent = currentStrings().rolling;
    } else {
        elements.rollBtn.querySelector('.btn-text').textContent = hasBets ? currentStrings().roll : currentStrings().placeBet;
    }

    document.querySelectorAll('.symbol-card').forEach(function(card) {
        var symbolId = parseInt(card.dataset.symbol);
        var betAmount = gameState.bets[symbolId] || 0;
        var betDisplay = card.querySelector('.bet-amount');
        var chipCount = card.querySelector('.chip-count');
        if (betAmount > 0) {
            card.classList.add('active');
            betDisplay.textContent = betAmount.toLocaleString();
            if (chipCount) chipCount.textContent = betAmount.toLocaleString();
        } else {
            card.classList.remove('active');
            betDisplay.textContent = '0';
            if (chipCount) chipCount.textContent = '0';
        }
    });

    // Update dice section glow when rolling
    if (elements.diceSection) {
        elements.diceSection.classList.toggle('rolling', gameState.isRolling);
    }
}

function placeBet(symbolId) {
    if (gameState.isRolling) return;
    var symbol = gameState.symbols.find(function(s) { return s.id === symbolId; });
    if (!symbol) return;

    if (gameState.balance < gameState.currentBet && !gameState.bets[symbolId]) {
        addLogMessage('Not enough balance to place this bet!', 'error');
        return;
    }

    if (gameState.bets[symbolId]) {
        // Remove existing bet
        gameState.balance += gameState.bets[symbolId];
        delete gameState.bets[symbolId];
        addLogMessage('Removed bet from ' + symbol.name);
    } else {
        // Place new bet
        gameState.bets[symbolId] = (gameState.bets[symbolId] || 0) + gameState.currentBet;
        gameState.balance -= gameState.currentBet;
        addLogMessage('Placed ' + gameState.currentBet + ' on ' + symbol.name);
        if (gameState.vibrationEnabled && navigator.vibrate) {
            navigator.vibrate(50);
        }
    }
    updateUI();
    saveBalance();
}

function updateBet(amount) {
    var newBet = gameState.currentBet + amount;
    if (newBet >= gameState.minBet && newBet <= gameState.maxBet) {
        gameState.currentBet = newBet;
        updateUI();
    }
}

function clearBets() {
    if (gameState.isRolling) return;
    var t = currentStrings();
    var cleared = false;
    Object.keys(gameState.bets).forEach(function(symbolId) {
        gameState.balance += gameState.bets[symbolId];
        delete gameState.bets[symbolId];
        cleared = true;
    });
    if (cleared) {
        addLogMessage(t.clearDone);
        saveBalance();
    }
    updateUI();
}

function rebet() {
    if (gameState.isRolling) return;
    var t = currentStrings();
    var prev = gameState.lastBets || {};
    if (Object.keys(prev).length === 0) return;

    // Refund the current round's bets first (mirrors clearBets)
    Object.keys(gameState.bets).forEach(function(symbolId) {
        gameState.balance += gameState.bets[symbolId];
        delete gameState.bets[symbolId];
    });

    var reapplied = false;
    Object.keys(prev).forEach(function(symbolId) {
        var symbol = gameState.symbols.find(function(s) { return s.id === parseInt(symbolId); });
        if (!symbol) return;
        var amount = prev[symbolId];
        if (gameState.balance < amount) return;
        if (reapplyBet(symbolId, amount)) {
            reapplied = true;
        }
    });

    if (reapplied) {
        addLogMessage(t.rebetDone);
        saveBalance();
    }
    updateUI();
}

/** Re-apply a single bet for a symbol at a given amount; returns true if placed */
function reapplyBet(symbolId, amount) {
    if (amount <= 0) return false;
    gameState.bets[symbolId] = (gameState.bets[symbolId] || 0) + amount;
    gameState.balance -= amount;
    return true;
}

async function rollDice() {
    if (gameState.isRolling || Object.keys(gameState.bets).length === 0) return;
    if (readyTimer) {
        clearTimeout(readyTimer);
        readyTimer = null;
    }
    if (!is3DReady) {
        addLogMessage('3D dice are still loading, please wait...', 'warning');
        return;
    }

    gameState.isRolling = true;
    gameState.finishRollCalled = false;
    if (shakeController) shakeController.setDisabled(true);
    gameState.diceResults = Array(6).fill().map(function() { return Math.floor(Math.random() * 6) + 1; });
    hideResultBanner();
    updateUI();

    // Unlock Web Audio context
    if (window.soundManager) {
        window.soundManager.unlock();
    }

    // Reset camera to 3D perspective during shake
    if (sceneManager) {
        sceneManager.setCameraMode('perspective');
        updateCamToggleButton();
    }

    addLogMessage('Shaking dice in the cup...');

    // Get mesh array from diceFactory
    var meshes = diceFactory.diceMeshes.map(function(d) { return d.mesh; });
    var faceOrder = [0, 5, 2, 3, 4, 1];

    try {
        // Full roll: cup covers → shake → lift → dice settle.
        // Option B: Automatically swoop camera up to top view on reveal!
        var settledResults = await diceAnimation.animateFullRoll(meshes, faceOrder, gameState.diceResults, diceCup, function onReveal() {
            addLogMessage('Revealing dice...');
            if (sceneManager) {
                sceneManager.setCameraMode('top');
                updateCamToggleButton();
                if (sceneManager.addCameraShake) {
                    sceneManager.addCameraShake(0.12);
                }
            }
        });
        if (Array.isArray(settledResults) && settledResults.length === 6) {
            gameState.diceResults = settledResults;
        }
    } catch (e) {
        console.error('Animation error, using fallback:', e);
        // Fallback: just animate dice without cup
        await diceAnimation.animateSimpleRoll(meshes, gameState.diceResults, faceOrder);
    }

    finishRoll();
}

function finishRoll() {
    if (gameState.finishRollCalled) return;
    gameState.finishRollCalled = true;

    if (gameState.soundEnabled) {
        try {
            audio.diceRoll.pause();
            audio.diceRoll.currentTime = 0;
        } catch (e) {}
    }

    calculateWinnings();
    gameState.isRolling = false;
    if (shakeController) shakeController.setDisabled(false);

    // Auto-return the cup over the dice for the next round, shortly after
    // the result banner hides. Cancelled if the player rolls again early.
    if (readyTimer) {
        clearTimeout(readyTimer);
        readyTimer = null;
    }
    readyTimer = setTimeout(prepareNextRound, 3200);
    updateUI();
}

function prepareNextRound() {
    readyTimer = null;
    if (gameState.isRolling) return;

    if (sceneManager) {
        sceneManager.setCameraMode('perspective');
        updateCamToggleButton();
    }

    if (diceAnimation && diceAnimation.physics) {
        var physics = diceAnimation.physics;
        if (physics.enabled) {
            physics.reset();
        }
    }
    if (diceCup) {
        diceCup.coverDice();
    }
    addLogMessage(currentStrings().readyNext);
    if (sceneManager && sceneManager.addCameraShake) {
        sceneManager.addCameraShake(0.12);
    }
}

function calculateWinnings() {
    var symbolCounts = {};
    gameState.diceResults.forEach(function(face) {
        symbolCounts[face] = (symbolCounts[face] || 0) + 1;
    });

    var totalWon = 0;
    var winningSymbols = [];

    Object.entries(gameState.bets).forEach(function(entry) {
        var symbolId = parseInt(entry[0]);
        var betAmount = entry[1];
        var count = symbolCounts[symbolId] || 0;

        if (count >= 2) {
            var isJackpot = count === 6;
            var multiplier = count + 1;
            var winAmount = betAmount * multiplier;

            totalWon += winAmount;
            winningSymbols.push({
                symbolId: symbolId,
                count: count,
                winAmount: winAmount,
                isJackpot: isJackpot
            });

            var symbol = gameState.symbols.find(function(s) { return s.id === symbolId; });
            if (isJackpot) {
                addLogMessage('JACKPOT! ' + symbol.name + ' x6 - Won ' + winAmount + ' !', 'success');
            } else {
                addLogMessage(symbol.name + ' x' + count + ' - Won ' + winAmount + ' !', 'success');
            }
        }
    });

    gameState.balance += totalWon;
    gameState.lastWin = totalWon;
    saveBalance();

    // Show result banner
    showResultBanner(totalWon, winningSymbols);

    if (totalWon > 0 && window.soundManager) {
        var isJackpotWin = winningSymbols.some(function(w) { return w.isJackpot; });
        window.soundManager.playWin(isJackpotWin);
    }



    updateWinningsDisplay(winningSymbols);
    // Snapshot the round's bets so REBET can reapply them next round.
    gameState.lastBets = Object.assign({}, gameState.bets);
    gameState.bets = {};

    // Record this round for the History modal.
    gameState.rounds.unshift({
        time: Date.now(),
        won: totalWon > 0,
        symbol: winningSymbols.length > 0 ? winningSymbols[0].symbolId : null,
        amount: totalWon
    });
    gameState.rounds = gameState.rounds.slice(0, 20);
    saveRounds();

    if (totalWon === 0) {
        addLogMessage('No winning symbols this round. Better luck next time!', 'warning');
    }

    // Vibration
    if (gameState.vibrationEnabled && navigator.vibrate) {
        if (totalWon > 0) {
            navigator.vibrate([50, 50, 50]);
        } else {
            navigator.vibrate(100);
        }
    }
}

function showResultBanner(totalWon, winningSymbols) {
    if (!elements.resultBanner) return;

    var banner = elements.resultBanner;
    var textEl = elements.resultText;
    var amountEl = elements.resultAmount;

    banner.classList.remove('win', 'lose', 'jackpot', 'show');

    if (totalWon > 0) {
        var isJackpot = winningSymbols.some(function(w) { return w.isJackpot; });
        banner.classList.add(isJackpot ? 'jackpot' : 'win');
        textEl.textContent = isJackpot ? 'JACKPOT!' : 'YOU WIN!';
        amountEl.textContent = '+' + totalWon.toLocaleString() + ' ';
    } else {
        banner.classList.add('lose');
        textEl.textContent = 'NO LUCK';
        amountEl.textContent = 'Better next time!';
    }

    // Trigger show with small delay for CSS transition
    setTimeout(function() {
        banner.classList.add('show');
    }, 50);

    // Auto-hide after 3s
    setTimeout(function() {
        banner.classList.remove('show');
    }, 3000);
}

function hideResultBanner() {
    if (elements.resultBanner) {
        elements.resultBanner.classList.remove('show', 'win', 'lose', 'jackpot');
    }
}

function updateWinningsDisplay(winningSymbols) {
    var winningsList = document.getElementById('winnings-list');
    if (!winningsList) return;

    if (winningSymbols.length === 0) {
        winningsList.innerHTML = '<div class="empty-state">No winnings this round</div>';
        return;
    }
    winningsList.innerHTML = '';
    winningSymbols.forEach(function(win) {
        var symbol = gameState.symbols.find(function(s) { return s.id === win.symbolId; });
        var winItem = document.createElement('div');
        winItem.className = 'winning-item' + (win.isJackpot ? ' jackpot' : '');
        winItem.innerHTML = '<div class="win-symbol">' + symbol.name + ' x' + win.count + '</div>' +
            '<div class="win-amount">+' + win.winAmount.toLocaleString() + '</div>';
        winningsList.appendChild(winItem);
    });
}

function addLogMessage(message, type) {
    type = type || 'info';
    var logEntry = document.createElement('div');
    logEntry.className = 'log-entry ' + type;
    logEntry.textContent = message;
    elements.logEntries.insertBefore(logEntry, elements.logEntries.firstChild);
    if (elements.logEntries.children.length > 50) {
        elements.logEntries.removeChild(elements.logEntries.lastChild);
    }
}

function toggleMenu(show) {
    if (show) {
        elements.menuOverlay.classList.add('active');
        document.body.style.overflow = 'hidden';
    } else {
        elements.menuOverlay.classList.remove('active');
        document.body.style.overflow = '';
    }
}

function toggleSound() {
    gameState.soundEnabled = !gameState.soundEnabled;
    if (window.soundManager) {
        window.soundManager.setEnabled(gameState.soundEnabled);
    }
    elements.soundToggle.textContent = gameState.soundEnabled ? currentStrings().soundOn : currentStrings().soundOff;
    addLogMessage('Sound ' + (gameState.soundEnabled ? 'enabled' : 'disabled'));
}

function toggleVibration() {
    gameState.vibrationEnabled = !gameState.vibrationEnabled;
    elements.vibrationToggle.textContent = gameState.vibrationEnabled ? currentStrings().vibrationOn : currentStrings().vibrationOff;
    addLogMessage('Vibration ' + (gameState.vibrationEnabled ? 'enabled' : 'disabled'));
    if (gameState.vibrationEnabled && navigator.vibrate) {
        navigator.vibrate(100);
    }
}

function resetGame() {
    if (confirm('Are you sure you want to reset the game? This will clear all your progress.')) {
        gameState.balance = 1000;
        gameState.bets = {};
        gameState.lastWin = 0;
        gameState.diceResults = [];
        gameState.rounds = [];
        saveRounds();

        document.getElementById('winnings-list').innerHTML = '<div class="empty-state">No winnings this round</div>';
        elements.logEntries.innerHTML = '';
        addLogMessage('Game has been reset. Good luck!');
        saveBalance();
        updateUI();
        toggleMenu(false);
        hideResultBanner();
    }
}

function showHowToPlay() {
    toggleMenu(false);
    openModal('rules-modal');
}

function openModal(id) {
    var modal = document.getElementById(id);
    if (modal) modal.classList.add('active');
}

function closeModal(id) {
    var modal = document.getElementById(id);
    if (modal) modal.classList.remove('active');
}

function handleBetInput() {
    var raw = parseFloat(elements.currentBet.value);
    var val = isNaN(raw) ? gameState.minBet : Math.round(raw);
    val = Math.max(gameState.minBet, Math.min(gameState.maxBet, val));
    gameState.currentBet = val;
    updateUI();
}

function openHistory() {
    toggleMenu(false);
    renderHistory();
    openModal('history-modal');
}

function renderHistory() {
    var list = elements.historyList;
    var empty = elements.historyEmpty;
    if (!list) return;
    if (!gameState.rounds || gameState.rounds.length === 0) {
        list.innerHTML = '';
        if (empty) empty.style.display = '';
        return;
    }
    if (empty) empty.style.display = 'none';
    list.innerHTML = '';
    gameState.rounds.forEach(function(r) {
        var symName = '';
        if (r.symbol != null) {
            var s = gameState.symbols.find(function(x) { return x.id === r.symbol; });
            if (s) symName = s.name;
        }
        var time = new Date(r.time);
        var timeStr = time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        var item = document.createElement('div');
        item.className = 'history-item' + (r.won ? ' won' : ' lost');
        item.innerHTML =
            '<span class="history-symbol">' + (r.won ? symName : 'No luck') + '</span>' +
            '<span class="history-won">' + (r.won ? '+' + r.amount.toLocaleString() : '0') + '</span>' +
            '<span class="history-time">' + timeStr + '</span>';
        list.appendChild(item);
    });
}

function loadRounds() {
    try {
        var data = JSON.parse(localStorage.getItem('jhandiBurjaRounds')) || [];
        return Array.isArray(data) ? data.slice(0, 20) : [];
    } catch (e) {
        return [];
    }
}

function saveRounds() {
    localStorage.setItem('jhandiBurjaRounds', JSON.stringify((gameState.rounds || []).slice(0, 20)));
}

function saveBalance() {
    localStorage.setItem('jhandiBurjaBalance', gameState.balance.toString());
}

document.addEventListener('DOMContentLoaded', function() {
    if (!isMobileDevice()) {
        gameState.vibrationEnabled = false;
        elements.vibrationToggle.textContent = currentStrings().vibrationNA;
        elements.vibrationToggle.style.opacity = '0.5';
        elements.vibrationToggle.style.pointerEvents = 'none';
    }
    loadStringsFromFile().then(function() {
        initGame();
    });
    init3DGame();
});
