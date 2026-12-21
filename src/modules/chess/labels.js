// modules/chess/labels.js — German display names shared by the trainer, the
// library and the progress view, so a motif or a band reads the same everywhere.
export const MOTIF = {
  mateIn1: 'Matt in 1', mateIn2: 'Matt in 2', mateIn3: 'Matt in 3', fork: 'Gabel',
  pin: 'Fesselung', skewer: 'Spieß', hangingPiece: 'Hängende Figur',
  discoveredAttack: 'Abzug', doubleCheck: 'Doppelschach', backRankMate: 'Grundreihenmatt',
  deflection: 'Ablenkung', sacrifice: 'Opfer', trappedPiece: 'Gefangene Figur',
  interference: 'Unterbrechung', clearance: 'Räumung', attraction: 'Hinlenkung',
  xRayAttack: 'Röntgenangriff', smotheredMate: 'Ersticktes Matt', promotion: 'Umwandlung',
  intermezzo: 'Zwischenzug', capturingDefender: 'Verteidiger schlagen'
};

export const BAND = { easy: 'leicht', medium: 'mittel', hard: 'schwer' };

export function motifLabel(id) { return MOTIF[id] || 'Taktik'; }
