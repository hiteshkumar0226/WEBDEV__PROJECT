import fs from 'node:fs';
import path from 'node:path';
import type {
  AccountStatus,
  AuditEntry,
  Order,
  OrderStatus,
  Product,
  PublicUser,
  UserRole,
} from '../shared/types.ts';

export interface StoredUser extends PublicUser {
  passwordHash: string | null;
}

export interface DatabaseSchema {
  users: StoredUser[];
  products: Product[];
  orders: Order[];
  auditLogs: AuditEntry[];
  nextOrderNumber: number;
  nextProductNumber: number;
}

function resolveDbPath(): string {
  const isServerless = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);
  if (isServerless) {
    return '/tmp/atelier-supply-db.json';
  }
  return path.resolve(process.cwd(), 'data', 'atelier-supply-db.json');
}

const DB_PATH = resolveDbPath();

function buildInitialData(): DatabaseSchema {
  const now = new Date().toISOString();
  return {
    users: [
      {
        id: 'USR-VENDOR-01',
        name: 'Nordic Form Studio',
        email: 'studio@nordicform.example',
        role: 'vendor',
        status: 'active',
        company: 'Nordic Form Hardware Co.',
        location: 'Copenhagen, Denmark',
        createdAt: now,
        passwordHash: null,
      },
      {
        id: 'USR-VENDOR-02',
        name: 'Kanso Acoustics',
        email: 'atelier@kanso.example',
        role: 'vendor',
        status: 'active',
        company: 'Kanso Architectural Acoustics',
        location: 'Kyoto, Japan',
        createdAt: now,
        passwordHash: null,
      },
      {
        id: 'USR-CUST-01',
        name: 'Aarav Mehta',
        email: 'aarav.studio@example.com',
        role: 'customer',
        status: 'active',
        company: 'Mehta Architecture Lab',
        location: 'New Delhi, India',
        createdAt: now,
        passwordHash: null,
      },
    ],
    products: [
      {
        id: 'PRD-1001',
        sku: 'NF-ARC-01',
        name: 'Arco Articulated Task Lamp',
        category: 'Lighting',
        description:
          'CNC-milled matte charcoal anodized aluminum cantilever lamp with stepless 2700K–5000K high-CRI optical diffuser.',
        specs: ['CRI 97+ LED array', 'Bead-blasted 6061 aluminum', 'Weighted cast base'],
        price: 285,
        stock: 18,
        imageUrl: '/src/assets/images/product_task_lamp_1796321659418.jpg',
        vendorId: 'USR-VENDOR-01',
        vendorName: 'Nordic Form Hardware Co.',
        active: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'PRD-1002',
        sku: 'NF-PAD-02',
        name: 'Monolith CNC Rotary Keypad',
        category: 'Input Hardware',
        description:
          'Six-key hot-swappable mechanical macro deck milled from solid billet aluminum with a knurled optical encoder dial.',
        specs: ['QMK / VIA programmable', 'USB-C braided tether', 'PBT dye-sub keycaps'],
        price: 195,
        stock: 24,
        imageUrl: '/src/assets/images/product_macro_pad_1796321658918.jpg',
        vendorId: 'USR-VENDOR-01',
        vendorName: 'Nordic Form Hardware Co.',
        active: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'PRD-1003',
        sku: 'KA-TIL-03',
        name: 'Fluted Oak & Felt Acoustic Tiles',
        category: 'Acoustics',
        description:
          'Modular hexagonal acoustic dampening panels combining smoked European oak slats with compressed merino wool felt.',
        specs: ['NRC 0.85 absorption rating', 'Set of 6 modular tiles', 'Concealed magnetic mount'],
        price: 340,
        stock: 12,
        imageUrl: '/src/assets/images/product_acoustic_panel_1796321659562.jpg',
        vendorId: 'USR-VENDOR-02',
        vendorName: 'Kanso Architectural Acoustics',
        active: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'PRD-1004',
        sku: 'NF-RSR-04',
        name: 'Cantilever Walnut Monitor Riser',
        category: 'Desk Architecture',
        description:
          'Oiled American black walnut span supported by precision-bent matte black steel brackets and solid brass fasteners.',
        specs: ['Supports up to 38 kg', '92 cm wide deck', 'Integrated cable channel'],
        price: 220,
        stock: 15,
        imageUrl: '/src/assets/images/product_monitor_riser_1796321659849.jpg',
        vendorId: 'USR-VENDOR-01',
        vendorName: 'Nordic Form Hardware Co.',
        active: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'PRD-1005',
        sku: 'NF-DCK-05',
        name: 'Slate Thunderbolt 4 Studio Dock',
        category: 'Connectivity',
        description:
          'Single-cable studio workstation hub in slate-anodized aluminum with 96W host power delivery and dual 6K display output.',
        specs: ['3x Thunderbolt 4 ports', 'UHS-II SD 4.0 reader', '2.5Gb Ethernet rear port'],
        price: 310,
        stock: 9,
        imageUrl: '/src/assets/images/product_studio_dock_1796321659917.jpg',
        vendorId: 'USR-VENDOR-01',
        vendorName: 'Nordic Form Hardware Co.',
        active: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'PRD-1006',
        sku: 'KA-SET-06',
        name: 'Studio Desk Architectural Suite',
        category: 'Complete Setup',
        description:
          'Curated studio bundle pairing the Arco Task Lamp, Cantilever Monitor Riser, Monolith Keypad, and Acoustic Wall Pack.',
        specs: ['4-piece studio kit', 'Matched anodized finish', 'Priority crate shipping'],
        price: 980,
        stock: 5,
        imageUrl: '/src/assets/images/hero_studio_desk_1796321659063.jpg',
        vendorId: 'USR-VENDOR-02',
        vendorName: 'Kanso Architectural Acoustics',
        active: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    orders: [
      {
        id: 'ORD-1001',
        customerId: 'USR-CUST-01',
        customerName: 'Aarav Mehta',
        customerEmail: 'aarav.studio@example.com',
        items: [
          {
            productId: 'PRD-1001',
            sku: 'NF-ARC-01',
            name: 'Arco Articulated Task Lamp',
            vendorId: 'USR-VENDOR-01',
            vendorName: 'Nordic Form Hardware Co.',
            unitPrice: 285,
            quantity: 2,
            lineTotal: 570,
            imageUrl: '/src/assets/images/product_task_lamp_1796321659418.jpg',
          },
        ],
        totalAmount: 570,
        shippingAddress: '42 Connaught Place, New Delhi, India',
        paymentMethod: 'Invoice Net-30',
        status: 'Shipped',
        notes: 'Deliver to architectural studio reception',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'ORD-1002',
        customerId: 'USR-CUST-01',
        customerName: 'Aarav Mehta',
        customerEmail: 'aarav.studio@example.com',
        items: [
          {
            productId: 'PRD-1003',
            sku: 'KA-TIL-03',
            name: 'Fluted Oak & Felt Acoustic Tiles',
            vendorId: 'USR-VENDOR-02',
            vendorName: 'Kanso Architectural Acoustics',
            unitPrice: 340,
            quantity: 1,
            lineTotal: 340,
            imageUrl: '/src/assets/images/product_acoustic_panel_1796321659562.jpg',
          },
        ],
        totalAmount: 340,
        shippingAddress: '42 Connaught Place, New Delhi, India',
        paymentMethod: 'Corporate Card',
        status: 'Pending',
        notes: 'Include mounting template',
        createdAt: now,
        updatedAt: now,
      },
    ],
    auditLogs: [
      {
        id: 'AUD-1001',
        actorId: 'system',
        actorEmail: 'system@ateliersupply.local',
        actorRole: 'system',
        action: 'SEED_CATALOG',
        resource: '6 hardware SKUs initialized',
        createdAt: now,
      },
    ],
    nextOrderNumber: 1003,
    nextProductNumber: 1007,
  };
}

class Repository {
  private state: DatabaseSchema;
  private writeChain: Promise<void> = Promise.resolve();

  constructor() {
    this.state = this.loadFromDisk();
  }

  private loadFromDisk(): DatabaseSchema {
    try {
      if (fs.existsSync(DB_PATH)) {
        const raw = fs.readFileSync(DB_PATH, 'utf8');
        const parsed = JSON.parse(raw) as DatabaseSchema;
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.products)) {
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh seed if store file is missing or unreadable
    }
    const seed = buildInitialData();
    this.persistSync(seed);
    return seed;
  }

  private persistSync(snapshot: DatabaseSchema): void {
    try {
      const dir = path.dirname(DB_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const tempPath = `${DB_PATH}.tmp`;
      fs.writeFileSync(tempPath, JSON.stringify(snapshot, null, 2), 'utf8');
      fs.renameSync(tempPath, DB_PATH);
    } catch {
      // In strictly read-only environments, state remains valid in memory
    }
  }

  public async mutate<T>(fn: (db: DatabaseSchema) => T): Promise<T> {
    let result!: T;
    this.writeChain = this.writeChain.then(() => {
      result = fn(this.state);
      this.persistSync(this.state);
    });
    await this.writeChain;
    return result;
  }

  public read(): DatabaseSchema {
    return this.state;
  }

  public toPublicUser(user: StoredUser): PublicUser {
    const { passwordHash: _ignored, ...rest } = user;
    return rest;
  }

  public logAudit(
    db: DatabaseSchema,
    actor: { id: string; email: string; role: UserRole | 'system' },
    action: string,
    resource: string,
  ): void {
    const entry: AuditEntry = {
      id: `AUD-${Date.now().toString(36).toUpperCase()}`,
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action,
      resource,
      createdAt: new Date().toISOString(),
    };
    db.auditLogs.unshift(entry);
    if (db.auditLogs.length > 100) {
      db.auditLogs.length = 100;
    }
  }

  public isValidStatusTransition(current: OrderStatus, next: OrderStatus): boolean {
    if (current === next) return true;
    if (current === 'Delivered' || current === 'Cancelled') return false;
    return true;
  }

  public sanitizeAccountStatus(status: string): AccountStatus | null {
    if (status === 'active' || status === 'suspended') {
      return status;
    }
    return null;
  }
}

export const db = new Repository();
