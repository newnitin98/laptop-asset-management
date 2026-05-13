import { db } from "@/lib/db";
import { buildAuditLogEntry } from "@/lib/audit";
import {
  departmentSchema,
  locationSchema,
  vendorSchema
} from "@/lib/validators/reference";

export async function listClients() {
  return db.client.findMany({
    orderBy: { name: "asc" }
  });
}

export async function listDepartments() {
  return db.department.findMany({
    orderBy: { code: "asc" }
  });
}

export async function createDepartment(input: unknown, changedBy?: string | null) {
  const data = departmentSchema.parse(input);

  return db.$transaction(async (tx) => {
    const department = await tx.department.create({ data });
    await tx.auditLog.create({
      data: buildAuditLogEntry("DEPARTMENT", department.id, "CREATE", {
        changedBy,
        newValue: department
      })
    });
    return department;
  });
}

export async function listLocations() {
  return db.location.findMany({
    orderBy: { city: "asc" }
  });
}

export async function createLocation(input: unknown, changedBy?: string | null) {
  const data = locationSchema.parse(input);

  return db.$transaction(async (tx) => {
    const location = await tx.location.create({ data });
    await tx.auditLog.create({
      data: buildAuditLogEntry("LOCATION", location.id, "CREATE", {
        changedBy,
        newValue: location
      })
    });
    return location;
  });
}

export async function listVendors() {
  return db.vendor.findMany({
    orderBy: { name: "asc" }
  });
}

export async function createVendor(input: unknown, changedBy?: string | null) {
  const data = vendorSchema.parse(input);

  return db.$transaction(async (tx) => {
    const vendor = await tx.vendor.create({ data });
    await tx.auditLog.create({
      data: buildAuditLogEntry("VENDOR", vendor.id, "CREATE", {
        changedBy,
        newValue: vendor
      })
    });
    return vendor;
  });
}
