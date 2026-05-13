export class WorkflowError extends Error {
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = "WorkflowError";
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends Error {
  readonly code: string;

  constructor(message: string, code = "VALIDATION_ERROR") {
    super(message);
    this.name = "ValidationError";
    this.code = code;
  }
}

export class ImportError extends Error {
  readonly code: string;

  constructor(message: string, code = "IMPORT_ERROR") {
    super(message);
    this.name = "ImportError";
    this.code = code;
  }
}
