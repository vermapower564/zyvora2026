import { PrismaClient, Role, SellerStatus } from '@prisma/client';
import { hashPassword } from '../lib/auth';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Zyvora Database...');

  // 1. Seed Categories
  const electronics = await prisma.category.upsert({
    where: { slug: 'electronics' },
    update: {},
    create: {
      id: 'cat_1',
      name: 'Electronics & Audio',
      slug: 'electronics',
      description: 'High performance audio gear, smart gadgets, laptops, and wearable electronics.',
      imageUrl: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800',
    },
  });

  const fashion = await prisma.category.upsert({
    where: { slug: 'fashion' },
    update: {},
    create: {
      id: 'cat_2',
      name: 'Luxury Fashion',
      slug: 'fashion',
      description: 'Tailored luxury streetwear, designer watches, sneakers, and minimalist leather goods.',
      imageUrl: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800',
    },
  });

  const homeWorkspace = await prisma.category.upsert({
    where: { slug: 'home-workspace' },
    update: {},
    create: {
      id: 'cat_3',
      name: 'Home & Workspaces',
      slug: 'home-workspace',
      description: 'Ergonomic furniture, ambient desk lamps, and minimalist home decor.',
      imageUrl: 'https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=800',
    },
  });

  // 2. Seed Core Accounts (Admin, Seller, Customer) with scrypt hashed passwords
  await prisma.user.upsert({
    where: { email: 'admin@zyvora.com' },
    update: {},
    create: {
      id: 'usr_admin_1',
      email: 'admin@zyvora.com',
      name: 'Roushan Verma (Admin)',
      phone: '+919999900001',
      password: hashPassword('admin123'),
      role: Role.SUPER_ADMIN,
      emailVerifiedAt: new Date(),
      phoneVerifiedAt: new Date(),
    },
  });

  const sellerUser = await prisma.user.upsert({
    where: { email: 'vendor@aurasound.com' },
    update: {},
    create: {
      id: 'usr_seller_1',
      email: 'vendor@aurasound.com',
      name: 'Vikramaditya Rao',
      phone: '+919988776655',
      password: hashPassword('vendor123'),
      role: Role.SELLER,
      emailVerifiedAt: new Date(),
      phoneVerifiedAt: new Date(),
    },
  });

  await prisma.user.upsert({
    where: { email: 'customer@zyvora.com' },
    update: {},
    create: {
      id: 'usr_demo_customer_1',
      email: 'customer@zyvora.com',
      name: 'Roushan Kumar',
      phone: '+919876543210',
      password: hashPassword('password123'),
      role: Role.CUSTOMER,
      emailVerifiedAt: new Date(),
      phoneVerifiedAt: new Date(),
    },
  });

  // 3. Seed Seller Profile
  const sellerProfile = await prisma.sellerProfile.upsert({
    where: { slug: 'aura-sound-labs' },
    update: {},
    create: {
      id: 'sel_tech',
      userId: sellerUser.id,
      storeName: 'Aura Sound Labs',
      slug: 'aura-sound-labs',
      description: 'Official flagship store for premium wireless sound equipment, laptops, and smart wearables.',
      logoUrl: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=200',
      bannerUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=1200',
      rating: 4.9,
      totalSales: 1420,
      commissionRate: 0.1,
      status: SellerStatus.VERIFIED,
    },
  });

  // 4. Seed Sample Products (INR pricing)
  await prisma.product.upsert({
    where: { slug: 'zyvora-aura-headphones' },
    update: {},
    create: {
      id: 'prod_1',
      title: 'Zyvora Aura Active Noise-Cancelling Headphones',
      slug: 'zyvora-aura-headphones',
      description: 'Experience ultra-pure sound fidelity with active noise cancellation, custom 40mm titanium drivers, and up to 40 hours of battery life.',
      price: 14999,
      originalPrice: 19999,
      stock: 45,
      categoryId: electronics.id,
      sellerId: sellerProfile.id,
      images: [
        'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800',
        'https://images.unsplash.com/photo-1484704849700-f032a568e944?w=800',
      ],
      attributes: { Color: 'Matte Black', Connectivity: 'Bluetooth 5.3', Battery: '40 Hours' },
      rating: 4.9,
      reviewCount: 128,
      featured: true,
      tags: ['audio', 'wireless', 'headphones'],
    },
  });

  await prisma.product.upsert({
    where: { slug: 'veloce-chronograph-watch' },
    update: {},
    create: {
      id: 'prod_2',
      title: 'Veloce Chronograph Automatic Watch',
      slug: 'veloce-chronograph-watch',
      description: 'Crafted with surgical-grade 316L stainless steel, sapphire crystal glass, and Japanese automatic mechanical movement.',
      price: 24999,
      originalPrice: 32999,
      stock: 12,
      categoryId: fashion.id,
      sellerId: sellerProfile.id,
      images: ['https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800'],
      attributes: { Movement: 'Automatic', 'Water Resistance': '100m', Strap: 'Genuine Leather' },
      rating: 4.8,
      reviewCount: 84,
      featured: true,
      tags: ['watch', 'luxury', 'fashion'],
    },
  });

  await prisma.product.upsert({
    where: { slug: 'ergocraft-minimalist-desk-lamp' },
    update: {},
    create: {
      id: 'prod_3',
      title: 'ErgoCraft Minimalist Desk Lamp',
      slug: 'ergocraft-minimalist-desk-lamp',
      description: 'Anodized aluminum LED desk lamp featuring adjustable color temperature and built-in 15W wireless charging pad.',
      price: 4499,
      originalPrice: 5999,
      stock: 28,
      categoryId: homeWorkspace.id,
      sellerId: sellerProfile.id,
      images: ['https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=800'],
      attributes: { Color: 'Space Gray', Output: '15W Wireless', Material: 'Aluminum' },
      rating: 4.7,
      reviewCount: 42,
      featured: true,
      tags: ['desk', 'lamp', 'workspace'],
    },
  });

  // 5. Seed Coupons
  const futureDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  await prisma.coupon.upsert({
    where: { code: 'WELCOMEZYVORA' },
    update: {},
    create: {
      code: 'WELCOMEZYVORA',
      discountType: 'FIXED',
      discountValue: 200,
      minSpend: 999,
      expiryDate: futureDate,
      active: true,
    },
  });

  await prisma.coupon.upsert({
    where: { code: 'ZYVORA10' },
    update: {},
    create: {
      code: 'ZYVORA10',
      discountType: 'PERCENTAGE',
      discountValue: 10,
      minSpend: 500,
      expiryDate: futureDate,
      active: true,
    },
  });

  await prisma.coupon.upsert({
    where: { code: 'SUPER20' },
    update: {},
    create: {
      code: 'SUPER20',
      discountType: 'PERCENTAGE',
      discountValue: 20,
      minSpend: 2000,
      expiryDate: futureDate,
      active: true,
    },
  });

  console.log('Seed finished successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
