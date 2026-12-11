import { Prisma } from '@prisma/client';
import { isDatabaseRecentlyOffline, markDatabaseOffline, prisma } from '../lib/prisma';

export interface ActivityInput {
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  module: string;
  entityType?: string;
  entityId?: string;
  details: string;
}

export interface InventoryEventInput {
  productId: string;
  productTitle: string;
  sellerId: string;
  action: string;
  quantity: number;
  previousStock: number;
  newStock: number;
  actorId: string;
  reason?: string;
}

export interface PriceChangeEventInput {
  productId: string;
  productTitle: string;
  previousPrice: number;
  newPrice: number;
  changedBy: string;
}

export interface ActivityRecord extends ActivityInput {
  id?: string;
  createdAt?: Date | string;
}

export class ActivityService {
  private static activityStore: ActivityRecord[] = [
    {
      id: 'act_1',
      actorId: 'usr_demo_customer_1',
      actorName: 'Roushan Kumar',
      actorRole: 'CUSTOMER',
      action: 'CUSTOMER_REGISTERED',
      module: 'AUTH',
      details: 'Customer account created with welcome offer WELCOMEZYVORA',
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      id: 'act_2',
      actorId: 'sel_tech',
      actorName: 'Aura Sound Labs',
      actorRole: 'SELLER',
      action: 'PRODUCT_CREATED',
      module: 'CATALOG',
      entityType: 'Product',
      entityId: 'prod_1',
      details: 'Published new product Zyvora Aura Active Noise-Cancelling Headphones',
      createdAt: new Date(Date.now() - 43200000).toISOString(),
    },
    {
      id: 'act_3',
      actorId: 'usr_demo_customer_1',
      actorName: 'Roushan Kumar',
      actorRole: 'CUSTOMER',
      action: 'ORDER_PLACED',
      module: 'ORDERS',
      entityType: 'Order',
      entityId: 'ord_1001',
      details: 'Placed order #ZYV-881920 for ₹14,999 via UPI',
      createdAt: new Date(Date.now() - 7200000).toISOString(),
    },
    {
      id: 'act_4',
      actorId: 'sel_tech',
      actorName: 'Aura Sound Labs',
      actorRole: 'SELLER',
      action: 'STOCK_UPDATED',
      module: 'INVENTORY',
      entityType: 'Product',
      entityId: 'prod_1',
      details: 'Inventory reduced by 1 unit. Current stock: 45',
      createdAt: new Date(Date.now() - 3600000).toISOString(),
    },
  ];

  public static async logActivity(input: ActivityInput): Promise<void> {
    if (!isDatabaseRecentlyOffline()) {
      try {
        await prisma.activityLog.create({
          data: input,
        });
        return;
      } catch {
        markDatabaseOffline();
      }
    }
    this.activityStore.unshift({
      ...input,
      id: `act_${Date.now()}`,
      createdAt: new Date().toISOString(),
    });
  }

  public static async logInventoryEvent(input: InventoryEventInput): Promise<void> {
    try {
      await prisma.inventoryHistory.create({
        data: input,
      });
    } catch {
      // Fallback ignored when offline
    }
  }

  public static async logPriceChange(input: PriceChangeEventInput): Promise<void> {
    try {
      await prisma.priceHistory.create({
        data: input,
      });
    } catch {
      // Fallback ignored when offline
    }
  }

  public static async getActivities(filter?: {
    actorRole?: string;
    actorId?: string;
    module?: string;
    action?: string;
  }): Promise<ActivityRecord[]> {
    try {
      const where: Prisma.ActivityLogWhereInput = {};
      if (filter?.actorRole) where.actorRole = filter.actorRole;
      if (filter?.actorId) where.actorId = filter.actorId;
      if (filter?.module) where.module = filter.module;
      if (filter?.action) where.action = filter.action;

      const logs = await prisma.activityLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 100,
      });

      if (logs.length > 0) {
        return logs.map((l) => ({
          id: l.id,
          actorId: l.actorId,
          actorName: l.actorName,
          actorRole: l.actorRole,
          action: l.action,
          module: l.module,
          entityType: l.entityType || undefined,
          entityId: l.entityId || undefined,
          details: l.details,
          createdAt: l.createdAt.toISOString(),
        }));
      }
    } catch {
      // Fallback to in-memory store when DB is offline
    }

    return this.activityStore.filter((item) => {
      if (filter?.actorRole && item.actorRole !== filter.actorRole) return false;
      if (filter?.actorId && item.actorId !== filter.actorId) return false;
      if (filter?.module && item.module !== filter.module) return false;
      if (filter?.action && item.action !== filter.action) return false;
      return true;
    });
  }
}
