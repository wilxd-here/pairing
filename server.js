const express = require('express');
const path = require('path');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const pino = require('pino');

const app = express();
app.use(express.json());

/* 1. Sajikan HTML lu sebagai halaman utama */
app.use(express.static(path.join(__dirname, 'public')));
app.get('/', (_, res) => res.sendFile(path.join(__dirname, 'index.html')));

/* 2. Koneksi WhatsApp */
let sock = null;
async function initSock() {
  const { state, saveCreds } = await useMultiFileAuthState('auth_info');
  sock = makeWASocket({
    auth: state,
    printQRInTerminal: false,
    logger: pino({ level: 'silent' }),
    browser: ['Xaerisoft', 'Chrome', '1.0.0'],
  });
  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', (u) => {
    if (u.connection === 'close') {
      const code = u.lastDisconnect?.error?.output?.statusCode;
      if (code !== DisconnectReason.loggedOut) initSock();
    }
  });
}

/* 3. Endpoint pairing */
app.post('/pair', async (req, res) => {
  const { phone } = req.body;
  if (!/^\d{8,15}$/.test(phone || '')) {
    return res.status(400).json({ ok: false, error: 'Nomor tidak valid. Contoh: 6281234567890' });
  }
  try {
    if (!sock) await initSock();
    const code = await sock.requestPairingCode(phone);
    res.json({ ok: true, code });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

initSock();
app.listen(3000, '0.0.0.0', () => {
  console.log('Buka: http://localhost:3000');
});