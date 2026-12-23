// app.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getDatabase,
  ref,
  onValue,
  set,
  update,
  get,
  runTransaction,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { oneLetterApart, nextTurn } from "./logic.js";

const db = getDatabase(
  initializeApp({
    apiKey: "AIzaSyD9YUzW23Qw2g1chdAS0dXSnk6xmuOEs-A",
    authDomain: "word-ladder-325cf.firebaseapp.com",
    databaseURL: "https://word-ladder-325cf-default-rtdb.asia-southeast1.firebasedatabase.app/",
    projectId: "word-ladder-325cf",
    appId: "1:510854027073:web:e15a0a753074a0e4c873c0",
  }),
);
const $ = (id) => document.getElementById(id);
const words = new Set(
  (await (await fetch("words.txt")).text()).toUpperCase().split(/\s+/),
);
const me = (sessionStorage.id ||= crypto.randomUUID());
let code,
  room,
  offset = 0;
onValue(ref(db, ".info/serverTimeOffset"), (s) => (offset = s.val()));
const now = () => Date.now() + offset;
const player = () => ({ name: $("name").value || "Player", lives: 3 });

let shown = "";

function drawTiles(word) {
  if (word === shown) return; // don't restart the animation every tick
  $("tiles").replaceChildren(
    ...[...word].map((letter, i) => {
      const tile = document.createElement("div");
      tile.className = "tile";
      if (shown && shown[i] !== letter) tile.classList.add("flip");
      tile.textContent = letter;
      return tile;
    }),
  );
  shown = word;
}

function watch() {
  onValue(ref(db, `rooms/${code}`), (s) => {
    room = s.val();
    render();
  });
}

$("create").onclick = async () => {
  code = Math.random().toString(36).slice(2, 7).toUpperCase();
  await set(ref(db, `rooms/${code}`), {
    status: "lobby",
    word: "COLD",
    target: "WARM",
    used: { COLD: true },
    players: { [me]: player() },
  });
  $("code").value = code;
  watch();
};

$("join").onclick = async () => {
  code = $("code").value.trim().toUpperCase();
  const s = await get(ref(db, `rooms/${code}`));
  if (s.val()?.status !== "lobby") return alert("Room not available");
  await update(ref(db, `rooms/${code}/players`), { [me]: player() });
  watch();
};

// A transaction stops two updates from overwriting each other
const change = (fn) =>
  runTransaction(ref(db, `rooms/${code}`), (r) => {
    if (r) fn(r);
    return r;
  });

$("start").onclick = () =>
  change((r) => {
    if (r.status !== "lobby") return;
    Object.assign(r, {
      status: "playing",
      order: Object.keys(r.players),
      turn: 0,
      deadline: now() + 20000,
    });
  });

$("play").onclick = () => {
  const w = $("word").value.trim().toUpperCase();
  if (!room) return;
  if (!words.has(w) || room.used[w] || !oneLetterApart(room.word, w)) {
    $("tiles").classList.remove("shake");
    void $("tiles").offsetWidth; // lets the animation replay
    $("tiles").classList.add("shake");
    return;
  }
  change((r) => {
    if (r.status !== "playing" || r.order[r.turn] !== me || now() > r.deadline)
      return;
    if (!words.has(w) || r.used[w] || !oneLetterApart(r.word, w)) return;
    r.word = w;
    r.used[w] = true;
    if (w === r.target) {
      r.status = "team wins!";
      return;
    }
    nextTurn(r);
    r.deadline = now() + 20000;
  });
  $("word").value = "";
};

setInterval(() => {
  if (room?.status === "playing" && now() > room.deadline)
    change((r) => {
      if (r.status !== "playing" || now() <= r.deadline) return;
      r.players[r.order[r.turn]].lives--;
      const alive = r.order.filter((id) => r.players[id].lives > 0);
      if (alive.length === 0 || (alive.length === 1 && r.order.length > 1)) {
        r.status = alive.length
          ? `${r.players[alive[0]].name} wins!`
          : "game over";
        return;
      }
      nextTurn(r);
      r.deadline = now() + 20000;
    });
  render();
}, 500);

function render() {
  if (!room) return;
  const playing = room.status === "playing";
  $("status").textContent = [
    `${room.word} → ${room.target}   (${room.status})`,
    playing
      ? `${room.players[room.order[room.turn]].name}'s turn, ${Math.max(0, Math.ceil((room.deadline - now()) / 1000))}s`
      : "",
    ...Object.values(room.players).map((p) => `${p.name}: ${p.lives} lives`),
  ].join("\n");
}
