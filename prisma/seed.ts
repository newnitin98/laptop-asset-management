import { PrismaClient } from "@prisma/client";

import { seedAllDemoData } from "./seed-support";

const prisma = new PrismaClient();

async function main() {
  await seedAllDemoData(prisma);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
