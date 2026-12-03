import { useEffect, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import {
  api,
  type AdminOverview,
  type AuthSession,
  type BootstrapStatus,
  type VendorAnalytics,
} from '../lib/api';
import type { Order, OrderStatus, Product, PublicUser } from '../shared/types';

interface WorkspaceViewProps {
  currentUser: PublicUser | null;
  token: string | null;
  bootstrapStatus: BootstrapStatus;
  onUserUpdated: (user: PublicUser) => void;
  onAuthSession: (session: AuthSession) => void;
  onCatalogChanged: () => void;
  onOpenAuth: () => void;
}

const STUDIO_IMAGES = [
  { label: 'Task Lamp', url: '/src/assets/images/product_task_lamp_1796321659418.jpg' },
  { label: 'Rotary Keypad', url: '/src/assets/images/product_macro_pad_1796321658918.jpg' },
  { label: 'Acoustic Tiles', url: '/src/assets/images/product_acoustic_panel_1796321659562.jpg' },
  { label: 'Monitor Riser', url: '/src/assets/images/product_monitor_riser_1796321659849.jpg' },
  { label: 'Studio Dock', url: '/src/assets/images/product_studio_dock_1796321659917.jpg' },
  { label: 'Studio Suite', url: '/src/assets/images/hero_studio_desk_1796321659063.jpg' },
];

export function WorkspaceView({
  currentUser,
  token,
  bootstrapStatus,
  onUserUpdated,
  onAuthSession,
  onCatalogChanged,
  onOpenAuth,
}: WorkspaceViewProps) {
  // Profile state
  const [profileName, setProfileName] = useState(currentUser?.name || '');
  const [profileCompany, setProfileCompany] = useState(currentUser?.company || '');
  const [profileLocation, setProfileLocation] = useState(currentUser?.location || '');
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  // Vendor state
  const [vendorProducts, setVendorProducts] = useState<Product[]>([]);
  const [vendorOrders, setVendorOrders] = useState<Order[]>([]);
  const [vendorAnalytics, setVendorAnalytics] = useState<VendorAnalytics | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [sku, setSku] = useState('');
  const [prodName, setProdName] = useState('');
  const [category, setCategory] = useState('Lighting');
  const [description, setDescription] = useState('');
  const [specsText, setSpecsText] = useState('');
  const [price, setPrice] = useState('240');
  const [stock, setStock] = useState('12');
  const [imageUrl, setImageUrl] = useState(STUDIO_IMAGES[0]!.url);

  // Admin state
  const [adminOverview, setAdminOverview] = useState<AdminOverview | null>(null);
  const [adminUsers, setAdminUsers] = useState<PublicUser[]>([]);
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);

  // First-run admin claim inline form
  const [claimName, setClaimName] = useState('');
  const [claimEmail, setClaimEmail] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [claimPasscode, setClaimPasscode] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setProfileName(currentUser?.name || '');
    setProfileCompany(currentUser?.company || '');
    setProfileLocation(currentUser?.location || '');
  }, [currentUser]);

  const loadRoleData = async () => {
    if (!token || !currentUser) return;
    setLoading(true);
    setError(null);
    try {
      if (currentUser.role === 'vendor') {
        const [prods, ords, stats] = await Promise.all([
          api.getVendorProducts(token),
          api.getVendorOrders(token),
          api.getVendorAnalytics(token),
        ]);
        setVendorProducts(prods);
        setVendorOrders(ords);
        setVendorAnalytics(stats);
      } else if (currentUser.role === 'admin') {
        const [overview, users, orders, prods] = await Promise.all([
          api.getAdminOverview(token),
          api.getAdminUsers(token),
          api.getAdminOrders(token),
          api.getVendorProducts(token),
        ]);
        setAdminOverview(overview);
        setAdminUsers(users);
        setAdminOrders(orders);
        setVendorProducts(prods);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load workspace data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRoleData();
  }, [currentUser?.id, currentUser?.role, token]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setProfileNotice(null);
    setError(null);
    try {
      const updated = await api.updateProfile(token, {
        name: profileName,
        company: profileCompany,
        location: profileLocation,
      });
      onUserUpdated(updated);
      setProfileNotice('Profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile');
    }
  };

  const resetProductForm = () => {
    setEditingProductId(null);
    setSku('');
    setProdName('');
    setCategory('Lighting');
    setDescription('');
    setSpecsText('');
    setPrice('240');
    setStock('12');
    setImageUrl(STUDIO_IMAGES[0]!.url);
    setShowProductForm(false);
  };

  const startEditProduct = (product: Product) => {
    setEditingProductId(product.id);
    setSku(product.sku);
    setProdName(product.name);
    setCategory(product.category);
    setDescription(product.description);
    setSpecsText(product.specs.join(', '));
    setPrice(String(product.price));
    setStock(String(product.stock));
    setImageUrl(product.imageUrl);
    setShowProductForm(true);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError(null);
    const payload = {
      sku: sku.trim(),
      name: prodName.trim(),
      category: category.trim(),
      description: description.trim(),
      specs: specsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      price: Number(price),
      stock: Number(stock),
      imageUrl,
    };
    try {
      if (editingProductId) {
        await api.updateProduct(token, editingProductId, payload);
      } else {
        await api.createProduct(token, payload);
      }
      resetProductForm();
      await loadRoleData();
      onCatalogChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product');
    }
  };

  const handleArchiveProduct = async (productId: string) => {
    if (!token) return;
    setError(null);
    try {
      await api.archiveProduct(token, productId);
      await loadRoleData();
      onCatalogChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to archive product');
    }
  };

  const handleAdoptDemo = async () => {
    if (!token) return;
    setError(null);
    try {
      await api.adoptDemoCatalog(token);
      await loadRoleData();
      onCatalogChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to adopt starter SKUs');
    }
  };

  const handleOrderStatusChange = async (orderId: string, status: OrderStatus) => {
    if (!token) return;
    setError(null);
    try {
      await api.updateOrderStatus(token, orderId, status);
      await loadRoleData();
      onCatalogChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update order status');
    }
  };

  const handleToggleUserStatus = async (user: PublicUser) => {
    if (!token) return;
    setError(null);
    try {
      await api.updateAdminUser(token, user.id, {
        status: user.status === 'active' ? 'suspended' : 'active',
      });
      await loadRoleData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update user status');
    }
  };

  const handleChangeUserRole = async (userId: string, role: 'customer' | 'vendor' | 'admin') => {
    if (!token) return;
    setError(null);
    try {
      await api.updateAdminUser(token, userId, { role });
      await loadRoleData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update user role');
    }
  };

  const handleClaimAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const session = await api.claimAdmin({
        name: claimName,
        email: claimEmail,
        password: claimPassword,
        passcode: claimPasscode,
      });
      onAuthSession(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to claim admin account');
    }
  };

  if (!currentUser) {
    return (
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="bg-white border border-stone-200 rounded-xl p-8 md:p-10 space-y-4">
          <h1 className="text-2xl font-bold text-stone-950">Role-Based Workspace</h1>
          <p className="text-sm text-stone-600 leading-relaxed">
            Atelier Supply separates responsibilities across three actors: Customers place and track
            orders, Vendors manage product SKUs and order fulfillment, and Administrators oversee
            platform users and audit trails.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-5 py-2.5 text-sm font-medium text-white bg-stone-950 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Sign In or Register as Customer / Vendor
            </button>
          </div>
        </div>

        {!bootstrapStatus.adminExists && (
          <form
            onSubmit={handleClaimAdmin}
            className="bg-white border border-stone-200 rounded-xl p-8 space-y-5"
          >
            <div>
              <h2 className="text-lg font-bold text-stone-950">First-Run Administrator Claim</h2>
              <p className="text-xs text-stone-500 mt-1">
                No administrator account has been configured yet. Claim the first Admin login with
                your chosen credentials.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-stone-700">Admin Name</label>
                <input
                  type="text"
                  required
                  value={claimName}
                  onChange={(e) => setClaimName(e.target.value)}
                  placeholder="Platform Lead"
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-stone-700">Admin Email</label>
                <input
                  type="email"
                  required
                  value={claimEmail}
                  onChange={(e) => setClaimEmail(e.target.value)}
                  placeholder="admin@ateliersupply.com"
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-stone-700">
                  Password (min 8 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={claimPassword}
                  onChange={(e) => setClaimPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>
              {bootstrapStatus.envPasscodeConfigured && (
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-stone-700">
                    Server ADMIN_PASSCODE
                  </label>
                  <input
                    type="password"
                    required
                    value={claimPasscode}
                    onChange={(e) => setClaimPasscode(e.target.value)}
                    placeholder="ADMIN_PASSCODE"
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>
              )}
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-lg text-xs">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="px-5 py-2.5 text-sm font-medium text-white bg-stone-950 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Claim Administrator Account
            </button>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Header Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
        <div>
          <div className="text-xs text-stone-500">
            Role: <span className="font-semibold text-stone-900 capitalize">{currentUser.role}</span>
            <span aria-hidden="true"> · </span>
            <span className="font-mono">{currentUser.id}</span>
          </div>
          <h1 className="text-2xl font-bold text-stone-950 mt-1">{currentUser.name}</h1>
        </div>
        <div className="text-xs text-stone-500">
          {currentUser.company} · {currentUser.location}
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-lg text-sm">
          {error}
        </div>
      )}

      {/* Profile Management Section (All Authenticated Roles) */}
      <section className="bg-white border border-stone-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-stone-950">Account Profile</h2>
            <p className="text-xs text-stone-500">
              Updates persist via PUT /api/users/profile
            </p>
          </div>
          {profileNotice && (
            <span className="text-xs font-medium text-emerald-700">{profileNotice}</span>
          )}
        </div>

        <form onSubmit={handleSaveProfile} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-stone-700">Full Name</label>
            <input
              type="text"
              required
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-stone-700">Company / Studio</label>
            <input
              type="text"
              value={profileCompany}
              onChange={(e) => setProfileCompany(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-stone-700">Location</label>
            <input
              type="text"
              value={profileLocation}
              onChange={(e) => setProfileLocation(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-sm font-medium text-white bg-stone-950 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
          >
            Save Profile
          </button>
        </form>
      </section>

      {/* Customer Role Guidance */}
      {currentUser.role === 'customer' && (
        <section className="bg-white border border-stone-200 rounded-xl p-6 space-y-2">
          <h2 className="text-base font-semibold text-stone-950">Buyer Account Permissions</h2>
          <p className="text-sm text-stone-600">
            As a Customer, you can browse the marketplace catalog, place orders via Cart Checkout,
            and monitor or cancel pending orders in the Orders tab. To test Vendor SKU management,
            register a Vendor account; to test platform governance, sign in as Admin.
          </p>
        </section>
      )}

      {/* Vendor Workspace */}
      {currentUser.role === 'vendor' && (
        <div className="space-y-8">
          {vendorAnalytics && (
            <section className="grid grid-cols-2 lg:grid-cols-4 border border-stone-200 bg-white rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-stone-200">
              <div className="p-6">
                <div className="text-xs text-stone-500 mb-1">Active SKUs</div>
                <div className="text-2xl font-semibold tabular-nums text-stone-950">
                  {vendorAnalytics.activeSkus}
                </div>
              </div>
              <div className="p-6">
                <div className="text-xs text-stone-500 mb-1">Gross Revenue</div>
                <div className="text-2xl font-semibold font-mono tabular-nums text-stone-950">
                  ${vendorAnalytics.revenue.toFixed(2)}
                </div>
              </div>
              <div className="p-6">
                <div className="text-xs text-stone-500 mb-1">Units Sold</div>
                <div className="text-2xl font-semibold tabular-nums text-stone-950">
                  {vendorAnalytics.unitsSold}
                </div>
              </div>
              <div className="p-6">
                <div className="text-xs text-stone-500 mb-1">Pending Fulfillment</div>
                <div className="text-2xl font-semibold tabular-nums text-stone-950">
                  {vendorAnalytics.pendingOrders}
                </div>
              </div>
            </section>
          )}

          {/* Vendor Inventory CRUD */}
          <section className="bg-white border border-stone-200 rounded-xl overflow-hidden">
            <div className="p-6 border-b border-stone-200 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-stone-950">Vendor Catalog Inventory</h2>
                <p className="text-xs text-stone-500">
                  Create, update, or archive hardware SKUs owned by your studio.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {vendorProducts.filter((p) => p.active).length === 0 && (
                  <button
                    type="button"
                    onClick={() => void handleAdoptDemo()}
                    className="px-3.5 py-2 text-xs font-medium text-stone-800 bg-stone-100 rounded-lg hover:bg-stone-200 transition-colors cursor-pointer"
                  >
                    Adopt Starter SKUs
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    resetProductForm();
                    setShowProductForm((prev) => !prev);
                  }}
                  className="px-4 py-2 text-xs font-medium text-white bg-stone-950 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Product
                </button>
              </div>
            </div>

            {showProductForm && (
              <form
                onSubmit={handleSaveProduct}
                className="p-6 bg-stone-50 border-b border-stone-200 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-stone-950">
                    {editingProductId ? 'Edit Product SKU' : 'Create New Product SKU'}
                  </h3>
                  <button
                    type="button"
                    onClick={resetProductForm}
                    className="text-xs text-stone-500 hover:text-stone-950 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">SKU Code</label>
                    <input
                      type="text"
                      required
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      placeholder="ST-LAMP-09"
                      className="w-full px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg"
                    />
                  </div>
                  <div className="md:col-span-2 space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Product Name</label>
                    <input
                      type="text"
                      required
                      value={prodName}
                      onChange={(e) => setProdName(e.target.value)}
                      placeholder="Machined Studio Lamp"
                      className="w-full px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Category</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg"
                    >
                      <option value="Lighting">Lighting</option>
                      <option value="Input Hardware">Input Hardware</option>
                      <option value="Acoustics">Acoustics</option>
                      <option value="Desk Architecture">Desk Architecture</option>
                      <option value="Connectivity">Connectivity</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Price (USD)</label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Stock Qty</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Studio Photo</label>
                    <select
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg"
                    >
                      {STUDIO_IMAGES.map((img) => (
                        <option key={img.url} value={img.url}>
                          {img.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Description</label>
                    <input
                      type="text"
                      required
                      minLength={10}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Concise architectural hardware overview..."
                      className="w-full px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">
                      Specs (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={specsText}
                      onChange={(e) => setSpecsText(e.target.value)}
                      placeholder="6061 Aluminum, USB-C PD, 2-year warranty"
                      className="w-full px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-medium text-white bg-stone-950 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
                >
                  {editingProductId ? 'Update SKU' : 'Publish SKU to Catalog'}
                </button>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-stone-50 border-b border-stone-200 text-xs text-stone-500">
                  <tr>
                    <th className="py-3 px-6 font-medium">SKU</th>
                    <th className="py-3 px-4 font-medium">Product</th>
                    <th className="py-3 px-4 font-medium">Category</th>
                    <th className="py-3 px-4 font-medium text-right">Price</th>
                    <th className="py-3 px-4 font-medium text-right">Stock</th>
                    <th className="py-3 px-6 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {vendorProducts.filter((p) => p.active).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 px-6 text-center text-stone-500 text-xs">
                        {loading
                          ? 'Loading inventory...'
                          : 'No SKUs yet. Click "New Product" or "Adopt Starter SKUs" to populate your catalog.'}
                      </td>
                    </tr>
                  ) : (
                    vendorProducts
                      .filter((p) => p.active)
                      .map((p) => (
                        <tr key={p.id} className="hover:bg-stone-50/60">
                          <td className="py-3 px-6 font-mono text-xs text-stone-600">{p.sku}</td>
                          <td className="py-3 px-4 font-medium text-stone-950">{p.name}</td>
                          <td className="py-3 px-4 text-stone-600">{p.category}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            ${p.price.toFixed(2)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">{p.stock}</td>
                          <td className="py-3 px-6 text-right space-x-2">
                            <button
                              type="button"
                              onClick={() => startEditProduct(p)}
                              aria-label={`Edit ${p.name}`}
                              className="p-1.5 text-stone-500 hover:text-stone-950 inline-flex cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleArchiveProduct(p.id)}
                              aria-label={`Archive ${p.name}`}
                              className="p-1.5 text-stone-500 hover:text-red-700 inline-flex cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Vendor Order Fulfillment */}
          <section className="bg-white border border-stone-200 rounded-xl overflow-hidden">
            <div className="p-6 border-b border-stone-200">
              <h2 className="text-lg font-bold text-stone-950">Fulfillment Queue</h2>
              <p className="text-xs text-stone-500">
                Advance order fulfillment stages via PATCH /api/orders/:id/status
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-stone-50 border-b border-stone-200 text-xs text-stone-500">
                  <tr>
                    <th className="py-3 px-6 font-medium">Order ID</th>
                    <th className="py-3 px-4 font-medium">Buyer</th>
                    <th className="py-3 px-4 font-medium">Destination</th>
                    <th className="py-3 px-4 font-medium text-right">Total</th>
                    <th className="py-3 px-6 font-medium text-right">Fulfillment Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {vendorOrders.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 px-6 text-center text-stone-500 text-xs">
                        No incoming orders for your SKUs yet.
                      </td>
                    </tr>
                  ) : (
                    vendorOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-stone-50/60">
                        <td className="py-3 px-6 font-mono text-xs font-semibold">{order.id}</td>
                        <td className="py-3 px-4">{order.customerName}</td>
                        <td className="py-3 px-4 text-stone-600 max-w-xs truncate">
                          {order.shippingAddress}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          ${order.totalAmount.toFixed(2)}
                        </td>
                        <td className="py-3 px-6 text-right">
                          <select
                            value={order.status}
                            disabled={order.status === 'Delivered' || order.status === 'Cancelled'}
                            onChange={(e) =>
                              void handleOrderStatusChange(order.id, e.target.value as OrderStatus)
                            }
                            className="px-2.5 py-1.5 text-xs bg-white border border-stone-200 rounded-lg disabled:bg-stone-100"
                          >
                            <option value="Pending">Pending</option>
                            <option value="Processing">Processing</option>
                            <option value="Shipped">Shipped</option>
                            <option value="Delivered">Delivered</option>
                            <option value="Cancelled">Cancelled</option>
                          </select>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Admin Governance Console */}
      {currentUser.role === 'admin' && adminOverview && (
        <div className="space-y-8">
          <section className="grid grid-cols-2 lg:grid-cols-4 border border-stone-200 bg-white rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-stone-200">
            <div className="p-6">
              <div className="text-xs text-stone-500 mb-1">Registered Accounts</div>
              <div className="text-2xl font-semibold tabular-nums text-stone-950">
                {adminOverview.totalUsers}
              </div>
            </div>
            <div className="p-6">
              <div className="text-xs text-stone-500 mb-1">Active Vendors</div>
              <div className="text-2xl font-semibold tabular-nums text-stone-950">
                {adminOverview.vendorCount}
              </div>
            </div>
            <div className="p-6">
              <div className="text-xs text-stone-500 mb-1">Total Orders</div>
              <div className="text-2xl font-semibold tabular-nums text-stone-950">
                {adminOverview.totalOrders}
              </div>
            </div>
            <div className="p-6">
              <div className="text-xs text-stone-500 mb-1">Platform GMV</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-stone-950">
                ${adminOverview.totalRevenue.toFixed(2)}
              </div>
            </div>
          </section>

          {/* Users Governance Table */}
          <section className="bg-white border border-stone-200 rounded-xl overflow-hidden">
            <div className="p-6 border-b border-stone-200">
              <h2 className="text-lg font-bold text-stone-950">User & Role Governance</h2>
              <p className="text-xs text-stone-500">
                Manage roles and account access via PATCH /api/admin/users/:id
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-stone-50 border-b border-stone-200 text-xs text-stone-500">
                  <tr>
                    <th className="py-3 px-6 font-medium">Name</th>
                    <th className="py-3 px-4 font-medium">Email</th>
                    <th className="py-3 px-4 font-medium">Role</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-6 font-medium text-right">Access Control</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {adminUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-stone-50/60">
                      <td className="py-3 px-6 font-medium text-stone-950">{user.name}</td>
                      <td className="py-3 px-4 text-stone-600">{user.email}</td>
                      <td className="py-3 px-4">
                        <select
                          value={user.role}
                          disabled={user.id === currentUser.id}
                          onChange={(e) =>
                            void handleChangeUserRole(
                              user.id,
                              e.target.value as 'customer' | 'vendor' | 'admin',
                            )
                          }
                          className="px-2 py-1 text-xs border border-stone-200 rounded-md bg-white disabled:bg-stone-100"
                        >
                          <option value="customer">customer</option>
                          <option value="vendor">vendor</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-xs font-medium ${
                            user.status === 'active' ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {user.status === 'active' ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="py-3 px-6 text-right">
                        <button
                          type="button"
                          disabled={user.id === currentUser.id}
                          onClick={() => void handleToggleUserStatus(user)}
                          className="px-3 py-1.5 text-xs font-medium border border-stone-200 rounded-lg hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
                        >
                          {user.status === 'active' ? 'Suspend' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* All Marketplace Orders */}
          <section className="bg-white border border-stone-200 rounded-xl overflow-hidden">
            <div className="p-6 border-b border-stone-200">
              <h2 className="text-lg font-bold text-stone-950">Global Order Oversight</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-stone-50 border-b border-stone-200 text-xs text-stone-500">
                  <tr>
                    <th className="py-3 px-6 font-medium">Order ID</th>
                    <th className="py-3 px-4 font-medium">Customer</th>
                    <th className="py-3 px-4 font-medium text-right">Items</th>
                    <th className="py-3 px-4 font-medium text-right">Total</th>
                    <th className="py-3 px-6 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {adminOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-stone-50/60">
                      <td className="py-3 px-6 font-mono text-xs font-semibold">{order.id}</td>
                      <td className="py-3 px-4">{order.customerName}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{order.items.length}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        ${order.totalAmount.toFixed(2)}
                      </td>
                      <td className="py-3 px-6 text-right">
                        <select
                          value={order.status}
                          disabled={order.status === 'Delivered' || order.status === 'Cancelled'}
                          onChange={(e) =>
                            void handleOrderStatusChange(order.id, e.target.value as OrderStatus)
                          }
                          className="px-2.5 py-1.5 text-xs bg-white border border-stone-200 rounded-lg disabled:bg-stone-100"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Processing">Processing</option>
                          <option value="Shipped">Shipped</option>
                          <option value="Delivered">Delivered</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Audit Trail */}
          <section className="bg-white border border-stone-200 rounded-xl overflow-hidden">
            <div className="p-6 border-b border-stone-200">
              <h2 className="text-lg font-bold text-stone-950">System Audit Trail</h2>
            </div>
            <div className="divide-y divide-stone-100">
              {adminOverview.recentAuditLogs.map((log) => (
                <div
                  key={log.id}
                  className="py-3 px-6 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-semibold text-stone-900">{log.action}</span>
                    <span className="text-stone-600">{log.resource}</span>
                  </div>
                  <div className="text-stone-500 font-mono tabular-nums">
                    {log.actorEmail} · {new Date(log.createdAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
