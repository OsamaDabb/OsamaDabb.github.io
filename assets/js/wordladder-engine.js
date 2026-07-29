// Word ladder engine (poople clone) for leahdle.html.
// Requires, loaded before this file:
//   wordladder-dictionary.js  -> POOPLE_WORDS
//   leahdle-config.js         -> GAME_DAYS
//
// Always the same page/URL (leahdle.html) — but which puzzle is active
// (target word, start word, win image/quote, color theme) is picked
// deterministically per local calendar day from GAME_DAYS, and the on-page
// title/branding ("Leahdle", "Emmadle", ...) is derived from that day's
// target word, not hardcoded. The player's chain is scored against the
// shortest possible path.

(function () {
	'use strict';

	// Build an adjacency map so "is this guess a valid one-letter change of a
	// real word?" is an O(1) set lookup instead of a per-guess diff/dictionary
	// check. Bucket every word (plus the target, which isn't itself in the
	// dictionary) by each wildcard pattern (e.g. "l_ah") — words sharing a
	// bucket are neighbours.
	function buildAdjacency(words, target) {
		var nodes = words.concat([target]);
		var buckets = Object.create(null);

		nodes.forEach(function (word) {
			for (var i = 0; i < word.length; i++) {
				var pattern = word.slice(0, i) + '_' + word.slice(i + 1);
				(buckets[pattern] || (buckets[pattern] = [])).push(word);
			}
		});

		var adjacency = Object.create(null);
		nodes.forEach(function (word) { adjacency[word] = new Set(); });

		Object.keys(buckets).forEach(function (pattern) {
			var group = buckets[pattern];
			if (group.length < 2) return;
			for (var i = 0; i < group.length; i++) {
				for (var j = 0; j < group.length; j++) {
					if (i !== j) adjacency[group[i]].add(group[j]);
				}
			}
		});

		return adjacency;
	}

	function shortestDistance(adjacency, start, target) {
		if (start === target) return 0;
		var visited = new Set([start]);
		var queue = [[start, 0]];
		while (queue.length) {
			var head = queue.shift();
			var word = head[0], dist = head[1];
			var neighbours = adjacency[word];
			if (!neighbours) continue;
			var found = null;
			neighbours.forEach(function (n) {
				if (found !== null) return;
				if (n === target) { found = dist + 1; return; }
				if (!visited.has(n)) {
					visited.add(n);
					queue.push([n, dist + 1]);
				}
			});
			if (found !== null) return found;
		}
		return null;
	}

	// Different days can target different words, so adjacency graphs are
	// built (and cached) per distinct target rather than once globally.
	var adjacencyCache = Object.create(null);
	function getAdjacency(target) {
		if (!adjacencyCache[target]) {
			adjacencyCache[target] = buildAdjacency(POOPLE_WORDS, target);
		}
		return adjacencyCache[target];
	}

	GAME_DAYS.forEach(function (day, i) {
		var target = day.target.toLowerCase();
		var start = day.start.toLowerCase();
		if (shortestDistance(getAdjacency(target), start, target) === null) {
			console.error('[leahdle] GAME_DAYS[' + i + ']: "' + start +
				'" has no path to target "' + target + '" — fix leahdle-config.js.');
		}
	});

	// Puzzle changes at local midnight — same word for everyone on the same
	// calendar day, in the player's own timezone. Using local Y/M/D (rather
	// than raw epoch ms) means DST transitions don't shift the day boundary.
	function dayIndex(date) {
		var epochUTC = Date.UTC(2026, 6, 29);
		var todayUTC = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
		return Math.floor((todayUTC - epochUTC) / 86400000);
	}

	function todaysConfig() {
		var idx = dayIndex(new Date()) % GAME_DAYS.length;
		if (idx < 0) idx += GAME_DAYS.length;
		return GAME_DAYS[idx];
	}

	var today = todaysConfig();
	var TARGET = today.target.toLowerCase();
	var START = today.start.toLowerCase();
	var adjacency = getAdjacency(TARGET);

	function displayName(word) {
		return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
	}

	var GAME_NAME = displayName(TARGET) + 'dle';

	var THEME_VARS = {
		bg: '--bg', fg: '--fg', muted: '--muted', tileBg: '--tile-bg',
		tileBorder: '--tile-border', tileFilledBorder: '--tile-filled-border',
		accent: '--accent', accentFg: '--accent-fg', tileAbsent: '--tile-absent',
		tileAbsentFg: '--tile-absent-fg', error: '--error', modalOverlay: '--modal-overlay',
	};

	function applyTheme(theme) {
		if (!theme) return;
		var root = document.documentElement.style;
		Object.keys(theme).forEach(function (key) {
			var cssVar = THEME_VARS[key];
			if (cssVar) root.setProperty(cssVar, theme[key]);
		});
	}

	var state = {
		chain: [],
		used: new Set(),
		optimal: shortestDistance(adjacency, START, TARGET),
	};

	var els = {};

	function letterCorrect(letter, idx) {
		return letter === TARGET[idx];
	}

	function renderChain() {
		els.chain.innerHTML = '';
		state.chain.forEach(function (word) {
			var row = document.createElement('div');
			row.className = 'tile-row';
			for (var i = 0; i < word.length; i++) {
				var tile = document.createElement('div');
				tile.className = 'tile ' + (letterCorrect(word[i], i) ? 'correct' : 'absent');
				tile.textContent = word[i];
				row.appendChild(tile);
			}
			els.chain.appendChild(row);
		});
		els.chain.scrollTop = els.chain.scrollHeight;
	}

	function setError(message) {
		els.error.textContent = message || '';
	}

	function currentWord() {
		return state.chain[state.chain.length - 1];
	}

	function getBoxes() {
		return Array.prototype.slice.call(els.activeRow.querySelectorAll('.tile-input'));
	}

	function clearBoxes() {
		getBoxes().forEach(function (box) { box.value = ''; });
		getBoxes()[0].focus();
	}

	function submitGuess() {
		var boxes = getBoxes();
		var guess = boxes.map(function (box) { return box.value.trim().toLowerCase(); }).join('');

		if (guess.length !== 4) {
			setError('Fill in all 4 letters.');
			return;
		}
		if (state.used.has(guess)) {
			setError('Already used "' + guess + '" in this chain.');
			clearBoxes();
			return;
		}
		if (!(guess in adjacency)) {
			setError('Not a word: "' + guess + '"');
			clearBoxes();
			return;
		}
		if (!adjacency[currentWord()].has(guess)) {
			setError('Not a one letter change: "' + guess + '" -> "' + currentWord() + '"');
			clearBoxes();
			return;
		}

		setError('');
		state.chain.push(guess);
		state.used.add(guess);
		renderChain();
		clearBoxes();

		if (guess === TARGET) {
			showWin();
		}
	}

	function buildShareText() {
		var moves = state.chain.length - 1;
		var lines = state.chain.map(function (word) {
			var row = '';
			for (var i = 0; i < word.length; i++) {
				row += letterCorrect(word[i], i) ? '\u{1F7E9}' : '⬛';
			}
			return row;
		});
		return GAME_NAME.toUpperCase() + ' ' + moves + '/' + state.optimal + '\n' +
			lines.join('\n');
	}

	function copyShareText(text) {
		if (navigator.clipboard && navigator.clipboard.writeText) {
			return navigator.clipboard.writeText(text);
		}
		return Promise.reject(new Error('no clipboard API'));
	}

	function shareResults() {
		var text = buildShareText();
		copyShareText(text).then(function () {
			var original = els.share.textContent;
			els.share.textContent = 'Copied!';
			setTimeout(function () { els.share.textContent = original; }, 1500);
		}).catch(function () {
			window.prompt('Copy your results:', text);
		});
	}

	function showWin() {
		var moves = state.chain.length - 1;
		els.winScore.textContent = moves + '/' + state.optimal;
		els.winModal.classList.add('is-visible');
		getBoxes().forEach(function (box) { box.disabled = true; });
	}

	function hideWin() {
		els.winModal.classList.remove('is-visible');
	}

	function resetChain() {
		state.chain = [state.chain[0]];
		state.used = new Set([state.chain[0]]);
		hideWin();
		getBoxes().forEach(function (box) { box.disabled = false; });
		setError('');
		renderChain();
		clearBoxes();
	}

	function handleBoxInput(e) {
		var box = e.target;
		var idx = Number(box.dataset.idx);
		box.value = box.value.replace(/[^a-zA-Z]/g, '').slice(-1);
		if (box.value && idx < 3) {
			getBoxes()[idx + 1].focus();
		}
	}

	function handleBoxKeydown(e) {
		var box = e.target;
		var idx = Number(box.dataset.idx);

		if (e.key === 'Enter') {
			submitGuess();
			return;
		}
		if (e.key === 'Backspace' && !box.value && idx > 0) {
			var prev = getBoxes()[idx - 1];
			prev.focus();
			prev.value = '';
			e.preventDefault();
		}
	}

	function handleBoxFocus(e) {
		e.target.select();
	}

	function handleBoxPaste(e) {
		e.preventDefault();
		var text = (e.clipboardData || window.clipboardData).getData('text');
		var letters = text.replace(/[^a-zA-Z]/g, '').slice(0, 4).split('');
		var boxes = getBoxes();
		letters.forEach(function (letter, i) { boxes[i].value = letter; });
		var lastIdx = Math.min(letters.length, 4) - 1;
		if (lastIdx >= 0) boxes[lastIdx].focus();
	}

	function applyBranding() {
		document.title = GAME_NAME;
		if (els.title) els.title.textContent = GAME_NAME.toUpperCase();
		if (els.subtitle) {
			els.subtitle.innerHTML = 'Change one letter at a time until you spell <strong>' +
				TARGET.toUpperCase() + '</strong>.';
		}
		if (els.winTitle) els.winTitle.textContent = 'YOU WIN!';
		if (els.winImage && today.winImage) els.winImage.src = today.winImage;
		if (els.winQuote && today.winQuote) els.winQuote.textContent = '“' + today.winQuote + '”';
		if (els.winAttribution) els.winAttribution.textContent = today.winAttribution ? '— ' + today.winAttribution : '';
	}

	function newGame() {
		state.chain = [START];
		state.used = new Set([START]);
		hideWin();
		getBoxes().forEach(function (box) { box.disabled = false; });
		setError('');
		renderChain();
		clearBoxes();
	}

	document.addEventListener('DOMContentLoaded', function () {
		els.title = document.getElementById('game-title');
		els.subtitle = document.getElementById('game-subtitle');
		els.chain = document.getElementById('game-chain');
		els.activeRow = document.getElementById('game-active-row');
		els.error = document.getElementById('game-error');
		els.reset = document.getElementById('game-reset');
		els.winModal = document.getElementById('game-win-modal');
		els.winTitle = document.getElementById('game-win-title');
		els.winScore = document.getElementById('game-win-score');
		els.winImage = document.getElementById('game-win-image');
		els.winQuote = document.getElementById('game-win-quote');
		els.winAttribution = document.getElementById('game-win-attribution');
		els.share = document.getElementById('game-share');
		els.winClose = document.getElementById('game-win-close');
		els.winRestart = document.getElementById('game-win-restart');

		applyTheme(today.theme);
		applyBranding();

		getBoxes().forEach(function (box) {
			box.addEventListener('input', handleBoxInput);
			box.addEventListener('keydown', handleBoxKeydown);
			box.addEventListener('focus', handleBoxFocus);
			box.addEventListener('paste', handleBoxPaste);
		});

		els.reset.addEventListener('click', resetChain);
		els.share.addEventListener('click', shareResults);
		els.winClose.addEventListener('click', hideWin);
		els.winRestart.addEventListener('click', resetChain);

		newGame();
	});
})();
