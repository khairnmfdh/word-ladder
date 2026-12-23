// logic.js
export const oneLetterApart = (a, b) =>
  a.length === b.length && [...a].filter((c, i) => c !== b[i]).length === 1;

export function nextTurn(room) {
  let i = room.turn;
  do { i = (i + 1) % room.order.length; }
  while (room.players[room.order[i]].lives <= 0);
  room.turn = i;
  room.deadline = 0; // set by the caller
}