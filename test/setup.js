process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'segredo-usado-apenas-nos-testes-automatizados';
process.env.MONGODB_URI = process.env.MONGODB_URI_TEST ?? 'mongodb://127.0.0.1:27017/arvore-genealogica-test';

// Os testes apagam o banco inteiro: nunca aceite um que não seja de teste.
if (!new URL(process.env.MONGODB_URI).pathname.endsWith('-test')) {
  throw new Error('O nome do banco em MONGODB_URI_TEST precisa terminar em "-test".');
}
