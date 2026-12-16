import { createApp } from './app';
import { config } from './config';
import { closeDatabase } from './db';

const app = await createApp();

const server = app.listen(config.port, () => {
  console.log(`\n  Portfolio EMJ — BIG 2027`);
  console.log(`  ➜ Site / API : http://localhost:${config.port}`);
  console.log(`  ➜ Admin      : http://localhost:${config.port}/admin`);
  console.log(`  ➜ Base       : ${config.isRemoteDb ? 'Turso (base distante)' : config.dbPath}`);
  if (config.adminPassword === 'Big2027!Enock') {
    console.log('  ⚠ Mot de passe admin par défaut actif : changez-le dans Réglages après la première connexion.\n');
  }
});

function shutdown(): void {
  server.close(() => {
    closeDatabase();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);