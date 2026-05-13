import { hash } from "bcryptjs";
import {
  AccessoryType,
  AuditAction,
  AuditEntityType,
  ClientType,
  DispositionType,
  RepairStatus,
  VendorType,
  type Prisma,
  type PrismaClient
} from "@prisma/client";

export const BOOTSTRAP_ADMIN_PASSWORD = "Admin@12345";
export const DEMO_PASSWORD = "Demo@12345";
export const DEMO_SOURCE = "DEMO_SEED";
export const DEMO_NOTE = "[DEMO SEED]";

export const roles = [
  {
    code: "SUPER_ADMIN",
    name: "Super Admin",
    description: "Full access across all clients and system settings."
  },
  {
    code: "IT_ADMIN",
    name: "IT Admin",
    description: "Full asset lifecycle administration and import access."
  },
  {
    code: "ASSET_MANAGER",
    name: "Asset Manager",
    description: "Handles assignment, returns, repairs, and dispositions."
  },
  {
    code: "HR_VIEWER",
    name: "HR Viewer",
    description: "Read-only access to employees and assignment data."
  },
  {
    code: "FINANCE_VIEWER",
    name: "Finance Viewer",
    description: "Read-only access to invoices and asset financials."
  },
  {
    code: "EMPLOYEE",
    name: "Employee",
    description: "Can view only their own assigned assets."
  },
  {
    code: "COORDINATOR",
    name: "Coordinator",
    description: "Handles assignment, returns, and handovers."
  },
  {
    code: "CLIENT_MANAGER",
    name: "Client Manager",
    description: "Read access for client-scoped fleet data."
  },
  {
    code: "FINANCE",
    name: "Finance",
    description: "Manages invoice and payment information."
  },
  {
    code: "REPAIR_PARTNER",
    name: "Repair Partner",
    description: "Updates repair jobs for external vendors."
  }
];

export const clients = [
  { code: "AMD_OFFICE", name: "AMD Office", type: ClientType.INTERNAL },
  { code: "TESSELL", name: "Tessell", type: ClientType.CLIENT },
  { code: "JUPITOR", name: "Jupitor", type: ClientType.CLIENT },
  { code: "KINECTIVE", name: "Kinective", type: ClientType.CLIENT },
  { code: "ALTER_DOMAS", name: "Alter Domas", type: ClientType.CLIENT },
  { code: "OS_TEAM", name: "OS Team", type: ClientType.INTERNAL },
  { code: "ZEN", name: "Zen Computers", type: ClientType.PARTNER }
];

export const departmentCodes = [
  "TAG",
  "CNS",
  "DSO",
  "PMO",
  "CIA",
  "G",
  "MLOps",
  "ADM",
  "HR",
  "B",
  "N-365",
  "NOC",
  "CE",
  "CIE",
  "Sales",
  "TECH",
  "COps",
  "DA",
  "NS",
  "PE",
  "DMA",
  "APE",
  "AM",
  "ML",
  "CPE",
  "CA",
  "DIR",
  "CLOUD",
  "DOps",
  "DWS",
  "N&S",
  "AME",
  "NSD",
  "AMD",
  "DAM",
  "NCS",
  "AI",
  "DE",
  "S"
];

export const baseLocations = [
  { code: "PUNE", city: "Pune", region: "Maharashtra", country: "India" },
  { code: "BANGALORE", city: "Bangalore", region: "Karnataka", country: "India" },
  { code: "MUMBAI", city: "Mumbai", region: "Maharashtra", country: "India" },
  { code: "CANADA", city: "Toronto", region: "Ontario", country: "Canada" },
  { code: "USA", city: "Austin", region: "Texas", country: "United States" },
  { code: "DUBAI", city: "Dubai", region: "Dubai", country: "United Arab Emirates" },
  { code: "SINGAPORE", city: "Singapore", region: "Singapore", country: "Singapore" }
];

export const demoUsers = [
  {
    roleCode: "SUPER_ADMIN",
    employeeCode: "AMD-ADM-9001",
    name: "Aisha Patel",
    email: "aisha.patel@itam.local",
    clientCode: "AMD_OFFICE",
    departmentCode: "DIR",
    locationCode: "PUNE"
  },
  {
    roleCode: "IT_ADMIN",
    employeeCode: "AMD-IT-4101",
    name: "Rohan Mehta",
    email: "rohan.mehta@itam.local",
    clientCode: "AMD_OFFICE",
    departmentCode: "TECH",
    locationCode: "BANGALORE"
  },
  {
    roleCode: "ASSET_MANAGER",
    employeeCode: "AMD-AM-4102",
    name: "Priya Sharma",
    email: "priya.sharma@itam.local",
    clientCode: "AMD_OFFICE",
    departmentCode: "TAG",
    locationCode: "PUNE"
  },
  {
    roleCode: "HR_VIEWER",
    employeeCode: "TES-HR-5101",
    name: "Kavya Iyer",
    email: "kavya.iyer@itam.local",
    clientCode: "TESSELL",
    departmentCode: "HR",
    locationCode: "BANGALORE"
  },
  {
    roleCode: "FINANCE_VIEWER",
    employeeCode: "TES-FI-5102",
    name: "Neha Gupta",
    email: "neha.gupta@itam.local",
    clientCode: "TESSELL",
    departmentCode: "ADM",
    locationCode: "MUMBAI"
  },
  {
    roleCode: "EMPLOYEE",
    employeeCode: "TES-EMP-5103",
    name: "Arjun Verma",
    email: "arjun.verma@itam.local",
    clientCode: "TESSELL",
    departmentCode: "CE",
    locationCode: "MUMBAI"
  }
] as const;

const demoAssets = [
  {
    key: "amd-manager-assigned",
    lapNo: "L/DEMO-1001",
    laptopId: "DEMO-AMD-1001",
    clientCode: "AMD_OFFICE",
    assetCategory: "STANDARD" as const,
    brand: "Dell",
    model: "Latitude 7440",
    cpu: "Intel Core i7-1365U",
    ram: "16GB",
    hdd: "512GB SSD",
    purchaseYear: "2025",
    warranty: "2028",
    status: "ACTIVE" as const,
    assigneeEmail: "priya.sharma@itam.local",
    departmentCode: "TAG",
    locationCode: "PUNE",
    issueDate: "2026-04-15",
    station: "PUNE",
    accessories: [
      { label: "Dell Backpack", type: AccessoryType.BAG },
      { label: "65W USB-C Charger", type: AccessoryType.CHARGER },
      { label: "Wireless Mouse", type: AccessoryType.MOUSE }
    ]
  },
  {
    key: "tessell-employee-assigned",
    lapNo: "L/DEMO-2001",
    laptopId: "DEMO-TES-2001",
    clientCode: "TESSELL",
    assetCategory: "STANDARD" as const,
    brand: "Lenovo",
    model: "ThinkPad T14",
    cpu: "Intel Core i5-1345U",
    ram: "16GB",
    hdd: "512GB SSD",
    purchaseYear: "2025",
    warranty: "2028",
    status: "ACTIVE" as const,
    assigneeEmail: "arjun.verma@itam.local",
    departmentCode: "CE",
    locationCode: "MUMBAI",
    issueDate: "2026-04-22",
    station: "MUMBAI",
    accessories: [
      { label: "Lenovo Sleeve", type: AccessoryType.BAG },
      { label: "65W Charger", type: AccessoryType.CHARGER }
    ]
  },
  {
    key: "amd-repair",
    lapNo: "L/DEMO-1002",
    laptopId: "DEMO-AMD-1002",
    clientCode: "AMD_OFFICE",
    assetCategory: "STANDARD" as const,
    brand: "HP",
    model: "EliteBook 840 G10",
    cpu: "Intel Core i7-1355U",
    ram: "16GB",
    hdd: "512GB SSD",
    purchaseYear: "2024",
    warranty: "2027",
    status: "AT_REPAIR" as const,
    locationCode: "BANGALORE",
    accessories: [{ label: "HP Charger", type: AccessoryType.CHARGER }],
    repair: {
      sentDate: "2026-05-02",
      issueDesc: "Motherboard diagnostics pending at Zen Computers",
      notes: `${DEMO_NOTE} Repair intake`,
      status: RepairStatus.OPEN,
      estimatedCost: "8500.00"
    }
  },
  {
    key: "tessell-sold",
    lapNo: "O/DEMO-2002",
    laptopId: "DEMO-TES-2002",
    clientCode: "TESSELL",
    assetCategory: "OLD" as const,
    brand: "Dell",
    model: "Latitude 5410",
    cpu: "Intel Core i5-10310U",
    ram: "8GB",
    hdd: "256GB SSD",
    purchaseYear: "2022",
    warranty: "Expired",
    status: "SOLD" as const,
    locationCode: "MUMBAI",
    accessories: [],
    disposition: {
      type: DispositionType.SALE,
      effectiveDate: "2026-04-30",
      buyerName: "Renew Buyback Services",
      amount: "18500.00",
      invoiceNumber: "DEMO-SALE-2002",
      notes: `${DEMO_NOTE} Employee buyback batch`
    },
    invoice: {
      invoiceRef: "INV-DEMO-2002",
      basicAmount: "15677.97",
      gstAmount: "2822.03",
      totalAmount: "18500.00",
      billAmount: "18500.00",
      paidAmount: "18500.00",
      paymentDate: "2026-05-01"
    }
  }
] as const;

export function toDateOnly(value: string) {
  return new Date(`${value}T12:00:00.000Z`);
}

function auditPayload(
  entityType: AuditEntityType,
  entityId: string,
  action: AuditAction,
  notes: string,
  changedBy?: string | null,
  newValue?: Prisma.InputJsonValue
) {
  return {
    entityType,
    entityId,
    action,
    notes,
    changedBy: changedBy ?? null,
    newValue
  };
}

async function ensureAuditLog(
  prisma: PrismaClient,
  data: {
    entityType: AuditEntityType;
    entityId: string;
    action: AuditAction;
    notes: string;
    changedBy?: string | null;
    newValue?: Prisma.InputJsonValue;
  }
) {
  const existing = await prisma.auditLog.findFirst({
    where: {
      entityType: data.entityType,
      entityId: data.entityId,
      action: data.action,
      notes: data.notes
    }
  });

  if (!existing) {
    await prisma.auditLog.create({ data });
  }
}

export async function seedReferenceData(prisma: PrismaClient) {
  for (const role of roles) {
    await prisma.role.upsert({
      where: { code: role.code },
      update: role,
      create: role
    });
  }

  for (const client of clients) {
    await prisma.client.upsert({
      where: { code: client.code },
      update: client,
      create: client
    });
  }

  for (const code of departmentCodes) {
    await prisma.department.upsert({
      where: { code },
      update: { name: code, isDeleted: false, isActive: true },
      create: {
        code,
        name: code
      }
    });
  }

  for (const location of baseLocations) {
    await prisma.location.upsert({
      where: { code: location.code },
      update: location,
      create: location
    });
  }

  await prisma.vendor.upsert({
    where: { code: "ZEN" },
    update: {
      name: "Zen Computers",
      type: VendorType.REPAIR_PARTNER,
      isDeleted: false,
      isActive: true
    },
    create: {
      code: "ZEN",
      name: "Zen Computers",
      type: VendorType.REPAIR_PARTNER
    }
  });

  await prisma.vendor.upsert({
    where: { code: "RENEW_BUYBACK" },
    update: {
      name: "Renew Buyback Services",
      type: VendorType.BUYER,
      isDeleted: false,
      isActive: true
    },
    create: {
      code: "RENEW_BUYBACK",
      name: "Renew Buyback Services",
      type: VendorType.BUYER
    }
  });
}

export async function seedUsersAndEmployees(prisma: PrismaClient) {
  const adminPasswordHash = await hash(BOOTSTRAP_ADMIN_PASSWORD, 12);
  const demoPasswordHash = await hash(DEMO_PASSWORD, 12);

  const superAdminRole = await prisma.role.findUniqueOrThrow({
    where: { code: "SUPER_ADMIN" }
  });

  await prisma.user.upsert({
    where: { email: "admin@itam.local" },
    update: {
      name: "Seed Admin",
      roleId: superAdminRole.id,
      authProvider: "LOCAL",
      passwordHash: adminPasswordHash,
      isActive: true,
      isDeleted: false
    },
    create: {
      name: "Seed Admin",
      email: "admin@itam.local",
      roleId: superAdminRole.id,
      authProvider: "LOCAL",
      passwordHash: adminPasswordHash
    }
  });

  const clientMap = new Map(
    (await prisma.client.findMany()).map((client) => [client.code, client])
  );
  const roleMap = new Map(
    (await prisma.role.findMany()).map((role) => [role.code, role])
  );
  const departmentMap = new Map(
    (await prisma.department.findMany()).map((department) => [department.code, department])
  );
  const locationMap = new Map(
    (await prisma.location.findMany()).map((location) => [location.code, location])
  );

  const demoUserMap = new Map<string, { userId: string; employeeId: string }>();

  for (const demoUser of demoUsers) {
    const client = clientMap.get(demoUser.clientCode);
    const role = roleMap.get(demoUser.roleCode);
    const department = departmentMap.get(demoUser.departmentCode);
    const location = locationMap.get(demoUser.locationCode);

    if (!client || !role || !department || !location) {
      throw new Error(`Missing reference data while seeding ${demoUser.email}`);
    }

    const employee = await prisma.employee.upsert({
      where: { employeeId: demoUser.employeeCode },
      update: {
        name: demoUser.name,
        email: demoUser.email,
        clientId: client.id,
        departmentId: department.id,
        locationId: location.id,
        isActive: true,
        isDeleted: false
      },
      create: {
        employeeId: demoUser.employeeCode,
        name: demoUser.name,
        email: demoUser.email,
        clientId: client.id,
        departmentId: department.id,
        locationId: location.id
      }
    });

    const user = await prisma.user.upsert({
      where: { email: demoUser.email },
      update: {
        name: demoUser.name,
        roleId: role.id,
        employeeId: employee.id,
        authProvider: "LOCAL",
        passwordHash: demoPasswordHash,
        isActive: true,
        isDeleted: false
      },
      create: {
        name: demoUser.name,
        email: demoUser.email,
        roleId: role.id,
        employeeId: employee.id,
        authProvider: "LOCAL",
        passwordHash: demoPasswordHash
      }
    });

    demoUserMap.set(demoUser.email, {
      userId: user.id,
      employeeId: employee.id
    });

    await ensureAuditLog(
      prisma,
      auditPayload(
        "USER",
        user.id,
        "UPDATE",
        `${DEMO_NOTE} Demo user seeded for ${demoUser.roleCode}`,
        user.id,
        {
          email: user.email,
          roleCode: demoUser.roleCode,
          clientCode: demoUser.clientCode
        }
      )
    );
  }

  return demoUserMap;
}

async function syncAccessories(
  prisma: PrismaClient,
  assetId: string,
  accessories: ReadonlyArray<{ label: string; type: AccessoryType }>
) {
  const existing = await prisma.assetAccessory.findMany({
    where: {
      assetId,
      notes: DEMO_NOTE
    }
  });

  for (const accessory of existing) {
    const shouldKeep = accessories.some(
      (candidate) =>
        candidate.label === accessory.label &&
        candidate.type === accessory.type
    );

    if (!shouldKeep && !accessory.isDeleted) {
      await prisma.assetAccessory.update({
        where: { id: accessory.id },
        data: { isDeleted: true }
      });
    }
  }

  for (const accessory of accessories) {
    const match = existing.find(
      (candidate) =>
        candidate.label === accessory.label &&
        candidate.type === accessory.type
    );

    if (match) {
      await prisma.assetAccessory.update({
        where: { id: match.id },
        data: {
          isDeleted: false,
          quantity: 1,
          notes: DEMO_NOTE
        }
      });
      continue;
    }

    await prisma.assetAccessory.create({
      data: {
        assetId,
        label: accessory.label,
        type: accessory.type,
        notes: DEMO_NOTE
      }
    });
  }
}

async function ensureAssignmentTrace(
  prisma: PrismaClient,
  assetId: string,
  employeeId: string,
  departmentId: string,
  locationId: string,
  issueDate: string,
  station: string,
  accessories: ReadonlyArray<{ label: string; type: AccessoryType }>,
  changedBy: string
) {
  const activeAssignment = await prisma.assetAssignment.findFirst({
    where: {
      assetId,
      isActive: true,
      isDeleted: false
    }
  });

  if (activeAssignment && activeAssignment.employeeId !== employeeId) {
    await prisma.assetAssignment.update({
      where: { id: activeAssignment.id },
      data: {
        isActive: false,
        returnDate: toDateOnly(issueDate),
        returnCondition: "GOOD",
        returnNotes: `${DEMO_NOTE} Re-seeded demo assignment`
      }
    });

    await prisma.returnRecord.upsert({
      where: { assignmentId: activeAssignment.id },
      update: {
        returnDate: toDateOnly(issueDate),
        condition: "GOOD",
        notes: `${DEMO_NOTE} Re-seeded demo assignment closure`,
        nextStatus: "READY_DISPATCH",
        createdBy: changedBy
      },
      create: {
        assetId,
        assignmentId: activeAssignment.id,
        locationId,
        returnDate: toDateOnly(issueDate),
        condition: "GOOD",
        notes: `${DEMO_NOTE} Re-seeded demo assignment closure`,
        missingAccessories: [],
        nextStatus: "READY_DISPATCH",
        createdBy: changedBy
      }
    });
  }

  const existingDemoAssignment = await prisma.assetAssignment.findFirst({
    where: {
      assetId,
      employeeId,
      fromSource: DEMO_SOURCE,
      isDeleted: false
    },
    orderBy: {
      createdAt: "asc"
    }
  });

  const assignment = existingDemoAssignment
    ? await prisma.assetAssignment.update({
        where: { id: existingDemoAssignment.id },
        data: {
          employeeId,
          departmentId,
          locationId,
          issueDate: toDateOnly(issueDate),
          returnDate: null,
          station,
          fromSource: DEMO_SOURCE,
          accessoriesSnapshot: accessories.map((item) => item.label),
          isActive: true,
          isDeleted: false,
          returnCondition: null,
          returnNotes: null
        }
      })
    : await prisma.assetAssignment.create({
        data: {
          assetId,
          employeeId,
          departmentId,
          locationId,
          issueDate: toDateOnly(issueDate),
          station,
          fromSource: DEMO_SOURCE,
          accessoriesSnapshot: accessories.map((item) => item.label),
          isActive: true
        }
      });

  await ensureAuditLog(
    prisma,
    auditPayload(
      "ASSIGNMENT",
      assignment.id,
      "ASSIGN",
      `${DEMO_NOTE} Assigned demo asset`,
      changedBy,
      {
        assetId,
        employeeId,
        station
      }
    )
  );

  return assignment;
}

export async function seedDemoAssets(
  prisma: PrismaClient,
  demoUserMap: Map<string, { userId: string; employeeId: string }>
) {
  const clientMap = new Map(
    (await prisma.client.findMany()).map((client) => [client.code, client])
  );
  const departmentMap = new Map(
    (await prisma.department.findMany()).map((department) => [department.code, department])
  );
  const locationMap = new Map(
    (await prisma.location.findMany()).map((location) => [location.code, location])
  );
  const vendorMap = new Map(
    (await prisma.vendor.findMany()).map((vendor) => [vendor.code, vendor])
  );

  const superAdminActor = demoUserMap.get("aisha.patel@itam.local");
  if (!superAdminActor) {
    throw new Error("Missing SUPER_ADMIN demo user mapping");
  }

  for (const demoAsset of demoAssets) {
    const client = clientMap.get(demoAsset.clientCode);
    const location = locationMap.get(demoAsset.locationCode);

    if (!client || !location) {
      throw new Error(`Missing client/location while seeding ${demoAsset.lapNo}`);
    }

    const asset = await prisma.asset.upsert({
      where: { lapNo: demoAsset.lapNo },
      update: {
        laptopId: demoAsset.laptopId,
        clientId: client.id,
        assetCategory: demoAsset.assetCategory,
        brand: demoAsset.brand,
        model: demoAsset.model,
        cpu: demoAsset.cpu,
        ram: demoAsset.ram,
        hdd: demoAsset.hdd,
        purchaseYear: demoAsset.purchaseYear,
        warranty: demoAsset.warranty,
        status: demoAsset.status,
        statusNote: `${DEMO_NOTE} ${demoAsset.key}`,
        fromSource: DEMO_SOURCE,
        sourceChain: [DEMO_SOURCE, demoAsset.clientCode],
        accessories: demoAsset.accessories.map((item) => item.label),
        isDeleted: false
      },
      create: {
        lapNo: demoAsset.lapNo,
        laptopId: demoAsset.laptopId,
        clientId: client.id,
        assetCategory: demoAsset.assetCategory,
        brand: demoAsset.brand,
        model: demoAsset.model,
        cpu: demoAsset.cpu,
        ram: demoAsset.ram,
        hdd: demoAsset.hdd,
        purchaseYear: demoAsset.purchaseYear,
        warranty: demoAsset.warranty,
        status: demoAsset.status,
        statusNote: `${DEMO_NOTE} ${demoAsset.key}`,
        fromSource: DEMO_SOURCE,
        sourceChain: [DEMO_SOURCE, demoAsset.clientCode],
        accessories: demoAsset.accessories.map((item) => item.label)
      }
    });

    await prisma.assetSpecification.upsert({
      where: { assetId: asset.id },
      update: {
        cpu: demoAsset.cpu,
        ram: demoAsset.ram,
        hdd: demoAsset.hdd,
        purchaseYear: demoAsset.purchaseYear,
        warranty: demoAsset.warranty,
        specificationMeta: {
          source: DEMO_SOURCE,
          key: demoAsset.key
        },
        isDeleted: false
      },
      create: {
        assetId: asset.id,
        cpu: demoAsset.cpu,
        ram: demoAsset.ram,
        hdd: demoAsset.hdd,
        purchaseYear: demoAsset.purchaseYear,
        warranty: demoAsset.warranty,
        specificationMeta: {
          source: DEMO_SOURCE,
          key: demoAsset.key
        }
      }
    });

    await syncAccessories(prisma, asset.id, demoAsset.accessories);

    await ensureAuditLog(
      prisma,
      auditPayload(
        "ASSET",
        asset.id,
        "CREATE",
        `${DEMO_NOTE} Seeded ${demoAsset.key}`,
        superAdminActor.userId,
        {
          lapNo: asset.lapNo,
          laptopId: asset.laptopId,
          status: asset.status,
          clientCode: demoAsset.clientCode
        }
      )
    );

    if ("assigneeEmail" in demoAsset) {
      const assignee = demoUserMap.get(demoAsset.assigneeEmail);
      const department = departmentMap.get(demoAsset.departmentCode);

      if (!assignee || !department) {
        throw new Error(`Missing assignee/department while seeding ${demoAsset.lapNo}`);
      }

      await ensureAssignmentTrace(
        prisma,
        asset.id,
        assignee.employeeId,
        department.id,
        location.id,
        demoAsset.issueDate,
        demoAsset.station,
        demoAsset.accessories,
        superAdminActor.userId
      );

      await prisma.asset.update({
        where: { id: asset.id },
        data: {
          status: "ACTIVE",
          statusNote: `${DEMO_NOTE} Assigned to ${demoAsset.assigneeEmail}`
        }
      });
    }

    if ("repair" in demoAsset) {
      const zenVendor = vendorMap.get("ZEN");
      if (!zenVendor) {
        throw new Error("Missing ZEN vendor while seeding repair asset");
      }

      const repair = await prisma.repairJob.findFirst({
        where: {
          assetId: asset.id,
          notes: demoAsset.repair.notes
        }
      });

      const repairRecord = repair
        ? await prisma.repairJob.update({
            where: { id: repair.id },
            data: {
              vendorId: zenVendor.id,
              locationId: location.id,
              issueDesc: demoAsset.repair.issueDesc,
              sentDate: toDateOnly(demoAsset.repair.sentDate),
              status: demoAsset.repair.status,
              estimatedCost: demoAsset.repair.estimatedCost,
              notes: demoAsset.repair.notes,
              isDeleted: false,
              createdBy: superAdminActor.userId
            }
          })
        : await prisma.repairJob.create({
            data: {
              assetId: asset.id,
              vendorId: zenVendor.id,
              locationId: location.id,
              issueDesc: demoAsset.repair.issueDesc,
              sentDate: toDateOnly(demoAsset.repair.sentDate),
              status: demoAsset.repair.status,
              estimatedCost: demoAsset.repair.estimatedCost,
              notes: demoAsset.repair.notes,
              createdBy: superAdminActor.userId
            }
          });

      await ensureAuditLog(
        prisma,
        auditPayload(
          "REPAIR",
          repairRecord.id,
          "REPAIR",
          demoAsset.repair.notes,
          superAdminActor.userId,
          {
            assetId: asset.id,
            status: repairRecord.status
          }
        )
      );
    }

    if ("invoice" in demoAsset) {
      await prisma.invoice.upsert({
        where: { assetId: asset.id },
        update: {
          invoiceRef: demoAsset.invoice.invoiceRef,
          basicAmount: demoAsset.invoice.basicAmount,
          gstAmount: demoAsset.invoice.gstAmount,
          totalAmount: demoAsset.invoice.totalAmount,
          billAmount: demoAsset.invoice.billAmount,
          paidAmount: demoAsset.invoice.paidAmount,
          paymentDate: toDateOnly(demoAsset.invoice.paymentDate),
          isDeleted: false
        },
        create: {
          assetId: asset.id,
          invoiceRef: demoAsset.invoice.invoiceRef,
          basicAmount: demoAsset.invoice.basicAmount,
          gstAmount: demoAsset.invoice.gstAmount,
          totalAmount: demoAsset.invoice.totalAmount,
          billAmount: demoAsset.invoice.billAmount,
          paidAmount: demoAsset.invoice.paidAmount,
          paymentDate: toDateOnly(demoAsset.invoice.paymentDate)
        }
      });
    }

    if ("disposition" in demoAsset) {
      const buyer = vendorMap.get("RENEW_BUYBACK");
      if (!buyer) {
        throw new Error("Missing buyer vendor while seeding disposition asset");
      }

      const disposition = await prisma.dispositionRecord.findFirst({
        where: {
          assetId: asset.id,
          type: demoAsset.disposition.type,
          notes: demoAsset.disposition.notes
        }
      });

      const dispositionRecord = disposition
        ? await prisma.dispositionRecord.update({
            where: { id: disposition.id },
            data: {
              vendorId: buyer.id,
              effectiveDate: toDateOnly(demoAsset.disposition.effectiveDate),
              buyerName: demoAsset.disposition.buyerName,
              amount: demoAsset.disposition.amount,
              invoiceNumber: demoAsset.disposition.invoiceNumber,
              notes: demoAsset.disposition.notes,
              isDeleted: false
            }
          })
        : await prisma.dispositionRecord.create({
            data: {
              assetId: asset.id,
              vendorId: buyer.id,
              type: demoAsset.disposition.type,
              effectiveDate: toDateOnly(demoAsset.disposition.effectiveDate),
              buyerName: demoAsset.disposition.buyerName,
              amount: demoAsset.disposition.amount,
              invoiceNumber: demoAsset.disposition.invoiceNumber,
              notes: demoAsset.disposition.notes
            }
          });

      await ensureAuditLog(
        prisma,
        auditPayload(
          "DISPOSITION",
          dispositionRecord.id,
          "SELL",
          demoAsset.disposition.notes,
          superAdminActor.userId,
          {
            assetId: asset.id,
            buyerName: dispositionRecord.buyerName,
            amount: dispositionRecord.amount?.toString() ?? null
          }
        )
      );
    }
  }
}

export async function seedAllDemoData(prisma: PrismaClient) {
  await seedReferenceData(prisma);
  const demoUserMap = await seedUsersAndEmployees(prisma);
  await seedDemoAssets(prisma, demoUserMap);
}
