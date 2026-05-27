import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const adminEmail = 'admin@engineer.app';
  const adminPass = 'Admin@1234';

  const existing = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (existing) {
    console.log('admin already exists, skipping seed');
    return;
  }

  const hash = await bcrypt.hash(adminPass, 12);
  const oneYearOut = new Date();
  oneYearOut.setFullYear(oneYearOut.getFullYear() + 1);

  const admin = await prisma.user.create({
    data: {
      email: adminEmail,
      passwordHash: hash,
      name: 'System Admin',
      role: 'ADMIN',
      subscription: {
        create: {
          plan: 'ENTERPRISE',
          expiresAt: oneYearOut,
        },
      },
    },
  });

  // a sample engineer + viewer to make testing easier
  const trialEnd = new Date();
  trialEnd.setDate(trialEnd.getDate() + 14);

  await prisma.user.create({
    data: {
      email: 'engineer@engineer.app',
      passwordHash: await bcrypt.hash('Engineer@1234', 12),
      name: 'Demo Engineer',
      role: 'ENGINEER',
      subscription: {
        create: { plan: 'PROFESSIONAL', expiresAt: oneYearOut },
      },
    },
  });

  await prisma.user.create({
    data: {
      email: 'viewer@engineer.app',
      passwordHash: await bcrypt.hash('Viewer@1234', 12),
      name: 'Demo Viewer',
      role: 'VIEWER',
      subscription: {
        create: { plan: 'FREE_TRIAL', expiresAt: trialEnd },
      },
    },
  });

  console.log('seeded admin:', admin.email);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
