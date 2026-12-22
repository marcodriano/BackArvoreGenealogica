/** Erro esperado, com mensagem que pode ser mostrada a quem usa a aplicação. */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
