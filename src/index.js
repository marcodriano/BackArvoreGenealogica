import mongoose from 'mongoose';
import { createApp } from './app.js';
import { env } from './config/env.js';

try {
  await mongoose.connect(env.mongoUri);
  console.log('Conectado ao MongoDB');
} catch (error) {
  console.error('Não foi possível conectar ao MongoDB:', error.message);
  process.exit(1);
}

const server = createApp().listen(env.port, () => {
  console.log(`Servidor rodando na porta ${env.port}`);
});

// Encerra as conexões abertas antes de sair (o Render envia SIGTERM a cada deploy).
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  });
}
