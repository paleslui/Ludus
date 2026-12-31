import { useEffect, useState } from 'react';
import { buildQuiz } from './cards.js';
import { applyResult } from './model.js';

// Multiple-Choice über ein Deck: Vorderseite als Frage, vier Rückseiten zur
// Wahl. Eine Antwort pro Frage; danach Auflösung, dann weiter.
// Tastatur (Desktop): 1–4 wählt eine Option, Enter / → geht weiter.
export function Quiz({ deck, stats, onStats, onExit, count = 10 }) {
  const [rounds] = useState(() => buildQuiz(deck.cards, count));
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState(null);
  const [right, setRight] = useState(0);

  // Keyboard: 1–4 picks an option, Enter / → advances. Rebound each render so
  // it sees the live question and answer state.
  useEffect(() => {
    function onKey(e) {
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (!rounds.length) return;
      const q = rounds[i];
      const answered = picked !== null;
      const k = e.key;
      if (!answered) {
        const n = parseInt(k, 10);
        if (n >= 1 && n <= q.options.length) { e.preventDefault(); pick(q.options[n - 1]); }
      } else if (k === 'Enter' || k === 'ArrowRight' || k === ' ') {
        e.preventDefault(); next();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!rounds.length) {
    return (
      <div className="study-done">
        <p className="empty">Für ein Quiz braucht das Deck mindestens vier Karten mit unterschiedlichen Rückseiten.</p>
        <button className="btn ghost" onClick={onExit}>Zurück</button>
      </div>
    );
  }

  const q = rounds[i];
  const last = i + 1 === rounds.length;
  const answered = picked !== null;

  function pick(opt) {
    if (answered) return;
    setPicked(opt);
    onStats(applyResult(stats, deck.id, q.card, opt.correct));
    if (opt.correct) setRight(r => r + 1);
  }

  function next() {
    if (last) { onExit({ right, total: rounds.length }); return; }
    setPicked(null);
    setI(n => n + 1);
  }

  const optionClass = opt => {
    if (!answered) return 'deck-opt';
    if (opt.correct) return 'deck-opt right';
    return 'deck-opt' + (opt === picked ? ' wrong' : ' dim');
  };

  return (
    <div className="study">
      <div className="study-bar">
        <span>{i + 1}/{rounds.length}</span>
        <span className="study-mid">{deck.name}</span>
        <span>{right} richtig</span>
      </div>
      <div className="progress"><span style={{ width: `${(i / rounds.length) * 100}%` }} /></div>

      <div className="quiz-prompt deck-quiz-prompt">
        <span className="quiz-kind">Was passt?</span>
        <p className="deck-prompt-text">{q.prompt}</p>
      </div>

      <div className="deck-options">
        {q.options.map((opt, n) => (
          <button key={opt.key} type="button" className={optionClass(opt)}
            disabled={answered} onClick={() => pick(opt)}>
            <span className="deck-opt-n">{n + 1}</span>{opt.text}
          </button>
        ))}
      </div>

      {answered && (
        <>
          <div className={'answer-note ' + (picked.correct ? 'right' : 'wrong')}>
            <div className="an-head">
              <span className={'verdict ' + (picked.correct ? 'right' : 'wrong')}>
                {picked.correct ? 'Richtig' : 'Daneben'}
              </span>
            </div>
            <p className="an-answer">{q.answer}</p>
            <p className="an-def"><b>{q.card.front}</b></p>
          </div>
          <button className="btn primary wide" onClick={next}>
            {last ? 'Ergebnis' : 'Weiter'}
          </button>
        </>
      )}
    </div>
  );
}
