import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { ForbiddenError, UnauthorizedError } from "@/lib/auth";
import { ImportError, ValidationError, WorkflowError } from "@/lib/errors";

export function successResponse<T>(
  data: T,
  init?: { status?: number; meta?: Record<string, unknown> | null }
) {
  return NextResponse.json(
    {
      data,
      error: null,
      meta: init?.meta ?? null
    },
    {
      status: init?.status ?? 200
    }
  );
}

export function errorResponse(
  code: string,
  message: string,
  status = 500
) {
  return NextResponse.json(
    {
      data: null,
      error: { code, message },
      meta: null
    },
    { status }
  );
}

interface ErrorContext {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

function getValidationStatus(error: ValidationError) {
  if (error.code.endsWith("_NOT_FOUND")) {
    return 404;
  }

  return 400;
}

function getWorkflowStatus(error: WorkflowError) {
  if (error.code === "ACTIVE_ASSIGNMENT_EXISTS") {
    return 409;
  }

  if (error.code === "INVALID_STATUS_TRANSITION") {
    return 422;
  }

  return 422;
}

function logServerError(error: unknown, context: ErrorContext) {
  console.error("[API_ERROR]", {
    code: context.code,
    message: context.message,
    details: context.details,
    error
  });
}

export function handleApiError(error: unknown, context: ErrorContext) {
  if (error instanceof UnauthorizedError) {
    return errorResponse(error.code, error.message, 401);
  }

  if (error instanceof ForbiddenError) {
    return errorResponse(error.code, error.message, 403);
  }

  if (error instanceof ValidationError) {
    return errorResponse(error.code, error.message, getValidationStatus(error));
  }

  if (error instanceof WorkflowError) {
    return errorResponse(error.code, error.message, getWorkflowStatus(error));
  }

  if (error instanceof ImportError) {
    return errorResponse(
      error.code,
      error.message,
      error.code === "DUPLICATE_WORKBOOK_IMPORT" ? 409 : 400
    );
  }

  if (error instanceof ZodError) {
    return errorResponse(
      "INVALID_REQUEST",
      error.issues[0]?.message ?? "Invalid request payload",
      400
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    logServerError(error, context);

    if (error.code === "P2002") {
      return errorResponse("CONFLICT", "A record with the same unique value already exists.", 409);
    }

    if (error.code === "P2025") {
      return errorResponse("NOT_FOUND", "The requested record could not be found.", 404);
    }

    if (error.code === "P2003") {
      return errorResponse("CONSTRAINT_VIOLATION", "This operation is blocked by related data.", 409);
    }

    return errorResponse(context.code, context.message, 500);
  }

  if (error instanceof Prisma.PrismaClientValidationError) {
    return errorResponse("INVALID_REQUEST", "Invalid data provided for this operation.", 400);
  }

  logServerError(error, context);
  return errorResponse(context.code, context.message, 500);
}
