import { RefreshCw, ShoppingBag } from 'lucide-react';
import type { Order, OrderStatus, PublicUser } from '../shared/types';

interface OrdersViewProps {
  currentUser: PublicUser | null;
  orders: Order[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onCancelOrder: (orderId: string) => Promise<void>;
  onOpenAuth: () => void;
  onBrowseCatalog: () => void;
}

const TIMELINE_STEPS: OrderStatus[] = ['Pending', 'Processing', 'Shipped', 'Delivered'];

function statusColorClass(status: OrderStatus): string {
  switch (status) {
    case 'Delivered':
      return 'text-emerald-700';
    case 'Shipped':
      return 'text-blue-700';
    case 'Processing':
      return 'text-amber-700';
    case 'Cancelled':
      return 'text-red-700';
    default:
      return 'text-stone-700';
  }
}

export function OrdersView({
  currentUser,
  orders,
  loading,
  error,
  onRefresh,
  onCancelOrder,
  onOpenAuth,
  onBrowseCatalog,
}: OrdersViewProps) {
  if (!currentUser) {
    return (
      <div className="bg-white border border-stone-200 rounded-xl p-12 text-center max-w-2xl mx-auto space-y-4">
        <ShoppingBag className="w-8 h-8 text-stone-400 mx-auto stroke-[1.5]" />
        <h2 className="text-2xl font-bold text-stone-950">Sign in to track your orders</h2>
        <p className="text-sm text-stone-600 leading-relaxed">
          Register a Customer account or sign in to view live fulfillment stages, itemized receipts,
          and manage pending hardware orders.
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-5 py-2.5 text-sm font-medium text-white bg-stone-950 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
          >
            Sign In or Create Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
        <div>
          <h1 className="text-2xl font-bold text-stone-950">My Orders</h1>
          <p className="text-sm text-stone-600">
            Order tracking and receipts for {currentUser.name} · {currentUser.email}
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="px-4 py-2 text-xs font-medium text-stone-800 bg-white border border-stone-200 rounded-lg hover:bg-stone-100 transition-colors flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Orders
        </button>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-lg text-sm">
          {error}
        </div>
      )}

      {loading && orders.length === 0 ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-36 bg-white border border-stone-200 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-12 text-center space-y-3">
          <h3 className="text-lg font-semibold text-stone-900">No orders placed yet</h3>
          <p className="text-sm text-stone-500 max-w-md mx-auto">
            Add hardware items from the storefront catalog to place your first order.
          </p>
          <button
            type="button"
            onClick={onBrowseCatalog}
            className="px-4 py-2 text-xs font-medium text-white bg-stone-950 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
          >
            Browse Catalog
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const stepIndex = TIMELINE_STEPS.indexOf(order.status);
            return (
              <article
                key={order.id}
                className="bg-white border border-stone-200 rounded-xl p-6 space-y-5"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-stone-100">
                  <div className="space-y-1">
                    <div className="flex items-center gap-3 text-xs text-stone-500">
                      <span className="font-mono font-semibold text-stone-950">{order.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>{new Date(order.createdAt).toLocaleDateString()}</span>
                      <span aria-hidden="true">·</span>
                      <span>{order.paymentMethod}</span>
                    </div>
                    <div className="text-sm text-stone-700">Ship to: {order.shippingAddress}</div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className={`text-sm font-semibold ${statusColorClass(order.status)}`}>
                        Status: {order.status}
                      </div>
                      <div className="text-lg font-semibold font-mono tabular-nums text-stone-950">
                        ${order.totalAmount.toFixed(2)}
                      </div>
                    </div>

                    {order.status === 'Pending' && (
                      <button
                        type="button"
                        onClick={() => void onCancelOrder(order.id)}
                        className="px-3.5 py-2 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors cursor-pointer"
                      >
                        Cancel Order
                      </button>
                    )}
                  </div>
                </div>

                {/* Order Progress Bar (non-cancelled) */}
                {order.status !== 'Cancelled' && (
                  <div className="grid grid-cols-4 gap-2 text-xs">
                    {TIMELINE_STEPS.map((step, idx) => {
                      const reached = stepIndex >= idx;
                      return (
                        <div key={step} className="space-y-1.5">
                          <div
                            className={`h-1.5 rounded-full ${
                              reached ? 'bg-stone-950' : 'bg-stone-200'
                            }`}
                          />
                          <div
                            className={
                              reached ? 'text-stone-950 font-medium' : 'text-stone-400'
                            }
                          >
                            {step}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Itemized Line Items */}
                <div className="divide-y divide-stone-100">
                  {order.items.map((item) => (
                    <div
                      key={`${order.id}-${item.productId}`}
                      className="py-2.5 flex items-center justify-between gap-4 text-sm"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-stone-900">{item.name}</span>
                        <span className="text-stone-400 mx-2">·</span>
                        <span className="font-mono text-xs text-stone-500">{item.sku}</span>
                        <span className="text-stone-400 mx-2">·</span>
                        <span className="text-stone-600 tabular-nums">Qty {item.quantity}</span>
                      </div>
                      <div className="font-mono tabular-nums text-stone-900 shrink-0">
                        ${item.lineTotal.toFixed(2)}
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
