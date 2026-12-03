import type { PublicUser } from '../shared/types';

export type NavTab = 'catalog' | 'orders' | 'workspace' | 'api-docs';

interface TopBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  cartCount: number;
  onOpenCart: () => void;
  currentUser: PublicUser | null;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

export function TopBar({
  activeTab,
  onSelectTab,
  cartCount,
  onOpenCart,
  currentUser,
  onOpenAuth,
  onSignOut,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#f7f7f5]/95 backdrop-blur-sm border-b border-stone-200">
      <div className="max-w-[1320px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('catalog')}
          className="text-lg font-bold tracking-tight text-stone-900 whitespace-nowrap shrink-0 hover:text-blue-700 transition-colors focus-visible:outline-2 focus-visible:outline-blue-700 cursor-pointer"
        >
          Atelier Supply
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="flex items-center gap-6 overflow-x-auto no-scrollbar text-sm font-medium text-stone-600">
          <button
            type="button"
            onClick={() => onSelectTab('catalog')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
              activeTab === 'catalog'
                ? 'text-stone-950 border-stone-950'
                : 'border-transparent hover:text-stone-950'
            }`}
          >
            Catalog
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('orders')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
              activeTab === 'orders'
                ? 'text-stone-950 border-stone-950'
                : 'border-transparent hover:text-stone-950'
            }`}
          >
            Orders
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('workspace')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
              activeTab === 'workspace'
                ? 'text-stone-950 border-stone-950'
                : 'border-transparent hover:text-stone-950'
            }`}
          >
            Workspace
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('api-docs')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
              activeTab === 'api-docs'
                ? 'text-stone-950 border-stone-950'
                : 'border-transparent hover:text-stone-950'
            }`}
          >
            API Docs
          </button>
          <button
            type="button"
            onClick={onOpenCart}
            className="py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 border-transparent hover:text-stone-950 tabular-nums"
          >
            Cart ({cartCount})
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="shrink-0">
          {currentUser ? (
            <button
              type="button"
              onClick={onSignOut}
              title={`Signed in as ${currentUser.email} (${currentUser.role})`}
              className="px-4 py-2 text-xs font-medium text-stone-900 bg-white border border-stone-300 rounded-lg hover:bg-stone-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign Out ({currentUser.name.split(' ')[0]})
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2 text-xs font-medium text-white bg-stone-950 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
