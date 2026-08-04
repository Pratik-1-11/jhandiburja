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
    finishRollCalled: false
};

// 3D Engine References
var sceneManager = null;
var diceFactory = null;
var diceAnimation = null;
var diceCup = null;
var is3DReady = false;

// DOM Elements
var elements = {
    balance: document.getElementById('balance'),
    currentBet: document.getElementById('current-bet'),
    rollBtn: document.getElementById('roll-btn'),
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
    betTotal: document.getElementById('bet-total')
};

// Audio Elements
var audio = {
    diceRoll: document.getElementById('diceSound')
};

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
        diceCup.hide(); // Start hidden

        diceAnimation = new DiceAnimationEngine();
        is3DReady = true;

        if (elements.diceLoading) {
            elements.diceLoading.classList.add('hidden');
        }

        addLogMessage('3D dice loaded! Place your bets and roll!');
    });
}

// Initialize the game
function initGame() {
    initAudio();
    initSymbolCards();
    updateUI();
    setupEventListeners();
    addLogMessage('Welcome to Jhandi Burja! Place your bets and roll!');
}

function initAudio() {
    audio.diceRoll.load();
    audio.win.load();
    audio.lose.load();
    audio.diceRoll.volume = 0.5;
    audio.win.volume = 0.7;
    audio.lose.volume = 0.5;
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
    elements.menuBtn.addEventListener('click', function() { toggleMenu(true); });
    elements.closeMenu.addEventListener('click', function() { toggleMenu(false); });
    elements.soundToggle.addEventListener('click', toggleSound);
    elements.vibrationToggle.addEventListener('click', toggleVibration);
    elements.resetGame.addEventListener('click', resetGame);
    elements.howToPlay.addEventListener('click', showHowToPlay);
    document.addEventListener('contextmenu', function(e) { e.preventDefault(); });
}

function updateUI() {
    elements.balance.textContent = gameState.balance.toLocaleString();
    elements.currentBet.textContent = gameState.currentBet;
    elements.decreaseBet.disabled = gameState.currentBet <= gameState.minBet;
    elements.increaseBet.disabled = gameState.currentBet >= gameState.maxBet;

    var totalBet = Object.values(gameState.bets).reduce(function(sum, v) { return sum + v; }, 0);
    if (elements.betTotal) {
        elements.betTotal.textContent = totalBet.toLocaleString();
    }

    var hasBets = Object.keys(gameState.bets).length > 0;
    elements.rollBtn.disabled = !hasBets || gameState.isRolling;

    if (gameState.isRolling) {
        elements.rollBtn.querySelector('.btn-text').textContent = 'ROLLING...';
    } else {
        elements.rollBtn.querySelector('.btn-text').textContent = hasBets ? 'ROLL DICE' : 'PLACE BET';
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

async function rollDice() {
    if (gameState.isRolling || Object.keys(gameState.bets).length === 0) return;
    if (!is3DReady) {
        addLogMessage('3D dice are still loading, please wait...', 'warning');
        return;
    }

    gameState.isRolling = true;
    gameState.finishRollCalled = false;
    gameState.diceResults = Array(6).fill().map(function() { return Math.floor(Math.random() * 6) + 1; });
    hideResultBanner();
    updateUI();

    // Play dice roll sound
    if (gameState.soundEnabled) {
        try {
            audio.diceRoll.pause();
            audio.diceRoll.currentTime = 0;
            audio.diceRoll.loop = false;
            audio.diceRoll.play().catch(function(error) {
                console.log('Audio play failed:', error);
            });
        } catch (e) {
            console.error('Error playing sound:', e);
        }
    }

    addLogMessage('Shaking dice in the cup...');

    // Get mesh array from diceFactory
    var meshes = diceFactory.diceMeshes.map(function(d) { return d.mesh; });
    var faceOrder = [0, 5, 2, 3, 4, 1];

    try {
        // Full roll: cup covers → shake → lift → dice settle
        await diceAnimation.animateFullRoll(meshes, faceOrder, gameState.diceResults, diceCup, function onReveal() {
            addLogMessage('Revealing dice...');
        });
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
    updateUI();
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
            var multiplier = isJackpot ? 10 : count;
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



    updateWinningsDisplay(winningSymbols);
    gameState.bets = {};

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
    elements.soundToggle.textContent = 'Sound: ' + (gameState.soundEnabled ? 'On' : 'Off');
    addLogMessage('Sound ' + (gameState.soundEnabled ? 'enabled' : 'disabled'));
}

function toggleVibration() {
    gameState.vibrationEnabled = !gameState.vibrationEnabled;
    elements.vibrationToggle.textContent = 'Vibration: ' + (gameState.vibrationEnabled ? 'On' : 'Off');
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
    var instructions = [
        'HOW TO PLAY JHANDI BURJA',
        '',
        '1. Tap a symbol to place your bet on it',
        '2. You can bet on multiple symbols',
        '3. Press ROLL to shake the cup and reveal the dice',
        '4. 2+ matching symbols = WIN! (Bet x Count)',
        '5. JACKPOT: All 6 dice match = Bet x 10!',
        '',
        '6 dice, 6 symbols, endless excitement!'
    ];
    elements.logEntries.innerHTML = '';
    instructions.forEach(function(instruction) {
        var entry = document.createElement('div');
        entry.className = 'log-entry';
        entry.textContent = instruction;
        if (instruction.includes('JACKPOT')) {
            entry.classList.add('success');
            entry.style.fontWeight = 'bold';
        }
        if (instruction === '') {
            entry.style.height = '6px';
        }
        elements.logEntries.appendChild(entry);
    });
}

function saveBalance() {
    localStorage.setItem('jhandiBurjaBalance', gameState.balance.toString());
}

document.addEventListener('DOMContentLoaded', function() {
    var isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    if (!isMobile) {
        gameState.vibrationEnabled = false;
        elements.vibrationToggle.textContent = 'Vibration: N/A';
        elements.vibrationToggle.style.opacity = '0.5';
        elements.vibrationToggle.style.pointerEvents = 'none';
    }
    initGame();
    init3DGame();
});
