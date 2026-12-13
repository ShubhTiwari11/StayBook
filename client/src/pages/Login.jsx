import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import AuthShell from '../components/layout/AuthShell';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { parseApiError } from '../utils/apiError';

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

export default function Login() {
  useDocumentTitle('Sign in');
  const { login, isAuthenticated, initializing } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from;
  const target = from ? `${from.pathname}${from.search || ''}` : null;

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (!initializing && isAuthenticated) {
      navigate(target || '/', { replace: true });
    }
  }, [initializing, isAuthenticated, navigate, target]);

  const validate = () => {
    const next = {};
    if (!form.email.trim()) next.email = 'Email is required.';
    else if (!EMAIL_PATTERN.test(form.email.trim()))
      next.email = 'Enter a valid email address.';
    if (!form.password) next.password = 'Password is required.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event) => {
    event.preventDefault();
    setFormError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      const user = await login({
        email: form.email.trim().toLowerCase(),
        password: form.password,
      });
      toast.success(`Welcome back${user?.name ? `, ${user.name.split(' ')[0]}` : ''}.`);
      navigate(target || (user?.role === 'admin' ? '/admin/dashboard' : '/'), {
        replace: true,
      });
    } catch (requestError) {
      setFormError(
        parseApiError(requestError, 'We could not sign you in.').message
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell>
      <p className="eyebrow">Welcome back</p>
      <h1 className="mt-2 text-3xl text-ink sm:text-4xl">Sign in</h1>
      <p className="mt-2 text-sm text-ink-muted">
        Pick up where you left off.
      </p>

      {formError ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2 rounded-xl bg-danger/5 px-3.5 py-3 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <Input
          label="Email"
          type="email"
          icon={Mail}
          autoComplete="email"
          placeholder="you@example.com"
          value={form.email}
          error={errors.email}
          onChange={(event) => {
            setForm((current) => ({ ...current, email: event.target.value }));
            if (errors.email) setErrors((current) => ({ ...current, email: '' }));
          }}
        />

        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="Your password"
          value={form.password}
          error={errors.password}
          onChange={(event) => {
            setForm((current) => ({ ...current, password: event.target.value }));
            if (errors.password)
              setErrors((current) => ({ ...current, password: '' }));
          }}
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="rounded-lg p-2 text-ink-muted transition-colors hover:text-ink"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          }
        />

        <Button type="submit" size="lg" className="w-full" loading={submitting}>
          Sign in
        </Button>
      </form>

      <p className="mt-6 text-sm text-ink-muted">
        New here?{' '}
        <Link
          to="/register"
          state={location.state}
          className="font-medium text-forest underline-offset-2 hover:underline"
        >
          Create an account
        </Link>
      </p>

      {import.meta.env.DEV ? (
        <button
          type="button"
          onClick={() =>
            setForm({ email: 'guest1@staybook.test', password: 'Guest@1234' })
          }
          className="mt-5 w-full rounded-xl border border-dashed border-line px-3.5 py-2.5 text-left text-[11px] leading-relaxed text-ink-muted transition-colors hover:border-forest/30 hover:text-ink-soft"
        >
          Demo guest · guest1@staybook.test / Guest@1234 — tap to fill
        </button>
      ) : null}
    </AuthShell>
  );
}
