import { PrismaClient } from "@prisma/client";

import {
  demoUsers,
  seedReferenceData,
  seedUsersAndEmployees
} from "../prisma/seed-support";

const prisma = new PrismaClient();

const CONFIRM_ENV_KEY = "CONFIRM_RESET_TEST_DATA";
const RESEED_ENV_KEY = "RESEED_REFERENCE_DATA";
const bootstrapEmails = ["admin@itam.local"];
const demoUserEmails = demoUsers.map((user) => user.email);

function isTrue(value: string | undefined) {
  return value?.trim().toLowerCase() === "true";
}

function assertSafeToRun() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to reset test data while NODE_ENV=production.");
  }

  if (!isTrue(process.env[CONFIRM_ENV_KEY])) {
    throw new Error(
      `Reset blocked. Re-run with ${CONFIRM_ENV_KEY}=true to confirm local test-data cleanup.`
    );
  }
}

async function getPreservedEmployeeIds() {
  const linkedUsers = await prisma.user.findMany({
    where: {
      isDeleted: false,
      employeeId: {
        not: null
      }
    },
    select: {
      employeeId: true
    }
  });

  return linkedUsers
    .map((user) => user.employeeId)
    .filter((employeeId): employeeId is string => Boolean(employeeId));
}

async function collectDeleteCounts(preservedEmployeeIds: string[]) {
  const employeeWhere =
    preservedEmployeeIds.length > 0
      ? {
          id: {
            notIn: preservedEmployeeIds
          }
        }
      : undefined;

  const [
    assets,
    assetSpecifications,
    assignments,
    returns,
    repairs,
    dispositions,
    invoices,
    documents,
    accessories,
    notifications,
    approvalRequests,
    emailLogs,
    auditLogs,
    importRuns,
    employees
  ] = await Promise.all([
    prisma.asset.count(),
    prisma.assetSpecification.count(),
    prisma.assetAssignment.count(),
    prisma.returnRecord.count(),
    prisma.repairJob.count(),
    prisma.dispositionRecord.count(),
    prisma.invoice.count(),
    prisma.document.count(),
    prisma.assetAccessory.count(),
    prisma.notification.count(),
    prisma.approvalRequest.count(),
    prisma.emailLog.count(),
    prisma.auditLog.count(),
    prisma.importRun.count(),
    prisma.employee.count({
      where: employeeWhere
    })
  ]);

  return {
    assets,
    assetSpecifications,
    assignments,
    returns,
    repairs,
    dispositions,
    invoices,
    documents,
    accessories,
    notifications,
    approvalRequests,
    emailLogs,
    auditLogs,
    importRuns,
    employees
  };
}

async function resetOperationalData(preservedEmployeeIds: string[]) {
  await prisma.$transaction(async (tx) => {
    await tx.document.deleteMany();
    await tx.notification.deleteMany();
    await tx.emailLog.deleteMany();
    await tx.approvalRequest.deleteMany();
    await tx.returnRecord.deleteMany();
    await tx.repairJob.deleteMany();
    await tx.dispositionRecord.deleteMany();
    await tx.invoice.deleteMany();
    await tx.assetAccessory.deleteMany();
    await tx.assetSpecification.deleteMany();
    await tx.assetAssignment.deleteMany();
    await tx.auditLog.deleteMany();
    await tx.importRun.deleteMany();
    await tx.asset.deleteMany();

    if (preservedEmployeeIds.length > 0) {
      await tx.employee.deleteMany({
        where: {
          id: {
            notIn: preservedEmployeeIds
          }
        }
      });
    } else {
      await tx.employee.deleteMany();
    }
  });
}

async function main() {
  assertSafeToRun();

  const preservedEmployeeIds = await getPreservedEmployeeIds();
  const counts = await collectDeleteCounts(preservedEmployeeIds);

  console.log("Resetting local test data only.");
  console.log("");
  console.log("Preserved records:");
  console.log(`- roles`);
  console.log(`- users (including ${bootstrapEmails.concat(demoUserEmails).join(", ")})`);
  console.log(`- clients`);
  console.log(`- departments`);
  console.log(`- locations`);
  console.log(`- vendors`);
  console.log(`- employee records linked to existing users: ${preservedEmployeeIds.length}`);
  console.log("");
  console.log("Delete plan:");
  console.table(counts);

  await resetOperationalData(preservedEmployeeIds);

  if (isTrue(process.env[RESEED_ENV_KEY])) {
    console.log("");
    console.log("Re-seeding reference data and login users...");
    await seedReferenceData(prisma);
    await seedUsersAndEmployees(prisma);
  }

  console.log("");
  console.log("Local test-data reset complete.");
}

main()
  .catch((error) => {
    console.error("[RESET_TEST_DATA_FAILED]", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
