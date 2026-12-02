import { useState } from 'react';
import { useNavigate, Link, Navigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '../../store/AuthContext';
import { api } from '../../api/client';
import { registerSchema } from '../../utils/schemas';
import { friendlyError } from '../../utils/errors';
import Button from '../../components/common/Button';
import FormField from '../../components/common/FormField';
import { useToast } from '../../components/common/Toast';

export default function RegisterPage() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');
  const [passwordValue, setPasswordValue] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirm: '',
      consent: false,
    },
    mode: 'onChange',
  });

  const hasMinLength = passwordValue.length >= 10;
  const hasUppercase = /[A-Z]/.test(passwordValue);
  const hasLowercase = /[a-z]/.test(passwordValue);
  const hasDigit = /\d/.test(passwordValue);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const onSubmit = async (data) => {
    setServerError('');
    try {
      const res = await api.post('/auth/register', {
        name: data.name,
        email: data.email,
        password: data.password,
      });
      setUser(res.data.data);
      toast(`Welcome, ${res.data.data.name || 'User'}!`, 'success');
      navigate('/');
    } catch (err) {
      if (err.response?.data?.error?.code === 'EMAIL_TAKEN') {
        setServerError('An account with this email already exists.');
      } else {
        setServerError(friendlyError(err));
      }
    }
  };

  const passwordRegister = register('password');

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--color-bg)]">
      <div className="max-w-[440px] w-full bg-white dark:bg-gray-900 rounded-xl shadow-[var(--shadow)] p-8 border border-gray-200 dark:border-gray-800">
        <div className="mb-6 text-center">
          <div className="text-2xl font-bold text-primary tracking-tight">SplitStream Mail</div>
          <p className="text-xs text-gray-500 mt-1">Check emails for spam, with explanations.</p>
        </div>

        <h1 className="text-xl font-semibold mb-4 text-gray-900 dark:text-gray-100">
          Create your account
        </h1>

        {serverError && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-lg text-xs bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300 border border-red-200 dark:border-red-800"
          >
            {serverError}
            {serverError.includes('already exists') && (
              <span className="block mt-1">
                <Link to="/login" className="underline font-semibold">
                  Log in instead
                </Link>
              </span>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField
            id="name"
            label="Name"
            required
            error={errors.name?.message}
          >
            <input
              type="text"
              autoComplete="name"
              disabled={isSubmitting}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg shadow-xs focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary dark:bg-gray-800 text-sm"
              {...register('name')}
            />
          </FormField>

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
                autoComplete="new-password"
                disabled={isSubmitting}
                className="block w-full px-3 py-2 pr-14 border border-gray-300 dark:border-gray-700 rounded-lg shadow-xs focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary dark:bg-gray-800 text-sm"
                {...passwordRegister}
                onChange={(e) => {
                  passwordRegister.onChange(e);
                  setPasswordValue(e.target.value);
                  setValue('password', e.target.value, { shouldValidate: true });
                }}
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

          {/* Password rules checklist */}
          <div className="p-3 bg-gray-50 dark:bg-gray-800/60 rounded-lg text-xs space-y-1 border border-gray-100 dark:border-gray-800">
            <div className="font-medium text-gray-700 dark:text-gray-300 mb-1">
              Password requirements:
            </div>
            <div className={hasMinLength ? 'text-green-600' : 'text-gray-500'}>
              {hasMinLength ? '✔' : '○'} At least 10 characters
            </div>
            <div className={hasUppercase ? 'text-green-600' : 'text-gray-500'}>
              {hasUppercase ? '✔' : '○'} Upper case letter
            </div>
            <div className={hasLowercase ? 'text-green-600' : 'text-gray-500'}>
              {hasLowercase ? '✔' : '○'} Lower case letter
            </div>
            <div className={hasDigit ? 'text-green-600' : 'text-gray-500'}>
              {hasDigit ? '✔' : '○'} At least one digit
            </div>
          </div>

          <FormField
            id="confirm"
            label="Confirm Password"
            required
            error={errors.confirm?.message}
          >
            <input
              type="password"
              autoComplete="new-password"
              disabled={isSubmitting}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg shadow-xs focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary dark:bg-gray-800 text-sm"
              {...register('confirm')}
            />
          </FormField>

          <div>
            <div className="flex items-start gap-2.5">
              <input
                id="consent"
                type="checkbox"
                disabled={isSubmitting}
                className="mt-1 h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                {...register('consent')}
              />
              <label htmlFor="consent" className="text-xs text-gray-600 dark:text-gray-400">
                I understand my submitted emails are stored in my private history and I can delete
                them at any time. <span className="text-red-500">*</span>
              </label>
            </div>
            {errors.consent?.message && (
              <p role="alert" className="text-xs text-red-600 dark:text-red-400 mt-1">
                {errors.consent.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            loading={isSubmitting}
            className="w-full mt-2"
          >
            Create account
          </Button>
        </form>

        <div className="mt-6 text-center text-xs text-gray-600 dark:text-gray-400">
          Already have an account?{' '}
          <Link to="/login" className="text-primary hover:underline font-semibold">
            Log in
          </Link>
        </div>
      </div>
    </div>
  );
}
