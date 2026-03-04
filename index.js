const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

const PORT = 3000;

app.use(cors());
app.use(bodyParser.json());

// ✅ Middleware global pour forcer UTF-8
app.use((req, res, next) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  next();
});

// --- Charger les données depuis data.json ---
function loadData() {
  try {
    const raw = fs.readFileSync('data.json', 'utf8'); // lecture en UTF-8
    return JSON.parse(raw);
  } catch (e) {
    return { termes: [], feedbacks: [] };
  }
}

function saveData() {
  fs.writeFileSync('data.json', JSON.stringify({ termes, feedbacks }, null, 2), 'utf8');
}

// --- Variables globales ---
let { termes, feedbacks } = loadData();

// --- Route racine ---
app.get('/', (req, res) => {
  res.send('API Glossaire Télécom en ligne ✅');
});

// --- Feedbacks ---
app.post('/feedbacks', (req, res) => {
  const { terme, commentaire } = req.body;
  if (!terme || !commentaire) {
    return res.status(400).json({ error: "Terme et commentaire requis" });
  }

  const id = feedbacks.length > 0 ? feedbacks[feedbacks.length - 1].id + 1 : 1;
  const feedback = { id, terme, commentaire, date: new Date().toISOString() };
  feedbacks.push(feedback);
  saveData();
  io.emit("feedbacksUpdated", feedbacks);

  // ✅ Retourne un code 201 pour création
  res.status(201).json({ success: true, feedback });
});

app.get('/feedbacks', (req, res) => {
  res.json(feedbacks);
});

app.delete('/feedbacks/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const index = feedbacks.findIndex(f => f.id === id);
  if (index === -1) return res.status(404).json({ error: "Feedback non trouvé" });

  const deleted = feedbacks.splice(index, 1);
  saveData();
  io.emit("feedbacksUpdated", feedbacks);
  res.json({ success: true, deleted });
});

// --- Termes ---
app.get('/termes', (req, res) => {
  res.json(termes);
});

app.post('/termes', (req, res) => {
  const { nom, definition, categorie, exemple } = req.body;
  if (!nom || !definition) {
    return res.status(400).json({ error: "Nom et définition requis" });
  }

  const id = termes.length > 0 ? termes[termes.length - 1].id + 1 : 1;
  const terme = { id, nom, definition, categorie, exemple, favori: false };

  termes.push(terme);
  saveData();
  io.emit("termesUpdated", termes);
  res.status(201).json({ success: true, terme });
});

app.put('/termes/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const index = termes.findIndex(t => t.id === id);
  if (index === -1) return res.status(404).json({ error: "Terme non trouvé" });

  termes[index] = { ...termes[index], ...req.body, id };
  saveData();
  io.emit("termesUpdated", termes);
  res.json({ success: true, terme: termes[index] });
});

app.delete('/termes/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const index = termes.findIndex(t => t.id === id);
  if (index === -1) return res.status(404).json({ error: "Terme non trouvé" });

  const deleted = termes.splice(index, 1);

  // ⚠️ Recalculer les IDs
  termes = termes.map((t, i) => ({ ...t, id: i + 1 }));

  saveData();
  io.emit("termesUpdated", termes);
  res.json({ success: true, deleted });
});

// --- Favoris ---
app.get('/favoris', (req, res) => {
  const favoris = termes.filter(t => t.favori === true);
  res.json(favoris);
});

app.put('/termes/:id/favori', (req, res) => {
  const id = parseInt(req.params.id);
  const index = termes.findIndex(t => t.id === id);
  if (index === -1) return res.status(404).json({ error: "Terme non trouvé" });

  termes[index].favori = req.body.favori === true;
  saveData();
  io.emit("termesUpdated", termes);
  res.json({ success: true, terme: termes[index] });
});

// --- WebSocket ---
io.on("connection", (socket) => {
  console.log("🔌 Nouvel utilisateur connecté");
  socket.emit("termesUpdated", termes);
  socket.emit("feedbacksUpdated", feedbacks);
});

// --- Lancement serveur ---
server.listen(PORT, () => {
  console.log(`🚀 Serveur backend temps réel sur http://localhost:${PORT}`);
});