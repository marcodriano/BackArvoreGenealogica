/** O Express 4 não captura erros de funções async; este invólucro os envia ao errorHandler. */
export const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};
