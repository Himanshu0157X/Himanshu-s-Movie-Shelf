import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocsFromServer } from 'firebase/firestore';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const env = {};
if (existsSync(resolve(root, '.env'))) {
  for (const raw of readFileSync(resolve(root, '.env'), 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    env[line.slice(0, eq).trim()] = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
  }
}
const pick = (key) => process.env[key] || env[key] || '';

const config = {
  apiKey: pick('VITE_FIREBASE_API_KEY'),
  authDomain: pick('VITE_FIREBASE_AUTH_DOMAIN'),
  projectId: pick('VITE_FIREBASE_PROJECT_ID'),
  storageBucket: pick('VITE_FIREBASE_STORAGE_BUCKET'),
  messagingSenderId: pick('VITE_FIREBASE_MESSAGING_SENDER_ID'),
  appId: pick('VITE_FIREBASE_APP_ID'),
};
if (!config.apiKey || !config.projectId || !config.appId) {
  console.warn('[sync] VITE_FIREBASE_* values missing — keeping existing movies.json.');
  process.exit(0);
}

let movies = [];
const run = async () => {
  const db = getFirestore(initializeApp(config));
  const snap = await getDocsFromServer(collection(db, 'movies'));
  movies = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
};
try {
  await Promise.race([
    run(),
    new Promise((_, reject) => setTimeout(() => reject(new Error('timed out after 20s')), 20000)),
  ]);
} catch (e) {
  console.warn(`[sync] Could not fetch movies (${e?.code || ''} ${e?.message || e}) — keeping existing movies.json.`);
  process.exit(0);
}

writeFileSync(
  resolve(root, 'src/data/movies.json'),
  JSON.stringify({ updatedAt: new Date().toISOString(), count: movies.length, movies }, null, 2) + '\n'
);
console.log(`[sync] ✔ saved ${movies.length} published movies to src/data/movies.json`);
process.exit(0);