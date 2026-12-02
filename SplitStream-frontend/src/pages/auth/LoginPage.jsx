import { useState } from 'react';
import { useNavigate, useSearchParams, Link, Navigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '../../store/AuthContext';
import { loginSchema } from '../../utils/schemas';
import { friendlyError } from '../../utils/errors';
import Button from '../../components/common/Button';
import FormField from '../../components/common/FormField';

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const next = searchParams.get('next') || '/';
  const expired = searchParams.get('expired');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  if (user) {
    return <Navigate to="/" replace />;
  }

  const onSubmit = async (data) => {
    setServerError('');
    try {
      await login(data);
      navigate(next);
    } catch (err) {
      setServerError(friendlyError(err));
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--color-bg)]">
      <div className="max-w-[420px] w-full bg-white dark:bg-gray-900 rounded-xl shadow-[var(--shadow)] p-8 border border-gray-200 dark:border-gray-800">
        <div className="mb-6 text-center">
          <div className="text-2xl font-bold text-primary tracking-tight">SplitStream Mail</div>
          <p className="text-xs text-gray-500 mt-1">Check emails for spam, with explanations.</p>
        </div>

        <h1 className="text-xl font-semibold mb-4 text-gray-900 dark:text-gray-100">Log in</h1>

        {expired && (
          <div
            role="status"
            className="mb-4 p-3 rounded-lg text-xs bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
          >
            Your session expired. Please log in again.
          </div>
        )}

        {serverError && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-lg text-xs bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300 border border-red-200 dark:border-red-800"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField
            id="email"
            label="Email"
            required
            error={errors.email?.message}
          >
            <input
              type="email"
              autoComplete="username"
              disabled={isSubmitting}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg shadow-xs focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary dark:bg-gray-800 text-sm"
              {...register('email')}
            />
          </FormField>

          <FormField
            id="password"
            label="Password"
            required
            error={errors.password?.message}
          >
            <div className="relative mt-1">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                disabled={isSubmitting}
                className="block w-full px-3 py-2 pr-14 border border-gray-300 dark:border-gray-700 rounded-lg shadow-xs focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary dark:bg-gray-800 text-sm"
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 px-3 flex items-center text-xs text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </FormField>

          <Button
            type="submit"
            loading={isSubmitting}
            className="w-full mt-2"
          >
            Log in
          </Button>
        </form>

        <div className="mt-6 flex flex-col items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
          <div>
            Don't have an account?{' '}
            <Link to="/register" className="text-primary hover:underline font-semibold">
              Create an account
            </Link>
          </div>
          <p className="text-[11px] text-gray-400 mt-2">Each user can see only their own records.</p>
        </div>

        <div className="mt-6 pt-4 border-t border-gray-100 dark:border-gray-800">
          <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider mb-2 text-center">
            Demo / Test Accounts
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setValue('email', 'admin@splitstream.local', { shouldValidate: true });
                setValue('password', 'Admin123!', { shouldValidate: true });
              }}
              className="px-2 py-1.5 text-xs font-medium text-purple-700 bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/40 dark:text-purple-300 rounded border border-purple-200 dark:border-purple-800 transition-colors text-center"
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => {
                setValue('email', 'reviewer@splitstream.local', { shouldValidate: true });
                setValue('password', 'Reviewer123!', { shouldValidate: true });
              }}
              className="px-2 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-300 rounded border border-blue-200 dark:border-blue-800 transition-colors text-center"
            >
              Reviewer
            </button>
            <button
              type="button"
              onClick={() => {
                setValue('email', 'user@splitstream.local', { shouldValidate: true });
                setValue('password', 'User123!', { shouldValidate: true });
              }}
              className="px-2 py-1.5 text-xs font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 rounded border border-gray-200 dark:border-gray-700 transition-colors text-center"
            >
              User
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
