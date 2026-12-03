import { useState } from 'react';
import { Play } from 'lucide-react';
import { api } from '../lib/api';
import type { PublicUser } from '../shared/types';

interface ApiDocsViewProps {
  token: string | null;
  currentUser: PublicUser | null;
}

interface EndpointSpec {
  actor: 'Customer' | 'Vendor' | 'Admin' | 'Public';
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  endpoint: string;
  auth: string;
  description: string;
  sampleBody?: string;
}

const ENDPOINTS: EndpointSpec[] = [
  {
    actor: 'Public',
    method: 'GET',
    endpoint: '/api/health',
    auth: 'None',
    description: 'Verify Express API server health and active catalog count.',
  },
  {
    actor: 'Public',
    method: 'GET',
    endpoint: '/api/products',
    auth: 'None',
    description: 'Browse active hardware products with search, category, and sort filters.',
  },
  {
    actor: 'Customer',
    method: 'POST',
    endpoint: '/api/users/register',
    auth: 'None',
    description: 'Register a new Customer or Vendor account with scrypt password hashing.',
    sampleBody: JSON.stringify(
      {
        name: 'Riya Sharma',
        email: 'riya@designlab.in',
        password: 'Password123!',
        role: 'customer',
        company: 'DesignLab Studio',
        location: 'Delhi, India',
      },
      null,
      2,
    ),
  },
  {
    actor: 'Customer',
    method: 'POST',
    endpoint: '/api/users/login',
    auth: 'None',
    description: 'Authenticate credentials and receive an HMAC-SHA256 Bearer JWT.',
    sampleBody: JSON.stringify(
      {
        email: 'riya@designlab.in',
        password: 'Password123!',
      },
      null,
      2,
    ),
  },
  {
    actor: 'Customer',
    method: 'GET',
    endpoint: '/api/users/profile',
    auth: 'Bearer JWT',
    description: 'Retrieve the currently authenticated user profile.',
  },
  {
    actor: 'Customer',
    method: 'PUT',
    endpoint: '/api/users/profile',
    auth: 'Bearer JWT',
    description: 'Update user name, company, or location.',
    sampleBody: JSON.stringify(
      {
        name: 'Riya Sharma',
        company: 'DesignLab Architecture',
        location: 'Bengaluru, India',
      },
      null,
      2,
    ),
  },
  {
    actor: 'Customer',
    method: 'POST',
    endpoint: '/api/orders',
    auth: 'Bearer JWT',
    description: 'Place an order with atomic stock verification and server-side pricing.',
    sampleBody: JSON.stringify(
      {
        items: [{ productId: 'PRD-1001', quantity: 1 }],
        shippingAddress: 'Delhi, India',
        paymentMethod: 'Corporate Card',
      },
      null,
      2,
    ),
  },
  {
    actor: 'Customer',
    method: 'GET',
    endpoint: '/api/orders/my-orders',
    auth: 'Bearer JWT',
    description: 'List personal orders placed by the authenticated user.',
  },
  {
    actor: 'Vendor',
    method: 'GET',
    endpoint: '/api/vendor/products',
    auth: 'Bearer JWT (vendor | admin)',
    description: 'List catalog SKUs owned by the authenticated vendor studio.',
  },
  {
    actor: 'Vendor',
    method: 'POST',
    endpoint: '/api/products',
    auth: 'Bearer JWT (vendor | admin)',
    description: 'Create a new hardware product SKU in the marketplace.',
    sampleBody: JSON.stringify(
      {
        sku: 'ST-DESK-09',
        name: 'Precision Aluminum Cable Tray',
        category: 'Desk Architecture',
        description: 'Under-desk anodized steel cable management tray with magnetic cover.',
        specs: ['Powder-coated steel', 'Tool-free clamp mount'],
        price: 115,
        stock: 20,
      },
      null,
      2,
    ),
  },
  {
    actor: 'Vendor',
    method: 'GET',
    endpoint: '/api/vendor/orders',
    auth: 'Bearer JWT (vendor | admin)',
    description: 'Retrieve incoming customer orders containing this vendor’s SKUs.',
  },
  {
    actor: 'Vendor',
    method: 'PATCH',
    endpoint: '/api/orders/ORD-1002/status',
    auth: 'Bearer JWT (vendor | admin)',
    description: 'Advance fulfillment status (Pending -> Processing -> Shipped -> Delivered).',
    sampleBody: JSON.stringify({ status: 'Processing' }, null, 2),
  },
  {
    actor: 'Admin',
    method: 'GET',
    endpoint: '/api/admin/overview',
    auth: 'Bearer JWT (admin)',
    description: 'Retrieve global platform metrics, order status distribution, and audit trail.',
  },
  {
    actor: 'Admin',
    method: 'GET',
    endpoint: '/api/admin/users',
    auth: 'Bearer JWT (admin)',
    description: 'List all platform accounts without sensitive credential hashes.',
  },
  {
    actor: 'Admin',
    method: 'GET',
    endpoint: '/api/admin/orders',
    auth: 'Bearer JWT (admin)',
    description: 'Inspect all marketplace orders across all vendors and customers.',
  },
];

export function ApiDocsView({ token, currentUser }: ApiDocsViewProps) {
  const [actorFilter, setActorFilter] = useState<'All' | 'Public' | 'Customer' | 'Vendor' | 'Admin'>('All');
  const [selectedEndpoint, setSelectedEndpoint] = useState<EndpointSpec>(ENDPOINTS[1]!);
  const [customBody, setCustomBody] = useState<string>(ENDPOINTS[1]!.sampleBody || '');
  const [responseStatus, setResponseStatus] = useState<number | null>(null);
  const [responseJson, setResponseJson] = useState<string>('');
  const [running, setRunning] = useState(false);

  const visibleEndpoints =
    actorFilter === 'All' ? ENDPOINTS : ENDPOINTS.filter((e) => e.actor === actorFilter);

  const handleSelect = (spec: EndpointSpec) => {
    setSelectedEndpoint(spec);
    setCustomBody(spec.sampleBody || '');
    setResponseStatus(null);
    setResponseJson('');
  };

  const handleExecute = async () => {
    setRunning(true);
    try {
      const result = await api.rawCall(
        selectedEndpoint.method,
        selectedEndpoint.endpoint,
        customBody || undefined,
        token,
      );
      setResponseStatus(result.status);
      setResponseJson(JSON.stringify(result.data, null, 2));
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-stone-200">
        <div>
          <h1 className="text-2xl font-bold text-stone-950">Actor-Wise REST API Explorer</h1>
          <p className="text-sm text-stone-600 mt-1">
            Live documentation and interactive test runner for all Express & Netlify Function
            endpoints.
          </p>
        </div>
        <div className="text-xs text-stone-500">
          Active session:{' '}
          <span className="font-medium text-stone-900">
            {currentUser ? `${currentUser.email} (${currentUser.role})` : 'Unauthenticated Guest'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto">
        {(['All', 'Public', 'Customer', 'Vendor', 'Admin'] as const).map((actor) => (
          <button
            key={actor}
            type="button"
            onClick={() => setActorFilter(actor)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              actorFilter === actor
                ? 'bg-stone-950 text-white'
                : 'bg-white text-stone-600 border border-stone-200 hover:text-stone-950'
            }`}
          >
            {actor}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Endpoint Directory */}
        <div className="lg:col-span-7 bg-white border border-stone-200 rounded-xl overflow-hidden divide-y divide-stone-100">
          {visibleEndpoints.map((spec) => {
            const isSelected =
              selectedEndpoint.endpoint === spec.endpoint &&
              selectedEndpoint.method === spec.method;
            return (
              <button
                key={`${spec.method}-${spec.endpoint}`}
                type="button"
                onClick={() => handleSelect(spec)}
                className={`w-full text-left p-4 transition-colors cursor-pointer flex items-start justify-between gap-4 ${
                  isSelected ? 'bg-stone-100/90' : 'hover:bg-stone-50'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-semibold text-blue-700 w-14 shrink-0">
                      {spec.method}
                    </span>
                    <span className="font-mono text-xs font-medium text-stone-950 truncate">
                      {spec.endpoint}
                    </span>
                  </div>
                  <p className="text-xs text-stone-600">{spec.description}</p>
                </div>
                <span className="text-xs text-stone-500 shrink-0">{spec.actor}</span>
              </button>
            );
          })}
        </div>

        {/* Interactive Request Runner */}
        <div className="lg:col-span-5 bg-white border border-stone-200 rounded-xl p-6 space-y-4 sticky top-24">
          <div className="space-y-1">
            <div className="text-xs text-stone-500">
              Actor: {selectedEndpoint.actor} · Auth: {selectedEndpoint.auth}
            </div>
            <div className="font-mono text-sm font-semibold text-stone-950">
              {selectedEndpoint.method} {selectedEndpoint.endpoint}
            </div>
          </div>

          {selectedEndpoint.method !== 'GET' && selectedEndpoint.method !== 'DELETE' && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-stone-700">JSON Request Body</label>
              <textarea
                rows={7}
                value={customBody}
                onChange={(e) => setCustomBody(e.target.value)}
                className="w-full p-3 font-mono text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
          )}

          <button
            type="button"
            disabled={running}
            onClick={() => void handleExecute()}
            className="w-full py-2.5 px-4 text-xs font-medium text-white bg-stone-950 rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            {running ? 'Sending Request...' : 'Send Live API Request'}
          </button>

          {responseStatus !== null && (
            <div className="space-y-2 pt-2 border-t border-stone-100">
              <div className="flex items-center justify-between text-xs">
                <span className="text-stone-500">Server Response</span>
                <span
                  className={`font-mono font-semibold ${
                    responseStatus >= 200 && responseStatus < 300
                      ? 'text-emerald-700'
                      : 'text-red-700'
                  }`}
                >
                  HTTP {responseStatus}
                </span>
              </div>
              <pre className="p-3 bg-stone-950 text-stone-100 rounded-lg text-xs font-mono overflow-x-auto max-h-72">
                {responseJson}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
