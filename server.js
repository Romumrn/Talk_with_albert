require('dotenv').config();

const express = require('express');
const multer  = require('multer');
const fetch   = require('node-fetch');
const FormData = require('form-data');
const path    = require('path');
const { Readable } = require('stream');

const app    = express();
const upload = multer({ storage: multer.memoryStorage() });
const PORT   = process.env.PORT || 3000;
const ALBERT = 'https://albert.api.etalab.gouv.fr';

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Expose au front si la clé est définie dans .env
app.get('/api/config', (req, res) => {
  res.json({ hasEnvKey: !!process.env.ALBERT_API_KEY });
});

function resolveKey(req) {
  return process.env.ALBERT_API_KEY || ''; // UNIQUEMENT depuis .env
}

function resolveKey(req) {
  const key = process.env.ALBERT_API_KEY || '';
  console.log('Clé utilisée (début/fin):', `"${key.substring(0,8)}...${key.slice(-4)}"`);
  console.log('Longueur clé:', key.length);
  return key;
}

// ── Transcription audio (format CORRECT pour Albert) ──────────
// ── Transcription audio (format CORRECT selon doc Albert) ──────────
app.post('/api/transcribe', upload.single('file'), async (req, res) => {
  const apiKey = resolveKey(req);
  if (!apiKey) {
    return res.status(401).json({ error: 'Clé API manquante dans .env' });
  }
  if (!req.file) {
    return res.status(400).json({ error: 'Fichier audio manquant' });
  }

  try {
    // Vérifier l'extension du fichier
    const originalName = req.file.originalname || '';
    const isWav = originalName.endsWith('.wav');
    const isMp3 = originalName.endsWith('.mp3');
    
    if (!isWav && !isMp3) {
      console.error('Format non supporté:', req.file.mimetype, originalName);
      return res.status(400).json({ 
        error: 'Format audio non supporté. Utilisez WAV ou MP3 uniquement.' 
      });
    }

    console.log('Fichier reçu:', {
      size: req.file.size,
      mimetype: req.file.mimetype,
      filename: originalName,
      format: isWav ? 'WAV' : 'MP3'
    });

    const form = new FormData();
    form.append('file', req.file.buffer, {
      filename: originalName, // Garder l'extension d'origine
      contentType: isWav ? 'audio/wav' : 'audio/mpeg',
      knownLength: req.file.size
    });
    
    // Selon la doc, il faut appeler /v1/models pour lister les modèles
    // Mais essayez d'abord avec un nom générique
    form.append('model', 'openai/whisper-large-v3'); 
    form.append('language', 'fr');
    form.append('response_format', 'json');

    const response = await fetch(`${ALBERT}/v1/audio/transcriptions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        ...form.getHeaders()
      },
      body: form
    });

    const responseText = await response.text();
    console.log('Réponse Albert:', response.status, responseText.substring(0, 200));

    if (!response.ok) {
      return res.status(response.status).json({ 
        error: `API Albert: ${response.status} - ${responseText}` 
      });
    }

    let data;
    try {
      data = JSON.parse(responseText);
    } catch (e) {
      return res.json({ text: responseText.trim() });
    }

    // Return text as-is since it comes from transcription service
    // Frontend should handle markdown rendering if needed
    res.json({ text: data.text || '' });

  } catch (err) {
    console.error('Erreur transcription:', err);
    res.status(500).json({ error: err.message });
  }
}); 

// ── Chat completion ────────────────────────────
app.post('/api/chat', async (req, res) => {
  const apiKey = resolveKey(req);
  if (!apiKey) {
    return res.status(401).json({ error: 'Clé API manquante dans .env' });
  }

  try {
    const response = await fetch(`${ALBERT}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ...req.body, stream: true }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      return res.status(response.status).json(err);
    }

    // Set appropriate headers for markdown content
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('X-Accel-Buffering', 'no');
    
    // Forward the response directly to client
    response.body.pipe(res);

  } catch (err) {
    console.error('[chat]', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`\n  Albert Chat lancé sur http://localhost:${PORT}\n`);
  console.log(`  Clé API: ${process.env.ALBERT_API_KEY ? '✓ présente' : '✗ manquante'}`);
});

// Lister les modèles disponibles
app.get('/api/audio-models', async (req, res) => {
  const apiKey = resolveKey(req);
  if (!apiKey) return res.status(401).json({ error: 'Clé manquante' });
  
  try {
    const response = await fetch(`${ALBERT}/v1/models`, {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    });
    const data = await response.json();
    // Filtrer les modèles de reconnaissance vocale
    const audioModels = data.data?.filter(m => 
      m.id.includes('whisper') || 
      m.id.includes('Whisper') ||
      m.id.includes('speech') ||
      m.type === 'automatic-speech-recognition'
    );
    console.log('Modèles audio disponibles:', audioModels?.map(m => ({ id: m.id, type: m.type })));
    res.json({ audioModels });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
