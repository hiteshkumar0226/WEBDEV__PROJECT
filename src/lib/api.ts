import type {
  ApiResponse,
  AuditEntry,
  Order,
  OrderStatus,
  Product,
  PublicUser,
} from '../shared/types';

export interface AuthSession {
  user: PublicUser;
  token: string;
}

export interface BootstrapStatus {
  adminExists: boolean;
  envPasscodeConfigured: boolean;
}

export interface VendorAnalytics {
  activeSkus: number;
  lowStockCount: number;
  revenue: number;
  unitsSold: number;
  pendingOrders: number;
}

export interface AdminOverview {
  totalUsers: number;
  customerCount: number;
  vendorCount: number;
  activeProducts: number;
  totalOrders: number;
  totalRevenue: number;
  statusBreakdown: Record<OrderStatus, number>;
  recentAuditLogs: AuditEntry[];
}

export class ApiError extends Error {
  public status: number;
  public errors?: Array<{ field: string; message: string }>;

  constructor(
    message: string,
    status: number,
    errors?: Array<{ field: string; message: string }>,
  ) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  const payload = (await response.json().catch(() => ({
    success: false,
    message: 'Unexpected server response',
  }))) as ApiResponse<T>;

  if (!response.ok || !payload.success) {
    throw new ApiError(
      payload.message || `Request failed (${response.status})`,
      response.status,
      payload.errors,
    );
  }

  return payload.data as T;
}

export const api = {
  health: () => request<{ status: string; timestamp: string; catalogCount: number }>('/api/health'),

  getBootstrapStatus: () => request<BootstrapStatus>('/api/admin/bootstrap-status'),

  claimAdmin: (body: { name: string; email: string; password: string; passcode?: string }) =>
    request<AuthSession>('/api/admin/claim', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  register: (body: {
    name: string;
    email: string;
    password: string;
    role: 'customer' | 'vendor';
    company?: string;
    location?: string;
  }) =>
    request<AuthSession>('/api/users/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  login: (body: { email: string; password: string }) =>
    request<AuthSession>('/api/users/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getProfile: (token: string) => request<PublicUser>('/api/users/profile', {}, token),

  updateProfile: (
    token: string,
    body: { name: string; company?: string; location?: string },
  ) =>
    request<PublicUser>(
      '/api/users/profile',
      {
        method: 'PUT',
        body: JSON.stringify(body),
      },
      token,
    ),

  getProducts: (params?: {
    search?: string;
    category?: string;
    inStock?: boolean;
    sort?: string;
  }) => {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.category && params.category !== 'All') query.set('category', params.category);
    if (params?.inStock) query.set('inStock', 'true');
    if (params?.sort) query.set('sort', params.sort);
    const qs = query.toString();
    return request<{ products: Product[]; categories: string[]; total: number }>(
      `/api/products${qs ? `?${qs}` : ''}`,
    );
  },

  createOrder: (
    token: string,
    body: {
      items: Array<{ productId: string; quantity: number }>;
      shippingAddress: string;
      paymentMethod: 'Invoice Net-30' | 'Corporate Card' | 'Cash on Delivery';
      notes?: string;
    },
  ) =>
    request<{ orderId: string; status: OrderStatus; totalAmount: number; order: Order }>(
      '/api/orders',
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
      token,
    ),

  getMyOrders: (token: string) => request<Order[]>('/api/orders/my-orders', {}, token),

  cancelMyOrder: (token: string, orderId: string) =>
    request<Order>(
      `/api/orders/${encodeURIComponent(orderId)}/cancel`,
      { method: 'PATCH' },
      token,
    ),

  getVendorProducts: (token: string) => request<Product[]>('/api/vendor/products', {}, token),

  createProduct: (
    token: string,
    body: {
      sku: string;
      name: string;
      category: string;
      description: string;
      specs: string[];
      price: number;
      stock: number;
      imageUrl: string;
    },
  ) =>
    request<Product>(
      '/api/products',
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
      token,
    ),

  updateProduct: (
    token: string,
    productId: string,
    body: Partial<{
      sku: string;
      name: string;
      category: string;
      description: string;
      specs: string[];
      price: number;
      stock: number;
      imageUrl: string;
      active: boolean;
    }>,
  ) =>
    request<Product>(
      `/api/products/${encodeURIComponent(productId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(body),
      },
      token,
    ),

  archiveProduct: (token: string, productId: string) =>
    request<{ id: string }>(
      `/api/products/${encodeURIComponent(productId)}`,
      { method: 'DELETE' },
      token,
    ),

  adoptDemoCatalog: (token: string) =>
    request<Product[]>('/api/vendor/adopt-demo', { method: 'POST' }, token),

  getVendorOrders: (token: string) => request<Order[]>('/api/vendor/orders', {}, token),

  updateOrderStatus: (token: string, orderId: string, status: OrderStatus) =>
    request<Order>(
      `/api/orders/${encodeURIComponent(orderId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
      token,
    ),

  getVendorAnalytics: (token: string) =>
    request<VendorAnalytics>('/api/vendor/analytics', {}, token),

  getAdminOverview: (token: string) => request<AdminOverview>('/api/admin/overview', {}, token),

  getAdminUsers: (token: string) => request<PublicUser[]>('/api/admin/users', {}, token),

  updateAdminUser: (
    token: string,
    userId: string,
    body: { role?: 'customer' | 'vendor' | 'admin'; status?: 'active' | 'suspended' },
  ) =>
    request<PublicUser>(
      `/api/admin/users/${encodeURIComponent(userId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      },
      token,
    ),

  getAdminOrders: (token: string) => request<Order[]>('/api/admin/orders', {}, token),

  rawCall: async (
    method: string,
    endpoint: string,
    body?: string,
    token?: string | null,
  ): Promise<{ status: number; data: unknown }> => {
    const headers: Record<string, string> = {};
    if (body) headers['Content-Type'] = 'application/json';
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(endpoint, {
      method,
      headers,
      body: body && method !== 'GET' ? body : undefined,
    });
    const data = await res.json().catch(() => ({ message: 'Non-JSON response' }));
    return { status: res.status, data };
  },
};
