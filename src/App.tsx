import { useCallback, useEffect, useState } from 'react';
import { ApiDocsView } from './components/ApiDocsView';
import { AuthModal } from './components/AuthModal';
import { CartDrawer, type CartEntry } from './components/CartDrawer';
import { CatalogView } from './components/CatalogView';
import { OrdersView } from './components/OrdersView';
import { TopBar, type NavTab } from './components/TopBar';
import { WorkspaceView } from './components/WorkspaceView';
import { api, type AuthSession, type BootstrapStatus } from './lib/api';
import type { Order, Product, PublicUser } from './shared/types';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('catalog');

  // Auth held strictly in React state (memory), never localStorage/sessionStorage
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [bootstrapStatus, setBootstrapStatus] = useState<BootstrapStatus>({
    adminExists: true,
    envPasscodeConfigured: false,
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Catalog state
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState('newest');

  // Cart & Orders state
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3500);
  }, []);

  const loadBootstrap = useCallback(async () => {
    try {
      const status = await api.getBootstrapStatus();
      setBootstrapStatus(status);
    } catch {
      // Non-blocking fallback
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const data = await api.getProducts({
        search: searchQuery,
        category: selectedCategory,
        inStock: inStockOnly,
        sort: sortBy,
      });
      setProducts(data.products);
      setCategories(data.categories);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Unable to load catalog');
    } finally {
      setCatalogLoading(false);
    }
  }, [searchQuery, selectedCategory, inStockOnly, sortBy]);

  const loadMyOrders = useCallback(async () => {
    if (!authToken) {
      setMyOrders([]);
      return;
    }
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const orders = await api.getMyOrders(authToken);
      setMyOrders(orders);
    } catch (err) {
      setOrdersError(err instanceof Error ? err.message : 'Unable to fetch orders');
    } finally {
      setOrdersLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadProducts();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [loadProducts]);

  useEffect(() => {
    if (authToken) {
      void loadMyOrders();
    } else {
      setMyOrders([]);
    }
  }, [authToken, loadMyOrders]);

  const handleAuthSuccess = (session: AuthSession) => {
    setCurrentUser(session.user);
    setAuthToken(session.token);
    void loadBootstrap();
    showToast(`Signed in as ${session.user.name} (${session.user.role})`);
  };

  const handleSignOut = () => {
    setCurrentUser(null);
    setAuthToken(null);
    setMyOrders([]);
    showToast('Signed out');
  };

  const handleAddToCart = (product: Product, quantity = 1) => {
    setCart((prev) => {
      const existing = prev.find((entry) => entry.product.id === product.id);
      if (existing) {
        return prev.map((entry) =>
          entry.product.id === product.id
            ? {
                ...entry,
                quantity: Math.min(product.stock, entry.quantity + quantity),
              }
            : entry,
        );
      }
      return [...prev, { product, quantity: Math.min(product.stock, quantity) }];
    });
    showToast(`Added ${product.name} to cart`);
  };

  const handleUpdateCartQty = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((item) => item.product.id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((item) => (item.product.id === productId ? { ...item, quantity } : item)),
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handlePlaceOrder = async (payload: {
    shippingAddress: string;
    paymentMethod: 'Invoice Net-30' | 'Corporate Card' | 'Cash on Delivery';
    notes: string;
  }) => {
    if (!authToken) {
      setAuthModalOpen(true);
      return;
    }
    const created = await api.createOrder(authToken, {
      items: cart.map((c) => ({ productId: c.product.id, quantity: c.quantity })),
      shippingAddress: payload.shippingAddress,
      paymentMethod: payload.paymentMethod,
      notes: payload.notes,
    });
    setCart([]);
    setCartOpen(false);
    setActiveTab('orders');
    await Promise.all([loadMyOrders(), loadProducts()]);
    showToast(`Order ${created.orderId} confirmed ($${created.totalAmount.toFixed(2)})`);
  };

  const handleCancelOrder = async (orderId: string) => {
    if (!authToken) return;
    await api.cancelMyOrder(authToken, orderId);
    await Promise.all([loadMyOrders(), loadProducts()]);
    showToast(`Order ${orderId} cancelled and stock restored`);
  };

  const cartCount = cart.reduce((sum, entry) => sum + entry.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#f7f7f5] text-stone-900">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        currentUser={currentUser}
        onOpenAuth={() => setAuthModalOpen(true)}
        onSignOut={handleSignOut}
      />

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-6 py-8 lg:py-12">
        {activeTab === 'catalog' && (
          <CatalogView
            products={products}
            categories={categories}
            loading={catalogLoading}
            error={catalogError}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            inStockOnly={inStockOnly}
            onInStockChange={setInStockOnly}
            sortBy={sortBy}
            onSortChange={setSortBy}
            onAddToCart={handleAddToCart}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'orders' && (
          <OrdersView
            currentUser={currentUser}
            orders={myOrders}
            loading={ordersLoading}
            error={ordersError}
            onRefresh={() => void loadMyOrders()}
            onCancelOrder={handleCancelOrder}
            onOpenAuth={() => setAuthModalOpen(true)}
            onBrowseCatalog={() => setActiveTab('catalog')}
          />
        )}

        {activeTab === 'workspace' && (
          <WorkspaceView
            currentUser={currentUser}
            token={authToken}
            bootstrapStatus={bootstrapStatus}
            onUserUpdated={(updated) => setCurrentUser(updated)}
            onAuthSession={handleAuthSuccess}
            onCatalogChanged={() => void loadProducts()}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {activeTab === 'api-docs' && (
          <ApiDocsView token={authToken} currentUser={currentUser} />
        )}
      </main>

      <footer className="border-t border-stone-200 bg-white">
        <div className="max-w-[1320px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-500">
          <div>Atelier Supply · Multi-Vendor Studio Hardware & Fulfillment</div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('catalog')}
              className="hover:text-stone-950 cursor-pointer"
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('workspace')}
              className="hover:text-stone-950 cursor-pointer"
            >
              Vendor & Admin Portal
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('api-docs')}
              className="hover:text-stone-950 cursor-pointer"
            >
              REST API Reference
            </button>
          </div>
        </div>
      </footer>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        currentUser={currentUser}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onPlaceOrder={handlePlaceOrder}
        onOpenAuth={() => {
          setCartOpen(false);
          setAuthModalOpen(true);
        }}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        bootstrapStatus={bootstrapStatus}
        onSuccess={handleAuthSuccess}
      />

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-stone-950 text-white text-xs font-medium px-4 py-3 rounded-lg shadow-lg border border-stone-800">
          {toast}
        </div>
      )}
    </div>
  );
}
