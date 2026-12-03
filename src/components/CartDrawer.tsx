import { useState, type FormEvent } from 'react';
import { Trash2, X } from 'lucide-react';
import type { Product, PublicUser } from '../shared/types';

export interface CartEntry {
  product: Product;
  quantity: number;
}

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartEntry[];
  currentUser: PublicUser | null;
  onUpdateQty: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onPlaceOrder: (payload: {
    shippingAddress: string;
    paymentMethod: 'Invoice Net-30' | 'Corporate Card' | 'Cash on Delivery';
    notes: string;
  }) => Promise<void>;
  onOpenAuth: () => void;
}

export function CartDrawer({
  open,
  onClose,
  items,
  currentUser,
  onUpdateQty,
  onRemoveItem,
  onPlaceOrder,
  onOpenAuth,
}: CartDrawerProps) {
  const [shippingAddress, setShippingAddress] = useState(
    currentUser?.location ? `${currentUser.company || currentUser.name}, ${currentUser.location}` : '',
  );
  const [paymentMethod, setPaymentMethod] = useState<
    'Invoice Net-30' | 'Corporate Card' | 'Cash on Delivery'
  >('Corporate Card');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const subtotal = items.reduce((sum, entry) => sum + entry.product.price * entry.quantity, 0);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    if (shippingAddress.trim().length < 6) {
      setError('Please enter a complete shipping street & city address.');
      return;
    }
    setSubmitting(true);
    try {
      await onPlaceOrder({
        shippingAddress: shippingAddress.trim(),
        paymentMethod,
        notes: notes.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit order');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex justify-end"
      onClick={onClose}
    >
      <aside
        className="bg-white w-full max-w-md h-full flex flex-col justify-between border-l border-stone-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-stone-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-stone-950">Order Cart</h2>
            <p className="text-xs text-stone-500 tabular-nums">
              {items.reduce((acc, i) => acc + i.quantity, 0)} items selected
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="p-2 text-stone-500 hover:text-stone-950 rounded-lg hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {items.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <p className="text-sm font-medium text-stone-900">Your cart is empty</p>
              <p className="text-xs text-stone-500">
                Add studio hardware from the catalog to build a purchase order.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {items.map(({ product, quantity }) => (
                <div key={product.id} className="py-4 flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="text-sm font-semibold text-stone-950 truncate">
                      {product.name}
                    </div>
                    <div className="text-xs text-stone-500 font-mono tabular-nums">
                      {product.sku} · ${product.price.toFixed(2)} each
                    </div>
                    <div className="flex items-center gap-2 pt-2">
                      <div className="flex items-center border border-stone-200 rounded-md">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(product.id, quantity - 1)}
                          className="px-2.5 py-1 text-xs font-medium hover:bg-stone-100 cursor-pointer"
                        >
                          -
                        </button>
                        <span className="px-2.5 py-1 text-xs font-mono tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQty(product.id, Math.min(product.stock, quantity + 1))
                          }
                          className="px-2.5 py-1 text-xs font-medium hover:bg-stone-100 cursor-pointer"
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(product.id)}
                        aria-label={`Remove ${product.name}`}
                        className="p-1.5 text-stone-400 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="text-sm font-semibold font-mono tabular-nums text-stone-950 shrink-0">
                    ${(product.price * quantity).toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          )}

          {items.length > 0 && (
            <form id="checkout-form" onSubmit={handleSubmit} className="space-y-4 pt-4 border-t border-stone-200">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-stone-700">
                  Shipping Address
                </label>
                <input
                  type="text"
                  required
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="42 Connaught Place, New Delhi, India"
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-stone-700">
                  Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(
                      e.target.value as 'Invoice Net-30' | 'Corporate Card' | 'Cash on Delivery',
                    )
                  }
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg bg-white focus:outline-none focus:border-blue-700"
                >
                  <option value="Corporate Card">Corporate Card</option>
                  <option value="Invoice Net-30">Invoice Net-30</option>
                  <option value="Cash on Delivery">Cash on Delivery</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-stone-700">
                  Delivery Notes (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Loading dock hours or studio contact"
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-lg text-xs">
                  {error}
                </div>
              )}
            </form>
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 border-t border-stone-200 bg-stone-50 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-stone-600">Total Amount</span>
              <span className="text-xl font-bold font-mono tabular-nums text-stone-950">
                ${subtotal.toFixed(2)}
              </span>
            </div>

            {currentUser ? (
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-stone-950 rounded-lg hover:bg-blue-700 disabled:bg-stone-400 transition-colors cursor-pointer"
              >
                {submitting ? 'Submitting Order...' : 'Place Order'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
              >
                Sign In to Complete Checkout
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
