import crypto from 'node:crypto';
import express from 'express';
import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  hashPassword,
  requireAuth,
  requireRole,
  signToken,
  verifyAdminPasscode,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth.ts';
import { db } from './db.ts';
import type { OrderItem, OrderStatus, Product, UserRole } from '../shared/types.ts';

function isSafeImageUrl(url: string): boolean {
  if (url.startsWith('/src/assets/images/')) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(120),
  role: z.enum(['customer', 'vendor']).default('customer'),
  company: z.string().trim().max(100).optional().default(''),
  location: z.string().trim().max(100).optional().default(''),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const adminClaimSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8, 'Admin password must be at least 8 characters').max(120),
  passcode: z.string().optional().default(''),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  company: z.string().trim().max(100).optional().default(''),
  location: z.string().trim().max(100).optional().default(''),
});

const productInputSchema = z.object({
  sku: z.string().trim().min(2).max(32),
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().min(10).max(1000),
  specs: z.array(z.string().trim().min(1).max(100)).max(6).optional().default([]),
  price: z.number().positive('Price must be positive').max(100000),
  stock: z.number().int().min(0).max(100000),
  imageUrl: z
    .string()
    .trim()
    .refine(isSafeImageUrl, 'Image URL must be a valid asset path or HTTPS URL')
    .optional()
    .default('/src/assets/images/product_task_lamp_1796321659418.jpg'),
  active: z.boolean().optional().default(true),
});

const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        quantity: z.number().int().min(1).max(100),
      }),
    )
    .min(1, 'Order must contain at least one item')
    .max(50),
  shippingAddress: z.string().trim().min(6, 'Complete shipping address is required').max(300),
  paymentMethod: z
    .enum(['Invoice Net-30', 'Corporate Card', 'Cash on Delivery'])
    .optional()
    .default('Corporate Card'),
  notes: z.string().trim().max(300).optional().default(''),
});

const orderStatusSchema = z.object({
  status: z.enum(['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled']),
});

const adminUserUpdateSchema = z.object({
  role: z.enum(['customer', 'vendor', 'admin']).optional(),
  status: z.enum(['active', 'suspended']).optional(),
});

function formatZodError(error: z.ZodError) {
  return error.issues.map((issue) => ({
    field: issue.path.join('.') || 'body',
    message: issue.message,
  }));
}

export function createApiApp() {
  const app = express();
  app.use((req, _res, next) => {
    if (req.url.startsWith('/.netlify/functions/api')) {
      req.url = '/api' + req.url.slice('/.netlify/functions/api'.length) || '/api';
    }
    next();
  });
  app.use(express.json({ limit: '1mb' }));

  // Scoped CORS headers for cross-origin Netlify or preview deployments without wildcard on auth routes
  app.use((req, res, next) => {
    const allowedOrigins = (process.env.CORS_ORIGIN || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (process.env.APP_URL) {
      allowedOrigins.push(process.env.APP_URL.trim());
    }
    const origin = req.headers.origin;
    if (origin && (allowedOrigins.includes(origin) || origin.startsWith('http://localhost:'))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // ---------------------------------------------------------------------------
  // System Health & First-Run Admin Bootstrap
  // ---------------------------------------------------------------------------

  app.get('/api/health', (_req: Request, res: Response) => {
    const state = db.read();
    res.json({
      success: true,
      message: 'Atelier Supply API operational',
      data: {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        catalogCount: state.products.filter((p) => p.active).length,
      },
    });
  });

  app.get('/api/admin/bootstrap-status', (_req: Request, res: Response) => {
    const state = db.read();
    const adminExists = state.users.some((u) => u.role === 'admin' && Boolean(u.passwordHash));
    const envPasscodeConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
    res.json({
      success: true,
      message: 'Bootstrap status retrieved',
      data: { adminExists, envPasscodeConfigured },
    });
  });

  app.post('/api/admin/claim', async (req: Request, res: Response) => {
    const parsed = adminClaimSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Invalid admin setup input',
        errors: formatZodError(parsed.error),
      });
      return;
    }

    const { name, email, password, passcode } = parsed.data;
    const envPasscodeConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());

    if (envPasscodeConfigured && !verifyAdminPasscode(passcode)) {
      res.status(403).json({
        success: false,
        message: 'Invalid server ADMIN_PASSCODE',
      });
      return;
    }

    const outcome = await db.mutate((state) => {
      const existingAdmin = state.users.find((u) => u.role === 'admin' && Boolean(u.passwordHash));
      if (existingAdmin && !envPasscodeConfigured) {
        return { error: 'Admin account has already been claimed', status: 409 as const };
      }

      const duplicate = state.users.find((u) => u.email === email && u.role !== 'admin');
      if (duplicate) {
        return { error: 'Email is already registered to a non-admin account', status: 409 as const };
      }

      const passwordHash = hashPassword(password);
      if (existingAdmin) {
        existingAdmin.name = name;
        existingAdmin.email = email;
        existingAdmin.passwordHash = passwordHash;
        existingAdmin.status = 'active';
        db.logAudit(
          state,
          { id: existingAdmin.id, email: existingAdmin.email, role: 'admin' },
          'ADMIN_RECOVERY_CLAIM',
          existingAdmin.email,
        );
        return { user: existingAdmin };
      }

      const newAdmin = {
        id: `USR-ADM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        name,
        email,
        role: 'admin' as const,
        status: 'active' as const,
        company: 'Atelier Supply Platform Ops',
        location: 'Global HQ',
        createdAt: new Date().toISOString(),
        passwordHash,
      };
      state.users.push(newAdmin);
      db.logAudit(
        state,
        { id: newAdmin.id, email: newAdmin.email, role: 'admin' },
        'ADMIN_INITIAL_CLAIM',
        newAdmin.email,
      );
      return { user: newAdmin };
    });

    if ('error' in outcome) {
      res.status(outcome.status ?? 400).json({ success: false, message: outcome.error });
      return;
    }

    const token = signToken({
      sub: outcome.user.id,
      email: outcome.user.email,
      role: outcome.user.role,
    });

    res.status(201).json({
      success: true,
      message: 'Admin account claimed and authenticated',
      data: {
        user: db.toPublicUser(outcome.user),
        token,
      },
    });
  });

  // ---------------------------------------------------------------------------
  // Actor: User (Customer & Vendor Registration / Login / Profile)
  // ---------------------------------------------------------------------------

  app.post('/api/users/register', async (req: Request, res: Response) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: formatZodError(parsed.error),
      });
      return;
    }

    const { name, email, password, role, company, location } = parsed.data;
    const outcome = await db.mutate((state) => {
      const exists = state.users.some((u) => u.email === email);
      if (exists) {
        return { error: 'An account with this email already exists', status: 409 as const };
      }

      const newUser = {
        id: `USR-${role === 'vendor' ? 'VND' : 'CUS'}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        name,
        email,
        role,
        status: 'active' as const,
        company: company || (role === 'vendor' ? `${name} Studio` : 'Independent Buyer'),
        location: location || 'Remote',
        createdAt: new Date().toISOString(),
        passwordHash: hashPassword(password),
      };

      state.users.push(newUser);
      db.logAudit(
        state,
        { id: newUser.id, email: newUser.email, role: newUser.role },
        'USER_REGISTERED',
        `${newUser.role}: ${newUser.email}`,
      );
      return { user: newUser };
    });

    if ('error' in outcome) {
      res.status(outcome.status ?? 400).json({ success: false, message: outcome.error });
      return;
    }

    const token = signToken({
      sub: outcome.user.id,
      email: outcome.user.email,
      role: outcome.user.role,
    });

    res.status(201).json({
      success: true,
      message: 'Account registered successfully',
      data: {
        user: db.toPublicUser(outcome.user),
        token,
      },
    });
  });

  app.post('/api/users/login', (req: Request, res: Response) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Email and password are required',
        errors: formatZodError(parsed.error),
      });
      return;
    }

    const { email, password } = parsed.data;
    const state = db.read();
    const user = state.users.find((u) => u.email === email);

    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ success: false, message: 'Invalid email or password' });
      return;
    }

    if (user.status === 'suspended') {
      res.status(403).json({
        success: false,
        message: 'This account has been suspended by an administrator',
      });
      return;
    }

    const token = signToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: db.toPublicUser(user),
        token,
      },
    });
  });

  app.get('/api/users/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const state = db.read();
    const user = state.users.find((u) => u.id === req.user?.sub);
    if (!user) {
      res.status(404).json({ success: false, message: 'User profile not found' });
      return;
    }
    res.json({
      success: true,
      message: 'Profile retrieved',
      data: db.toPublicUser(user),
    });
  });

  app.put('/api/users/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Invalid profile fields',
        errors: formatZodError(parsed.error),
      });
      return;
    }

    const updated = await db.mutate((state) => {
      const user = state.users.find((u) => u.id === req.user?.sub);
      if (!user) return null;
      user.name = parsed.data.name;
      user.company = parsed.data.company;
      user.location = parsed.data.location;
      db.logAudit(
        state,
        { id: user.id, email: user.email, role: user.role },
        'PROFILE_UPDATED',
        user.email,
      );
      return db.toPublicUser(user);
    });

    if (!updated) {
      res.status(404).json({ success: false, message: 'User profile not found' });
      return;
    }

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: updated,
    });
  });

  // ---------------------------------------------------------------------------
  // Public & Customer Catalog Endpoints
  // ---------------------------------------------------------------------------

  app.get('/api/products', (req: Request, res: Response) => {
    const state = db.read();
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const inStock = req.query.inStock === 'true';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'newest';

    let items = state.products.filter((p) => p.active);

    if (search) {
      items = items.filter(
        (p) =>
          p.name.toLowerCase().includes(search) ||
          p.sku.toLowerCase().includes(search) ||
          p.description.toLowerCase().includes(search) ||
          p.vendorName.toLowerCase().includes(search),
      );
    }

    if (category && category !== 'All') {
      items = items.filter((p) => p.category.toLowerCase() === category.toLowerCase());
    }

    if (inStock) {
      items = items.filter((p) => p.stock > 0);
    }

    if (sort === 'price_asc') {
      items = [...items].sort((a, b) => a.price - b.price);
    } else if (sort === 'price_desc') {
      items = [...items].sort((a, b) => b.price - a.price);
    } else {
      items = [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    const categories = Array.from(new Set(state.products.filter((p) => p.active).map((p) => p.category)));

    res.json({
      success: true,
      message: 'Products retrieved',
      data: {
        products: items,
        categories,
        total: items.length,
      },
    });
  });

  app.get('/api/products/:id', (req: Request, res: Response) => {
    const state = db.read();
    const product = state.products.find((p) => p.id === req.params.id && p.active);
    if (!product) {
      res.status(404).json({ success: false, message: 'Product not found' });
      return;
    }
    res.json({
      success: true,
      message: 'Product retrieved',
      data: product,
    });
  });

  // ---------------------------------------------------------------------------
  // Actor: Customer Orders
  // ---------------------------------------------------------------------------

  app.post('/api/orders', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Invalid order payload',
        errors: formatZodError(parsed.error),
      });
      return;
    }

    const result = await db.mutate((state) => {
      const customer = state.users.find((u) => u.id === req.user?.sub);
      if (!customer) {
        return { error: 'Authenticated user record not found', status: 404 as const };
      }
      if (customer.status === 'suspended') {
        return { error: 'Suspended accounts cannot place orders', status: 403 as const };
      }

      const consolidated = new Map<string, number>();
      for (const reqItem of parsed.data.items) {
        consolidated.set(
          reqItem.productId,
          (consolidated.get(reqItem.productId) || 0) + reqItem.quantity,
        );
      }

      const orderItems: OrderItem[] = [];
      let totalAmount = 0;

      for (const [productId, qty] of consolidated.entries()) {
        const product = state.products.find((p) => p.id === productId && p.active);
        if (!product) {
          return { error: `Product ${productId} is unavailable`, status: 404 as const };
        }
        if (product.stock < qty) {
          return {
            error: `Insufficient stock for ${product.name} (${product.stock} available)`,
            status: 409 as const,
          };
        }
        const lineTotal = Number((product.price * qty).toFixed(2));
        totalAmount = Number((totalAmount + lineTotal).toFixed(2));
        orderItems.push({
          productId: product.id,
          sku: product.sku,
          name: product.name,
          vendorId: product.vendorId,
          vendorName: product.vendorName,
          unitPrice: product.price,
          quantity: qty,
          lineTotal,
          imageUrl: product.imageUrl,
        });
      }

      // Deduct stock atomically after validation succeeds for all line items
      for (const item of orderItems) {
        const product = state.products.find((p) => p.id === item.productId);
        if (product) {
          product.stock -= item.quantity;
          product.updatedAt = new Date().toISOString();
        }
      }

      const now = new Date().toISOString();
      const orderId = `ORD-${state.nextOrderNumber++}`;
      const newOrder = {
        id: orderId,
        customerId: customer.id,
        customerName: customer.name,
        customerEmail: customer.email,
        items: orderItems,
        totalAmount,
        shippingAddress: parsed.data.shippingAddress,
        paymentMethod: parsed.data.paymentMethod,
        status: 'Pending' as const,
        notes: parsed.data.notes,
        createdAt: now,
        updatedAt: now,
      };

      state.orders.unshift(newOrder);
      db.logAudit(
        state,
        { id: customer.id, email: customer.email, role: customer.role },
        'ORDER_PLACED',
        `${orderId} ($${totalAmount})`,
      );

      return { order: newOrder };
    });

    if ('error' in result) {
      res.status(result.status ?? 400).json({ success: false, message: result.error });
      return;
    }

    res.status(201).json({
      success: true,
      message: 'Order placed successfully',
      data: {
        orderId: result.order.id,
        status: result.order.status,
        totalAmount: result.order.totalAmount,
        order: result.order,
      },
    });
  });

  app.get('/api/orders/my-orders', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const state = db.read();
    const myOrders = state.orders.filter((o) => o.customerId === req.user?.sub);
    res.json({
      success: true,
      message: 'Personal orders retrieved',
      data: myOrders,
    });
  });

  app.patch(
    '/api/orders/:id/cancel',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const outcome = await db.mutate((state) => {
        const order = state.orders.find((o) => o.id === req.params.id);
        if (!order) {
          return { error: 'Order not found', status: 404 as const };
        }
        if (order.customerId !== req.user?.sub && req.user?.role !== 'admin') {
          return { error: 'You can only cancel your own orders', status: 403 as const };
        }
        if (order.status !== 'Pending') {
          return {
            error: `Only Pending orders can be cancelled (current status: ${order.status})`,
            status: 409 as const,
          };
        }

        order.status = 'Cancelled';
        order.updatedAt = new Date().toISOString();

        for (const item of order.items) {
          const product = state.products.find((p) => p.id === item.productId);
          if (product) {
            product.stock += item.quantity;
            product.updatedAt = new Date().toISOString();
          }
        }

        db.logAudit(
          state,
          { id: req.user!.sub, email: req.user!.email, role: req.user!.role },
          'ORDER_CANCELLED',
          order.id,
        );

        return { order };
      });

      if ('error' in outcome) {
        res.status(outcome.status ?? 400).json({ success: false, message: outcome.error });
        return;
      }

      res.json({
        success: true,
        message: 'Order cancelled and inventory restored',
        data: outcome.order,
      });
    },
  );

  // ---------------------------------------------------------------------------
  // Actor: Vendor (Product Management & Order Fulfillment)
  // ---------------------------------------------------------------------------

  app.get(
    '/api/vendor/products',
    requireAuth,
    requireRole('vendor', 'admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const state = db.read();
      const products =
        req.user?.role === 'admin'
          ? state.products
          : state.products.filter((p) => p.vendorId === req.user?.sub);

      res.json({
        success: true,
        message: 'Vendor products retrieved',
        data: products,
      });
    },
  );

  app.post(
    '/api/products',
    requireAuth,
    requireRole('vendor', 'admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      const parsed = productInputSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          message: 'Invalid product specification',
          errors: formatZodError(parsed.error),
        });
        return;
      }

      const result = await db.mutate((state) => {
        const owner = state.users.find((u) => u.id === req.user?.sub);
        if (!owner) {
          return { error: 'Vendor account not found', status: 404 as const };
        }
        const now = new Date().toISOString();
        const product: Product = {
          id: `PRD-${state.nextProductNumber++}`,
          sku: parsed.data.sku.toUpperCase(),
          name: parsed.data.name,
          category: parsed.data.category,
          description: parsed.data.description,
          specs: parsed.data.specs,
          price: Number(parsed.data.price.toFixed(2)),
          stock: parsed.data.stock,
          imageUrl: parsed.data.imageUrl,
          vendorId: owner.id,
          vendorName: owner.company || owner.name,
          active: parsed.data.active,
          createdAt: now,
          updatedAt: now,
        };
        state.products.unshift(product);
        db.logAudit(
          state,
          { id: owner.id, email: owner.email, role: owner.role },
          'PRODUCT_CREATED',
          `${product.id} (${product.sku})`,
        );
        return { product };
      });

      if ('error' in result) {
        res.status(result.status ?? 400).json({ success: false, message: result.error });
        return;
      }

      res.status(201).json({
        success: true,
        message: 'Product created successfully',
        data: result.product,
      });
    },
  );

  app.put(
    '/api/products/:id',
    requireAuth,
    requireRole('vendor', 'admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      const parsed = productInputSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          message: 'Invalid product update payload',
          errors: formatZodError(parsed.error),
        });
        return;
      }

      const result = await db.mutate((state) => {
        const product = state.products.find((p) => p.id === req.params.id);
        if (!product) {
          return { error: 'Product not found', status: 404 as const };
        }
        if (product.vendorId !== req.user?.sub && req.user?.role !== 'admin') {
          return { error: 'You can only update your own products', status: 403 as const };
        }

        if (parsed.data.sku !== undefined) product.sku = parsed.data.sku.toUpperCase();
        if (parsed.data.name !== undefined) product.name = parsed.data.name;
        if (parsed.data.category !== undefined) product.category = parsed.data.category;
        if (parsed.data.description !== undefined) product.description = parsed.data.description;
        if (parsed.data.specs !== undefined) product.specs = parsed.data.specs;
        if (parsed.data.price !== undefined) product.price = Number(parsed.data.price.toFixed(2));
        if (parsed.data.stock !== undefined) product.stock = parsed.data.stock;
        if (parsed.data.imageUrl !== undefined) product.imageUrl = parsed.data.imageUrl;
        if (parsed.data.active !== undefined) product.active = parsed.data.active;
        product.updatedAt = new Date().toISOString();

        db.logAudit(
          state,
          { id: req.user!.sub, email: req.user!.email, role: req.user!.role },
          'PRODUCT_UPDATED',
          product.id,
        );
        return { product };
      });

      if ('error' in result) {
        res.status(result.status ?? 400).json({ success: false, message: result.error });
        return;
      }

      res.json({
        success: true,
        message: 'Product updated successfully',
        data: result.product,
      });
    },
  );

  app.delete(
    '/api/products/:id',
    requireAuth,
    requireRole('vendor', 'admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      const result = await db.mutate((state) => {
        const index = state.products.findIndex((p) => p.id === req.params.id);
        if (index === -1) {
          return { error: 'Product not found', status: 404 as const };
        }
        const product = state.products[index]!;
        if (product.vendorId !== req.user?.sub && req.user?.role !== 'admin') {
          return { error: 'You can only remove your own products', status: 403 as const };
        }
        product.active = false;
        product.updatedAt = new Date().toISOString();
        db.logAudit(
          state,
          { id: req.user!.sub, email: req.user!.email, role: req.user!.role },
          'PRODUCT_ARCHIVED',
          product.id,
        );
        return { id: product.id };
      });

      if ('error' in result) {
        res.status(result.status ?? 400).json({ success: false, message: result.error });
        return;
      }

      res.json({
        success: true,
        message: 'Product archived from storefront',
        data: result,
      });
    },
  );

  app.post(
    '/api/vendor/adopt-demo',
    requireAuth,
    requireRole('vendor'),
    async (req: AuthenticatedRequest, res: Response) => {
      const outcome = await db.mutate((state) => {
        const vendor = state.users.find((u) => u.id === req.user?.sub);
        if (!vendor) {
          return { error: 'Vendor account not found', status: 404 as const };
        }
        const ownedCount = state.products.filter((p) => p.vendorId === vendor.id && p.active).length;
        if (ownedCount > 0) {
          return { error: 'Your vendor catalog already contains active SKUs', status: 409 as const };
        }

        const now = new Date().toISOString();
        const templates = state.products.slice(0, 2);
        const created: Product[] = templates.map((tpl) => {
          const item: Product = {
            ...tpl,
            id: `PRD-${state.nextProductNumber++}`,
            sku: `${vendor.id.slice(-3)}-${tpl.sku}`,
            name: `${tpl.name} (Studio Edition)`,
            vendorId: vendor.id,
            vendorName: vendor.company || vendor.name,
            createdAt: now,
            updatedAt: now,
          };
          state.products.unshift(item);
          return item;
        });

        db.logAudit(
          state,
          { id: vendor.id, email: vendor.email, role: vendor.role },
          'VENDOR_CATALOG_INITIALIZED',
          `${created.length} SKUs cloned`,
        );

        return { products: created };
      });

      if ('error' in outcome) {
        res.status(outcome.status ?? 400).json({ success: false, message: outcome.error });
        return;
      }

      res.status(201).json({
        success: true,
        message: 'Starter studio SKUs added to your vendor catalog',
        data: outcome.products,
      });
    },
  );

  app.get(
    '/api/vendor/orders',
    requireAuth,
    requireRole('vendor', 'admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const state = db.read();
      const orders =
        req.user?.role === 'admin'
          ? state.orders
          : state.orders.filter((o) => o.items.some((i) => i.vendorId === req.user?.sub));

      res.json({
        success: true,
        message: 'Vendor orders retrieved',
        data: orders,
      });
    },
  );

  app.patch(
    '/api/orders/:id/status',
    requireAuth,
    requireRole('vendor', 'admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      const parsed = orderStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          message: 'Invalid order status',
          errors: formatZodError(parsed.error),
        });
        return;
      }

      const outcome = await db.mutate((state) => {
        const order = state.orders.find((o) => o.id === req.params.id);
        if (!order) {
          return { error: 'Order not found', status: 404 as const };
        }

        const isVendorForOrder = order.items.some((item) => item.vendorId === req.user?.sub);
        if (req.user?.role !== 'admin' && !isVendorForOrder) {
          return { error: 'You are not authorized to fulfill this order', status: 403 as const };
        }

        const nextStatus: OrderStatus = parsed.data.status;
        if (!db.isValidStatusTransition(order.status, nextStatus)) {
          return {
            error: `Cannot transition order from ${order.status} to ${nextStatus}`,
            status: 409 as const,
          };
        }

        if (nextStatus === 'Cancelled' && order.status !== 'Cancelled') {
          for (const item of order.items) {
            const product = state.products.find((p) => p.id === item.productId);
            if (product) {
              product.stock += item.quantity;
              product.updatedAt = new Date().toISOString();
            }
          }
        }

        order.status = nextStatus;
        order.updatedAt = new Date().toISOString();

        db.logAudit(
          state,
          { id: req.user!.sub, email: req.user!.email, role: req.user!.role },
          'ORDER_STATUS_UPDATED',
          `${order.id} -> ${nextStatus}`,
        );

        return { order };
      });

      if ('error' in outcome) {
        res.status(outcome.status ?? 400).json({ success: false, message: outcome.error });
        return;
      }

      res.json({
        success: true,
        message: `Order status updated to ${outcome.order.status}`,
        data: outcome.order,
      });
    },
  );

  app.get(
    '/api/vendor/analytics',
    requireAuth,
    requireRole('vendor', 'admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const state = db.read();
      const vendorId = req.user?.sub;
      const myProducts =
        req.user?.role === 'admin'
          ? state.products.filter((p) => p.active)
          : state.products.filter((p) => p.vendorId === vendorId && p.active);

      let revenue = 0;
      let unitsSold = 0;
      let pendingOrders = 0;

      for (const order of state.orders) {
        if (order.status === 'Cancelled') continue;
        const matchingItems =
          req.user?.role === 'admin'
            ? order.items
            : order.items.filter((i) => i.vendorId === vendorId);
        if (matchingItems.length > 0) {
          if (order.status === 'Pending' || order.status === 'Processing') {
            pendingOrders += 1;
          }
          for (const item of matchingItems) {
            revenue += item.lineTotal;
            unitsSold += item.quantity;
          }
        }
      }

      res.json({
        success: true,
        message: 'Vendor analytics computed',
        data: {
          activeSkus: myProducts.length,
          lowStockCount: myProducts.filter((p) => p.stock <= 5).length,
          revenue: Number(revenue.toFixed(2)),
          unitsSold,
          pendingOrders,
        },
      });
    },
  );

  // ---------------------------------------------------------------------------
  // Actor: Admin (Platform Governance, Users, Orders, Audit Trail)
  // ---------------------------------------------------------------------------

  app.get(
    '/api/admin/overview',
    requireAuth,
    requireRole('admin'),
    (_req: AuthenticatedRequest, res: Response) => {
      const state = db.read();
      const activeOrders = state.orders.filter((o) => o.status !== 'Cancelled');
      const totalRevenue = activeOrders.reduce((sum, o) => sum + o.totalAmount, 0);

      const statusBreakdown: Record<OrderStatus, number> = {
        Pending: 0,
        Processing: 0,
        Shipped: 0,
        Delivered: 0,
        Cancelled: 0,
      };
      for (const order of state.orders) {
        statusBreakdown[order.status] += 1;
      }

      res.json({
        success: true,
        message: 'Platform overview retrieved',
        data: {
          totalUsers: state.users.length,
          customerCount: state.users.filter((u) => u.role === 'customer').length,
          vendorCount: state.users.filter((u) => u.role === 'vendor').length,
          activeProducts: state.products.filter((p) => p.active).length,
          totalOrders: state.orders.length,
          totalRevenue: Number(totalRevenue.toFixed(2)),
          statusBreakdown,
          recentAuditLogs: state.auditLogs.slice(0, 12),
        },
      });
    },
  );

  app.get(
    '/api/admin/users',
    requireAuth,
    requireRole('admin'),
    (_req: AuthenticatedRequest, res: Response) => {
      const state = db.read();
      res.json({
        success: true,
        message: 'Users retrieved',
        data: state.users.map((u) => db.toPublicUser(u)),
      });
    },
  );

  app.patch(
    '/api/admin/users/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      const parsed = adminUserUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          message: 'Invalid user governance update',
          errors: formatZodError(parsed.error),
        });
        return;
      }

      const outcome = await db.mutate((state) => {
        const user = state.users.find((u) => u.id === req.params.id);
        if (!user) {
          return { error: 'User not found', status: 404 as const };
        }
        if (user.id === req.user?.sub && parsed.data.status === 'suspended') {
          return { error: 'Administrators cannot suspend their own active session', status: 409 as const };
        }
        if (parsed.data.role) {
          user.role = parsed.data.role as UserRole;
        }
        if (parsed.data.status) {
          user.status = parsed.data.status;
        }

        db.logAudit(
          state,
          { id: req.user!.sub, email: req.user!.email, role: req.user!.role },
          'ADMIN_USER_UPDATED',
          `${user.email} (${user.role}, ${user.status})`,
        );

        return { user: db.toPublicUser(user) };
      });

      if ('error' in outcome) {
        res.status(outcome.status ?? 400).json({ success: false, message: outcome.error });
        return;
      }

      res.json({
        success: true,
        message: 'User account updated',
        data: outcome.user,
      });
    },
  );

  app.get(
    '/api/admin/orders',
    requireAuth,
    requireRole('admin'),
    (_req: AuthenticatedRequest, res: Response) => {
      const state = db.read();
      res.json({
        success: true,
        message: 'All marketplace orders retrieved',
        data: state.orders,
      });
    },
  );

  app.get(
    '/api/admin/audit-logs',
    requireAuth,
    requireRole('admin'),
    (_req: AuthenticatedRequest, res: Response) => {
      const state = db.read();
      res.json({
        success: true,
        message: 'Audit logs retrieved',
        data: state.auditLogs,
      });
    },
  );

  // Unknown API routes return clean JSON 404
  app.use('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ success: false, message: 'API endpoint not found' });
  });

  return app;
}
