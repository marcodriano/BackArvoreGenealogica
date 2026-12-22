import 'dotenv/config';

const DEFAULT_ORIGINS = [
  'https://front-arvore-genealogica.vercel.app',
  'http://localhost:5173',
  'http://localhost:4173',
];

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Variável de ambiente obrigatória ausente: ${name}. Veja o arquivo .env.example.`);
  }
  return value;
}

const jwtSecret = required('JWT_SECRET');
if (jwtSecret.length < 32) {
  console.warn('Aviso: JWT_SECRET tem menos de 32 caracteres. Use um valor longo e aleatório.');
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: required('MONGODB_URI'),
  jwtSecret,
  corsOrigins: process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
    : DEFAULT_ORIGINS,
  isTest: process.env.NODE_ENV === 'test',
};
