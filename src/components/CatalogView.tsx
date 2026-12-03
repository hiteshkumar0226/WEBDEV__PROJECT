import { useState } from 'react';
import { Package, Plus, Search, X } from 'lucide-react';
import type { Product } from '../shared/types';

interface CatalogViewProps {
  products: Product[];
  categories: string[];
  loading: boolean;
  error: string | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategory: string;
  onCategoryChange: (cat: string) => void;
  inStockOnly: boolean;
  onInStockChange: (val: boolean) => void;
  sortBy: string;
  onSortChange: (sort: string) => void;
  onAddToCart: (product: Product, quantity?: number) => void;
  onNavigateTab: (tab: 'workspace' | 'api-docs') => void;
}

const HERO_IMAGE = '/src/assets/images/hero_studio_desk_1796321659063.jpg';

function ProductImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className="w-full h-full bg-stone-100 flex flex-col items-center justify-center text-stone-400 p-6 text-center">
        <Package className="w-8 h-8 mb-2 stroke-[1.5]" />
        <span className="text-xs font-medium text-stone-500">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
    />
  );
}

export function CatalogView({
  products,
  categories,
  loading,
  error,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  inStockOnly,
  onInStockChange,
  sortBy,
  onSortChange,
  onAddToCart,
  onNavigateTab,
}: CatalogViewProps) {
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [modalQty, setModalQty] = useState(1);

  const openDetail = (product: Product) => {
    setActiveProduct(product);
    setModalQty(1);
  };

  const totalUnitsInStock = products.reduce((sum, p) => sum + p.stock, 0);
  const uniqueVendors = new Set(products.map((p) => p.vendorName)).size;

  return (
    <div className="space-y-12">
      {/* Split Architectural Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-white border border-stone-200 rounded-xl overflow-hidden">
        <div className="lg:col-span-6 p-8 lg:p-12 flex flex-col justify-between gap-8">
          <div className="space-y-5">
            <p className="text-xs font-medium text-stone-500 tracking-wide">
              Direct Studio Procurement · Multi-Vendor Hardware
            </p>
            <h1 className="text-3xl lg:text-[42px] font-bold tracking-tight text-stone-950 leading-[1.12]">
              Precision Studio Hardware, Built to Order
            </h1>
            <p className="text-base text-stone-600 leading-relaxed max-w-xl">
              Equip architecture practices, engineering desks, and acoustic workspaces with
              verified hardware directly from independent industrial studios. Real-time stock
              reservation, role-based fulfillment, and itemized invoicing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="#catalog-grid"
              className="px-5 py-2.5 text-sm font-medium text-white bg-stone-950 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              Browse Catalog
            </a>
            <button
              type="button"
              onClick={() => onNavigateTab('workspace')}
              className="px-5 py-2.5 text-sm font-medium text-stone-900 bg-stone-100 rounded-lg hover:bg-stone-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Role Workspace
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('api-docs')}
              className="px-4 py-2.5 text-sm font-medium text-stone-600 hover:text-stone-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Inspect API Docs
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 min-h-[280px] lg:min-h-[400px] bg-stone-100 relative">
          <img
            src={HERO_IMAGE}
            alt="Sunlit architectural desk with anodized aluminum lamp, rotary keypad, walnut riser, and acoustic wall panels"
            referrerPolicy="no-referrer"
            className="w-full h-full lg:absolute lg:inset-0 object-cover"
          />
        </div>
      </section>

      {/* Full-Width 4-Column Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border border-stone-200 bg-white rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-stone-200">
        <div className="p-6">
          <div className="text-xs text-stone-500 mb-1">Active Catalog SKUs</div>
          <div className="text-2xl font-semibold text-stone-950 tabular-nums">
            {products.length}
          </div>
        </div>
        <div className="p-6">
          <div className="text-xs text-stone-500 mb-1">Units Ready to Ship</div>
          <div className="text-2xl font-semibold text-stone-950 tabular-nums">
            {totalUnitsInStock}
          </div>
        </div>
        <div className="p-6">
          <div className="text-xs text-stone-500 mb-1">Verified Studios</div>
          <div className="text-2xl font-semibold text-stone-950 tabular-nums">
            {uniqueVendors || 2}
          </div>
        </div>
        <div className="p-6">
          <div className="text-xs text-stone-500 mb-1">Settlement Terms</div>
          <div className="text-2xl font-semibold text-stone-950">Net-30 & Card</div>
        </div>
      </section>

      {/* Catalog Controls & Product Grid */}
      <section id="catalog-grid" className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-stone-200">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
            {['All', ...categories].map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => onCategoryChange(category)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === category
                    ? 'bg-stone-950 text-white'
                    : 'bg-white text-stone-600 border border-stone-200 hover:text-stone-950 hover:border-stone-300'
                }`}
              >
                {category}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:flex-initial min-w-[220px]">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search SKU, hardware, vendor..."
                aria-label="Search products"
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-stone-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-stone-700 bg-white border border-stone-200 rounded-lg px-3 py-2 cursor-pointer whitespace-nowrap shrink-0">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => onInStockChange(e.target.checked)}
                className="accent-stone-950"
              />
              In Stock Only
            </label>

            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value)}
              aria-label="Sort products"
              className="px-3 py-2 text-xs font-medium bg-white border border-stone-200 rounded-lg text-stone-700 focus:outline-none focus:border-blue-700"
            >
              <option value="newest">Newest Releases</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-lg text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="bg-white border border-stone-200 rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-stone-200" />
                <div className="p-6 space-y-3">
                  <div className="h-3 w-1/3 bg-stone-200 rounded" />
                  <div className="h-5 w-2/3 bg-stone-200 rounded" />
                  <div className="h-4 w-full bg-stone-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-xl p-12 text-center space-y-3">
            <h3 className="text-lg font-semibold text-stone-900">No hardware matches your filters</h3>
            <p className="text-sm text-stone-500 max-w-md mx-auto">
              Try clearing your search term or switching back to all product categories.
            </p>
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onCategoryChange('All');
                onInStockChange(false);
              }}
              className="px-4 py-2 text-xs font-medium bg-stone-950 text-white rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product) => {
              const outOfStock = product.stock <= 0;
              return (
                <article
                  key={product.id}
                  className="group bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:border-stone-300"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => openDetail(product)}
                      className="w-full aspect-[4/3] bg-stone-100 overflow-hidden block text-left cursor-pointer"
                    >
                      <ProductImage src={product.imageUrl} alt={product.name} />
                    </button>

                    <div className="p-6 space-y-3">
                      <div className="flex items-center gap-2 text-xs text-stone-500">
                        <span>{product.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{product.sku}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            outOfStock
                              ? 'text-red-700 font-medium'
                              : product.stock <= 5
                                ? 'text-amber-700 font-medium'
                                : 'text-emerald-700 font-medium'
                          }
                        >
                          {outOfStock
                            ? 'Out of Stock'
                            : `${product.stock} in stock`}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => openDetail(product)}
                        className="text-left block w-full cursor-pointer"
                      >
                        <h3 className="text-lg font-semibold text-stone-950 group-hover:text-blue-700 transition-colors">
                          {product.name}
                        </h3>
                      </button>

                      <p className="text-sm text-stone-600 line-clamp-2 leading-relaxed">
                        {product.description}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-4 border-t border-stone-100 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-base font-semibold text-stone-950 font-mono tabular-nums">
                        ${product.price.toFixed(2)}
                      </div>
                      <div className="text-xs text-stone-500 truncate max-w-[150px]">
                        {product.vendorName}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openDetail(product)}
                        className="px-3 py-2 text-xs font-medium text-stone-700 bg-stone-100 rounded-lg hover:bg-stone-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Specs
                      </button>
                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => onAddToCart(product, 1)}
                        className="px-3.5 py-2 text-xs font-medium text-white bg-stone-950 rounded-lg hover:bg-blue-700 disabled:bg-stone-300 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Product Specification Modal */}
      {activeProduct && (
        <div
          className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setActiveProduct(null)}
        >
          <div
            className="bg-white border border-stone-200 rounded-xl max-w-3xl w-full overflow-hidden grid grid-cols-1 md:grid-cols-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-[4/3] md:aspect-auto bg-stone-100">
              <ProductImage src={activeProduct.imageUrl} alt={activeProduct.name} />
            </div>

            <div className="p-6 md:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="text-xs text-stone-500">
                    <span>{activeProduct.category}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono">{activeProduct.sku}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveProduct(null)}
                    aria-label="Close specifications"
                    className="p-1.5 text-stone-500 hover:text-stone-950 rounded-lg hover:bg-stone-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <h2 className="text-2xl font-bold text-stone-950">{activeProduct.name}</h2>
                <p className="text-sm text-stone-600 leading-relaxed">
                  {activeProduct.description}
                </p>

                {activeProduct.specs.length > 0 && (
                  <div className="pt-2 space-y-2 border-t border-stone-100">
                    <div className="text-xs font-medium text-stone-500">Technical Specifications</div>
                    <ul className="space-y-1.5 text-sm text-stone-700">
                      {activeProduct.specs.map((spec) => (
                        <li key={spec} className="flex items-center gap-2">
                          <span className="text-stone-400">—</span>
                          <span>{spec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="pt-2 text-xs text-stone-500">
                  Fulfilled by <span className="text-stone-900 font-medium">{activeProduct.vendorName}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-stone-200 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-2xl font-semibold text-stone-950 font-mono tabular-nums">
                    ${activeProduct.price.toFixed(2)}
                  </span>
                  <span className="text-xs font-medium text-stone-600 tabular-nums">
                    {activeProduct.stock} units available
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center border border-stone-200 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                      className="px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 cursor-pointer"
                    >
                      -
                    </button>
                    <span className="px-3 py-2 text-sm font-mono tabular-nums">{modalQty}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setModalQty((q) => Math.min(Math.max(1, activeProduct.stock), q + 1))
                      }
                      className="px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 cursor-pointer"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={activeProduct.stock <= 0}
                    onClick={() => {
                      onAddToCart(activeProduct, modalQty);
                      setActiveProduct(null);
                    }}
                    className="flex-1 py-2.5 px-4 text-sm font-medium text-white bg-stone-950 rounded-lg hover:bg-blue-700 disabled:bg-stone-300 transition-colors cursor-pointer"
                  >
                    {activeProduct.stock <= 0 ? 'Out of Stock' : 'Add to Order Cart'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
