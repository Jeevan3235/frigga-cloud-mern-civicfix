import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api, { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ErrorMessage from '../components/ErrorMessage';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  phone: z.string().trim().optional(),
  area: z.string().trim().min(2, 'Area is required'),
  city: z.string().trim().min(2, 'City is required'),
  state: z.string().trim().min(2, 'State is required'),
  specialization: z.string().trim().optional()
});

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name || '',
      phone: user?.phone || '',
      area: user?.area || '',
      city: user?.city || '',
      state: user?.state || '',
      specialization: user?.specialization || ''
    }
  });

  const onSubmit = async (values) => {
    setError('');
    try {
      await api.patch('/users/profile', values);
      await refreshUser();
      toast.success('Profile updated successfully.');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Account Profile</h1>
        <p className="text-sm text-slate-600">
          Manage your contact and location information. Role assignments are read-only.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
          <div>
            <p className="text-sm font-semibold text-slate-900">{user?.email}</p>
            <p className="text-xs text-slate-500">Account Role: {user?.role}</p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            Active
          </span>
        </div>

        <ErrorMessage message={error} />

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                {...register('name')}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
              {errors.name && <p className="text-xs text-rose-600 mt-1">{errors.name.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                {...register('phone')}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Area / Ward</label>
              <input
                type="text"
                {...register('area')}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
              {errors.area && <p className="text-xs text-rose-600 mt-1">{errors.area.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">City</label>
              <input
                type="text"
                {...register('city')}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
              {errors.city && <p className="text-xs text-rose-600 mt-1">{errors.city.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">State</label>
              <input
                type="text"
                {...register('state')}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
              {errors.state && <p className="text-xs text-rose-600 mt-1">{errors.state.message}</p>}
            </div>

            {user?.role === 'MAINTENANCE' && (
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Specialization
                </label>
                <input
                  type="text"
                  {...register('specialization')}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
          >
            {isSubmitting ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </div>
  );
}
