import { prisma } from '../lib/prisma';
import { Address } from '../types/user';

export class CustomerService {
  private static addresses: Address[] = [
    {
      id: 'addr_1',
      userId: 'usr_demo_customer_1',
      fullName: 'Roushan Kumar',
      street: '42 Connaught Place, Block B',
      city: 'New Delhi',
      state: 'Delhi',
      postalCode: '110001',
      country: 'India',
      phone: '+91 9876543210',
      isDefault: true,
    },
    {
      id: 'addr_2',
      userId: 'usr_demo_customer_1',
      fullName: 'Roushan Kumar (Office)',
      street: 'Cyber Hub, DLF Phase 2',
      city: 'Gurugram',
      state: 'Haryana',
      postalCode: '122002',
      country: 'India',
      phone: '+91 9876543210',
      isDefault: false,
    },
  ];

  public static async getAddresses(userId: string): Promise<Address[]> {
    try {
      const dbAddresses = await prisma.address.findMany({
        where: { userId },
        orderBy: { isDefault: 'desc' },
      });
      if (dbAddresses.length > 0) {
        return dbAddresses;
      }
    } catch {
      // Fallback
    }
    return this.addresses.filter((a) => a.userId === userId);
  }

  public static async addAddress(address: Omit<Address, 'id'>): Promise<Address> {
    try {
      if (address.isDefault) {
        await prisma.address.updateMany({
          where: { userId: address.userId },
          data: { isDefault: false },
        });
      }
      const created = await prisma.address.create({
        data: address,
      });
      return created;
    } catch {
      // Fallback
    }

    const newAddr: Address = {
      ...address,
      id: `addr_${Date.now()}`,
    };
    if (newAddr.isDefault) {
      this.addresses = this.addresses.map((a) =>
        a.userId === address.userId ? { ...a, isDefault: false } : a
      );
    }
    this.addresses.push(newAddr);
    return newAddr;
  }

  public static async deleteAddress(id: string, userId: string): Promise<boolean> {
    try {
      const deleted = await prisma.address.deleteMany({
        where: { id, userId },
      });
      if (deleted.count > 0) return true;
    } catch {
      // Fallback
    }

    const before = this.addresses.length;
    this.addresses = this.addresses.filter((a) => !(a.id === id && a.userId === userId));
    return this.addresses.length < before;
  }
}
