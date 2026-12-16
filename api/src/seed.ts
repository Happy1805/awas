
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const p = new PrismaClient();

async function main() {
  // 1. Super Admin
  await p.user.upsert({
    where: {
      email: "super@awasconnect.in",
    },
    update: {},
    create: {
      email: "super@awasconnect.in",
      name: "Super Admin",
      role: "SUPER_ADMIN",
      password: await bcrypt.hash("Admin@12345", 10),
    },
  });

  // 2. Default Tenant
  const t = await p.tenant.upsert({
    where: {
      id: 1,
    },
    update: {},
    create: {
      name: "Sunrise Apartments",
    },
  });

  // 3. Update tenant subscription
  await p.tenant.updateMany({
    where: {
      id: 1,
      planUntil: {
        lt: new Date(),
      },
    },
    data: {
      plan: "PRO",
      planUntil: new Date(Date.now() + 365 * 864e5),
    },
  });

  // 4. Set tenant join code
  await p.tenant.updateMany({
    where: {
      id: 1,
      joinCode: null,
    },
    data: {
      joinCode: "SUNRISE1",
    },
  });

  // 5. Common demo password
  const hashedPassword = await bcrypt.hash("Demo@12345", 10);

  // 6. Guard
  await p.user.upsert({
    where: {
      email: "guard@sunrise.in",
    },
    update: {},
    create: {
      email: "guard@sunrise.in",
      name: "Raju",
      role: "GUARD",
      password: hashedPassword,
      tenantId: t.id,
    },
  });

  // 7. Society Admin
  await p.user.upsert({
    where: {
      email: "admin@sunrise.in",
    },
    update: {},
    create: {
      email: "admin@sunrise.in",
      name: "Mr Sharma",
      role: "ADMIN",
      password: hashedPassword,
      tenantId: t.id,
    },
  });

  // 8. Facility Manager
  await p.user.upsert({
    where: {
      email: "facility@sunrise.in",
    },
    update: {},
    create: {
      email: "facility@sunrise.in",
      name: "Facility Manager",
      role: "FACILITY",
      password: hashedPassword,
      tenantId: t.id,
    },
  });

  // 9. Accountant
  await p.user.upsert({
    where: {
      email: "accounts@sunrise.in",
    },
    update: {},
    create: {
      email: "accounts@sunrise.in",
      name: "Accountant",
      role: "ACCOUNTANT",
      password: hashedPassword,
      tenantId: t.id,
    },
  });

  // 10. Resident
  await p.user.upsert({
    where: {
      email: "priya@sunrise.in",
    },
    update: {},
    create: {
      email: "priya@sunrise.in",
      name: "Priya",
      role: "RESIDENT",
      password: hashedPassword,
      tenantId: t.id,
      flat: "A-101",
    },
  });

  // 11. Home SEO Settings
  await p.seoSetting.upsert({
    where: {
      page: "home",
    },
    update: {},
    create: {
      page: "home",
      title: "AwasConnect | Smart Apartment Management",
      description:
        "Visitors, bills, complaints and notices for your society in one app.",
      keywords:
        "apartment management, society app, visitor management",
      jsonLd: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "AwasConnect",
        applicationCategory: "BusinessApplication",
      }),
    },
  });

  // 12. Login SEO Settings
  await p.seoSetting.upsert({
    where: {
      page: "login",
    },
    update: {},
    create: {
      page: "login",
      title: "Log in | AwasConnect",
      description:
        "Log in to AwasConnect as a resident, guard, accountant, facility manager or society admin.",
      keywords: "awasconnect login",
      jsonLd: "{}",
    },
  });

  console.log("AwasConnect seed completed successfully!");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await p.$disconnect();
  });
