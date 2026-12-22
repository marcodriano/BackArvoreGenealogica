import { HttpError } from '../utils/HttpError.js';

export function notFound(req, res) {
  res.status(404).json({ message: 'Rota não encontrada.' });
}

// O Express reconhece um tratador de erros pelos quatro parâmetros.
export function errorHandler(error, req, res, _next) {
  if (error instanceof HttpError) {
    return res.status(error.status).json({ message: error.message });
  }
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'O corpo da requisição não é um JSON válido.' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ message: 'A requisição é grande demais.' });
  }

  // Detalhes internos ficam no log, nunca na resposta.
  console.error(error);
  return res.status(500).json({ message: 'Erro interno. Tente novamente em instantes.' });
}
