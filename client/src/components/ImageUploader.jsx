import { useEffect, useState } from 'react';
import { UploadCloud, X, Image as ImageIcon } from 'lucide-react';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export default function ImageUploader({
  label = 'Upload Photograph',
  required = false,
  multiple = false,
  maxFiles = 4,
  value,
  onChange,
  helperText = 'Accepted formats: JPEG, PNG, WebP (max 5 MB per image).'
}) {
  const [error, setError] = useState('');
  const [previews, setPreviews] = useState([]);

  useEffect(() => {
    const files = multiple ? (Array.isArray(value) ? value : []) : value ? [value] : [];
    const urls = files.map((file) => ({
      name: file.name,
      size: file.size,
      url: URL.createObjectURL(file)
    }));
    setPreviews(urls);

    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u.url));
    };
  }, [value, multiple]);

  const handleFileChange = (e) => {
    setError('');
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;

    if (multiple && selected.length > maxFiles) {
      setError(`You can upload up to ${maxFiles} images.`);
      return;
    }

    for (const file of selected) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setError(`"${file.name}" is not a valid JPEG, PNG, or WebP image.`);
        return;
      }
      if (file.size > MAX_BYTES) {
        setError(`"${file.name}" exceeds the 5 MB limit.`);
        return;
      }
    }

    if (multiple) {
      onChange(selected);
    } else {
      onChange(selected[0]);
    }
  };

  const handleRemove = (index) => {
    setError('');
    if (multiple) {
      const next = (Array.isArray(value) ? value : []).filter((_, idx) => idx !== index);
      onChange(next);
    } else {
      onChange(null);
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-slate-700">
        {label} {required && <span className="text-rose-600">*</span>}
      </label>

      <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-5 bg-slate-50 hover:bg-slate-100/70 hover:border-blue-400 cursor-pointer transition-colors">
        <UploadCloud className="w-7 h-7 text-blue-600 mb-2" />
        <span className="text-sm font-medium text-slate-700">
          Click to select {multiple ? 'images' : 'an image'}
        </span>
        <span className="text-xs text-slate-500 mt-1">{helperText}</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple={multiple}
          onChange={handleFileChange}
          className="sr-only"
        />
      </label>

      {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

      {previews.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
          {previews.map((item, idx) => (
            <div
              key={`${item.name}-${idx}`}
              className="relative group rounded-lg overflow-hidden border border-slate-200 bg-white"
            >
              <img
                src={item.url}
                alt={item.name}
                className="w-full h-28 object-cover"
              />
              <div className="px-2 py-1 text-xs text-slate-600 truncate flex items-center gap-1">
                <ImageIcon className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                <span className="truncate">{item.name}</span>
              </div>
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                className="absolute top-1.5 right-1.5 p-1 rounded-full bg-slate-900/70 text-white hover:bg-rose-600"
                aria-label="Remove image"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
