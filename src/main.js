import { Chess } from 'chess.js';
import { EXAMPLE_PGN, parseGame } from './game.js';
import { Analysis } from './analysis.js';
import { icon, pieceIcon } from './art.js';
import '@fontsource-variable/dm-sans';
import './style.css';

let game;
let position = 0;
let flipped = false;
let currentPgn = EXAMPLE_PGN;
let timer;

const $ = (id) => document.getElementById(id);
const pieceNames = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };

$('mark').append(pieceIcon('n', 'b'));
for (const node of document.querySelectorAll('[data-icon]')) {
  node.insertAdjacentHTML('afterbegin', icon(node.dataset.icon));
}

function renderMoves() {
  $('moves').replaceChildren();
  let row;
  let previousNumber;
  game.moves.forEach((move, index) => {
    const number = Number(move.before.split(' ')[5]);
    if (number !== previousNumber) {
      row = document.createElement('div');
      row.className = 'move-row';
      const label = document.createElement('span');
      label.textContent = `${number}${move.color === 'b' ? '…' : '.'}`;
      row.append(label);
      $('moves').append(row);
      previousNumber = number;
    }
    const button = document.createElement('button');
    button.textContent = move.san;
    button.dataset.position = index + 1;
    button.setAttribute('aria-label', `Move ${number}, ${move.color === 'w' ? 'White' : 'Black'}: ${move.san}`);
    button.addEventListener('click', () => navigate(index + 1));
    row.append(button);
  });
}

function render() {
  const variation = analysis.boardState();
  const chess = new Chess(variation?.fen || game.positions[position]);
  const lastMove = variation ? variation.lastMove : game.moves[position - 1];
  const files = flipped ? 'hgfedcba' : 'abcdefgh';
  const ranks = flipped ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1];
  const board = $('board');
  board.replaceChildren();
  const descriptions = [];
  ranks.forEach((rank, y) => [...files].forEach((file, x) => {
    const square = file + rank;
    const piece = chess.get(square);
    const cell = document.createElement('div');
    cell.className = `square ${(file.charCodeAt(0) + rank) % 2 ? 'light' : 'dark'}`;
    if (lastMove && [lastMove.from, lastMove.to].includes(square)) cell.classList.add('last-move');
    if (piece?.type === 'k' && piece.color === chess.turn() && chess.isCheck()) cell.classList.add('check');
    if (piece) {
      cell.append(pieceIcon(piece.type, piece.color));
      descriptions.push(`${piece.color === 'w' ? 'White' : 'Black'} ${pieceNames[piece.type]} on ${square}`);
    }
    if (x === 0) {
      const label = document.createElement('span');
      label.className = 'rank-label'; label.textContent = rank; cell.append(label);
    }
    if (y === 7) {
      const label = document.createElement('span');
      label.className = 'file-label'; label.textContent = file; cell.append(label);
    }
    cell.setAttribute('aria-hidden', 'true');
    board.append(cell);
  }));
  analysis.drawArrows(board, position, flipped);
  board.setAttribute('aria-label', `${variation ? variation.label : `Position ${position} of ${game.moves.length}`}. ${descriptions.join(', ')}.`);
  ['top', 'bottom'].forEach((side) => {
    const isWhite = (side === 'bottom') !== flipped;
    const name = game.headers[isWhite ? 'White' : 'Black'];
    $(side + '-player').textContent = name && name !== '?' ? name : (isWhite ? 'White' : 'Black');
    $(side + '-player').setAttribute('aria-label', `${isWhite ? 'White' : 'Black'} · ${$(side + '-player').textContent}`);
    $(side + '-avatar').replaceChildren(pieceIcon('k', isWhite ? 'w' : 'b'));
    $(side + '-captures').replaceChildren();
  });
  if (!variation) {
    for (const move of game.moves.slice(0, position)) {
      if (!move.captured) continue;
      const side = (move.color === 'w') !== flipped ? 'bottom' : 'top';
      $(side + '-captures').append(pieceIcon(move.captured, move.color === 'w' ? 'b' : 'w'));
    }
  }
  $('position-label').textContent = variation?.label || `${position} / ${game.moves.length}`;
  $('seek').value = position;
  $('seek').style.setProperty('--progress', `${position / game.moves.length * 100}%`);
  if (variation || position === game.moves.length) pause();
  $('first').disabled = $('previous').disabled = position === 0;
  $('last').disabled = $('next').disabled = position === game.moves.length;
  document.querySelectorAll('[data-position]').forEach((button) => {
    const current = Number(button.dataset.position) === position;
    button.classList.toggle('active', current);
    button.setAttribute('aria-current', String(current));
    const reviewed = analysis.report?.moves[Number(button.dataset.position) - 1];
    button.classList.toggle('flagged-move', Boolean(reviewed?.severity > 0 && reviewed.color === analysis.report.color));
    button.title = reviewed ? reviewed.label : '';
  });
  revealCurrentMove();
  const turn = chess.turn() === 'w' ? 'White' : 'Black';
  $('game-status').textContent = chess.isCheckmate() ? 'Checkmate · ' + (turn === 'White' ? 'Black' : 'White') + ' wins' : chess.isStalemate() ? 'Stalemate' : `${turn} to move${chess.isCheck() ? ' · Check' : ''}${position === game.moves.length ? ' · End of PGN' : ''}`;
}

function revealCurrentMove() {
  const list = $('moves');
  const active = list.querySelector('.active');
  if (!active) {
    list.scrollTop = 0;
  } else if (active.offsetTop < list.scrollTop || active.offsetTop + active.offsetHeight > list.scrollTop + list.clientHeight) {
    list.scrollTop = active.offsetTop - (list.clientHeight - active.offsetHeight) / 2;
  }
}

// The score sheet reflows when the window or tab changes size.
new ResizeObserver(revealCurrentMove).observe($('moves'));

function navigate(next, autoplay = false) {
  if (!autoplay) pause();
  analysis.leaveLine();
  position = Math.max(0, Math.min(game.moves.length, next));
  render();
}

function load(pgn, start = 0) {
  try {
    const parsed = parseGame(pgn);
    pause();
    analysis.reset();
    game = parsed;
    currentPgn = pgn;
    position = start;
    $('error').hidden = true;
    $('result').textContent = game.headers.Result === '*' ? 'Unfinished' : game.headers.Result || '—';
    $('event').title = $('event').textContent = game.headers.Event && game.headers.Event !== '?' ? game.headers.Event : 'Game study';
    $('game-details').textContent = [game.headers.Site, game.headers.Date?.replace(/\.\?\?/g, '')].filter((value) => value && !/^[?.]+$/.test(value)).join(' · ') || 'Imported game';
    $('seek').max = game.moves.length;
    $('import-dialog').close();
    showAnalysis(false);
    renderMoves();
    render();
  } catch (error) {
    $('error').textContent = error.message;
    $('error').hidden = false;
  }
}

function pause() {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
  $('play').innerHTML = icon('play');
  $('play').ariaLabel = $('play').title = 'Play game';
}

function showAnalysis(reviewing) {
  $('sheet').hidden = reviewing;
  $('analysis-pane').hidden = !reviewing;
  $('notation').setAttribute('aria-pressed', String(!reviewing));
  $('analysis').setAttribute('aria-pressed', String(reviewing));
}

$('analysis').onclick = () => { pause(); showAnalysis(true); };
$('notation').onclick = () => showAnalysis(false);
$('play').onclick = () => {
  if (timer) return pause();
  if (position === game.moves.length) navigate(0);
  $('play').innerHTML = icon('pause');
  $('play').ariaLabel = $('play').title = 'Pause';
  timer = setInterval(() => navigate(position + 1, true), 1500);
};
$('seek').oninput = () => navigate(Number($('seek').value));
$('import').onclick = () => { pause(); $('import-dialog').showModal(); };
$('close').onclick = () => $('import-dialog').close();
$('focus').onclick = () => {
  const focus = document.documentElement.classList.toggle('focused');
  $('focus').innerHTML = icon(focus ? 'shrink' : 'expand');
  $('focus').ariaLabel = $('focus').title = focus ? 'Exit focus' : 'Focus board';
};
$('first').onclick = () => navigate(0);
$('previous').onclick = () => navigate(position - 1);
$('next').onclick = () => navigate(position + 1);
$('last').onclick = () => navigate(game.moves.length);
$('flip').onclick = () => { flipped = !flipped; render(); };
$('load').onclick = () => load($('pgn').value);
$('example').onclick = () => { $('pgn').value = EXAMPLE_PGN; load(EXAMPLE_PGN); };
$('upload').onclick = () => $('file').click();
$('file').onchange = async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (file.size > 1_000_000) throw new Error('Choose a PGN smaller than 1 MB containing one game.');
    $('pgn').value = await file.text();
    load($('pgn').value);
  } catch (error) {
    $('error').textContent = error.message;
    $('error').hidden = false;
  }
  event.target.value = '';
};
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && document.documentElement.classList.contains('focused')) $('focus').click();
  if ($('import-dialog').open || event.target.matches('input, textarea, select, [contenteditable="true"]') || event.altKey || event.ctrlKey || event.metaKey) return;
  if (analysis.preview !== null && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault(); analysis.stepLine(analysis.preview + (event.key === 'ArrowRight' ? 1 : -1)); return;
  }
  const targets = { ArrowLeft: position - 1, ArrowRight: position + 1, Home: 0, End: game.moves.length };
  if (event.key in targets) { event.preventDefault(); navigate(targets[event.key]); }
});

const analysis = new Analysis({ getGame: () => ({ game, pgn: currentPgn }), jump: navigate, redraw: render });
load(EXAMPLE_PGN, 13); // Open the sample at 7. Qb3. Imported games start at the beginning.
