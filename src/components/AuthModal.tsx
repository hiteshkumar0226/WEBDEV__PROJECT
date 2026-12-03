import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { api, type AuthSession, type BootstrapStatus } from '../lib/api';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  bootstrapStatus: BootstrapStatus;
  onSuccess: (session: AuthSession) => void;
}

type AuthTab = 'login' | 'register' | 'admin-claim';

export function AuthModal({ open, onClose, bootstrapStatus, onSuccess }: AuthModalProps) {
  const [tab, setTab] = useState<AuthTab>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'customer' | 'vendor'>('customer');
  const [company, setCompany] = useState('');
  const [location, setLocation] = useState('');
  const [passcode, setPasscode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const showAdminClaimTab = !bootstrapStatus.adminExists || bootstrapStatus.envPasscodeConfigured;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      let session: AuthSession;
      if (tab === 'login') {
        session = await api.login({ email, password });
      } else if (tab === 'register') {
        session = await api.register({ name, email, password, role, company, location });
      } else {
        session = await api.claimAdmin({ name, email, password, passcode });
      }
      onSuccess(session);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-stone-200 rounded-xl w-full max-w-md p-6 md:p-8 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-stone-950">Account Access</h2>
            <p className="text-xs text-stone-500 mt-1">
              Sign in or register as a Customer or Vendor studio.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-stone-500 hover:text-stone-950 rounded-lg hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Mode Switch */}
        <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setError(null);
            }}
            className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              tab === 'login' ? 'bg-white text-stone-950 shadow-xs' : 'text-stone-600 hover:text-stone-950'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register');
              setError(null);
            }}
            className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              tab === 'register'
                ? 'bg-white text-stone-950 shadow-xs'
                : 'text-stone-600 hover:text-stone-950'
            }`}
          >
            Register
          </button>
          {showAdminClaimTab && (
            <button
              type="button"
              onClick={() => {
                setTab('admin-claim');
                setError(null);
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                tab === 'admin-claim'
                  ? 'bg-white text-stone-950 shadow-xs'
                  : 'text-stone-600 hover:text-stone-950'
              }`}
            >
              {bootstrapStatus.adminExists ? 'Admin Key' : 'Claim Admin'}
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {tab !== 'login' && (
            <div className="space-y-1">
              <label className="block text-xs font-medium text-stone-700">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Hitesh Chaudhary"
                className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-xs font-medium text-stone-700">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@studio.com"
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-stone-700">
              Password {tab !== 'login' && '(min 8 characters)'}
            </label>
            <input
              type="password"
              required
              minLength={tab === 'login' ? 1 : 8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>

          {tab === 'register' && (
            <>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-stone-700">Account Role</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('customer')}
                    className={`py-2 px-3 text-xs font-medium rounded-lg border text-left cursor-pointer ${
                      role === 'customer'
                        ? 'border-stone-950 bg-stone-950 text-white'
                        : 'border-stone-200 text-stone-700 hover:border-stone-300'
                    }`}
                  >
                    Customer / Buyer
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('vendor')}
                    className={`py-2 px-3 text-xs font-medium rounded-lg border text-left cursor-pointer ${
                      role === 'vendor'
                        ? 'border-stone-950 bg-stone-950 text-white'
                        : 'border-stone-200 text-stone-700 hover:border-stone-300'
                    }`}
                  >
                    Vendor / Seller
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-stone-700">
                    Studio / Company
                  </label>
                  <input
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-stone-700">City</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Delhi, India"
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>
            </>
          )}

          {tab === 'admin-claim' && (
            <div className="space-y-2">
              <p className="text-xs text-stone-600 bg-stone-50 border border-stone-200 rounded-lg p-3">
                {bootstrapStatus.envPasscodeConfigured
                  ? 'Enter your server ADMIN_PASSCODE to claim or reset the Administrator account.'
                  : 'First-run setup: claim the initial Administrator account with your chosen email and password.'}
              </p>
              {bootstrapStatus.envPasscodeConfigured && (
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-stone-700">
                    Server Admin Passcode
                  </label>
                  <input
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="ADMIN_PASSCODE"
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-lg text-xs">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 text-sm font-medium text-white bg-stone-950 rounded-lg hover:bg-blue-700 disabled:bg-stone-400 transition-colors cursor-pointer"
          >
            {loading
              ? 'Authenticating...'
              : tab === 'login'
                ? 'Sign In'
                : tab === 'register'
                  ? `Create ${role === 'vendor' ? 'Vendor' : 'Customer'} Account`
                  : 'Claim Administrator Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
