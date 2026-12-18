import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { COMPLAINT_CATEGORIES } from '../../utils/constants';
import ImageUploader from '../../components/ImageUploader';
import MapSelector from '../../components/MapSelector';
import ErrorMessage from '../../components/ErrorMessage';

const complaintFormSchema = z.object({
  title: z.string().trim().min(5, 'Title must be at least 5 characters').max(150),
  category: z.enum(COMPLAINT_CATEGORIES, {
    errorMap: () => ({ message: 'Please select a complaint category' })
  }),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(2000),
  area: z.string().trim().min(2, 'Area / locality is required'),
  city: z.string().trim().min(2, 'City is required'),
  state: z.string().trim().min(2, 'State is required')
});

export default function CreateComplaintPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [beforeImage, setBeforeImage] = useState(null);
  const [coords, setCoords] = useState({ latitude: null, longitude: null });
  const [submitError, setSubmitError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: zodResolver(complaintFormSchema),
    defaultValues: {
      category: COMPLAINT_CATEGORIES[0],
      area: user?.area || '',
      city: user?.city || '',
      state: user?.state || ''
    }
  });

  const onSubmit = async (values) => {
    setSubmitError('');
    if (!beforeImage) {
      setSubmitError('Please upload an original photograph of the problem.');
      return;
    }

    try {
      const formData = new FormData();
      formData.append('title', values.title);
      formData.append('category', values.category);
      formData.append('description', values.description);
      formData.append('area', values.area);
      formData.append('city', values.city);
      formData.append('state', values.state);
      if (coords.latitude != null && coords.longitude != null) {
        formData.append('latitude', String(coords.latitude));
        formData.append('longitude', String(coords.longitude));
      }
      formData.append('beforeImage', beforeImage);

      const { data } = await api.post('/complaints', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      toast.success(`Complaint ${data.complaint.complaintId} submitted!`);
      navigate(`/citizen/complaints/${data.complaint._id}`);
    } catch (err) {
      setSubmitError(extractErrorMessage(err, 'Failed to submit complaint.'));
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Report a Community Problem</h1>
        <p className="text-sm text-slate-600 mt-1">
          Provide clear details, a problem photograph, and location information for review.
        </p>
      </div>

      <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900">
        <strong>Privacy & Photo Authenticity Notice:</strong> Your photograph and reported problem
        location are used solely for complaint verification and maintenance dispatch. Please upload
        a genuine on-site photograph—AI-generated or reused duplicate photos are automatically
        flagged or rejected. Your personal email and phone number are never shared with field teams.
      </div>

      <ErrorMessage message={submitError} />

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div>
          <label htmlFor="title" className="block text-sm font-medium text-slate-700 mb-1">
            Complaint Title *
          </label>
          <input
            id="title"
            type="text"
            {...register('title')}
            placeholder="e.g., Large pothole near 100 Feet Road junction"
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {errors.title && <p className="text-xs text-rose-600 mt-1">{errors.title.message}</p>}
        </div>

        <div>
          <label htmlFor="category" className="block text-sm font-medium text-slate-700 mb-1">
            Category *
          </label>
          <select
            id="category"
            {...register('category')}
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {COMPLAINT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          {errors.category && (
            <p className="text-xs text-rose-600 mt-1">{errors.category.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="description" className="block text-sm font-medium text-slate-700 mb-1">
            Detailed Description *
          </label>
          <textarea
            id="description"
            rows={4}
            {...register('description')}
            placeholder="Describe the severity, landmark, and impact on residents..."
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {errors.description && (
            <p className="text-xs text-rose-600 mt-1">{errors.description.message}</p>
          )}
        </div>

        <ImageUploader
          label="Original Problem Photograph"
          required
          value={beforeImage}
          onChange={setBeforeImage}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="area" className="block text-sm font-medium text-slate-700 mb-1">
              Area / Locality *
            </label>
            <input
              id="area"
              type="text"
              {...register('area')}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
            {errors.area && <p className="text-xs text-rose-600 mt-1">{errors.area.message}</p>}
          </div>
          <div>
            <label htmlFor="city" className="block text-sm font-medium text-slate-700 mb-1">
              City *
            </label>
            <input
              id="city"
              type="text"
              {...register('city')}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
            {errors.city && <p className="text-xs text-rose-600 mt-1">{errors.city.message}</p>}
          </div>
          <div>
            <label htmlFor="state" className="block text-sm font-medium text-slate-700 mb-1">
              State *
            </label>
            <input
              id="state"
              type="text"
              {...register('state')}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
            {errors.state && <p className="text-xs text-rose-600 mt-1">{errors.state.message}</p>}
          </div>
        </div>

        <MapSelector
          latitude={coords.latitude}
          longitude={coords.longitude}
          onChange={setCoords}
        />

        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {isSubmitting ? 'Submitting Complaint...' : 'Submit Complaint'}
          </button>
        </div>
      </form>
    </div>
  );
}
