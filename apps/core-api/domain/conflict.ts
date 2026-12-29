/** A write was rejected because the persisted state changed after it was read. */
export class ConflictError extends Error {
  constructor(message = "Данные изменились. Обновите страницу.") {
    super(message);
    this.name = "ConflictError";
  }
}
