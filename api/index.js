// Entrée serverless Vercel. Le bundle est généré par `npm run build` (tsup) afin d'éviter
// les imports TypeScript extensionless que le runtime Node ESM de Vercel ne sait pas résoudre.
export { default } from '../dist-server/vercel.js';