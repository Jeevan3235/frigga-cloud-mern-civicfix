import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import api from '../services/api';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import LoginPage from '../pages/auth/LoginPage';
import RegisterPage from '../pages/auth/RegisterPage';
import CitizenDashboard from '../pages/citizen/CitizenDashboard';
import Navbar from '../components/Navbar';

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    default: {
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn()
    }
  };
});

function renderWithProviders(ui, { route = '/' } = {}) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider>
        <ToastProvider>{ui}</ToastProvider>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('CivicFix Frontend Components & Flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates Login form inputs and submits valid credentials to redirect citizen', async () => {
    api.get.mockRejectedValueOnce(new Error('Not logged in'));
    api.post.mockResolvedValueOnce({
      data: {
        user: {
          id: 'u1',
          name: 'Priya Menon',
          email: 'citizen@civicfix.demo',
          role: 'CITIZEN',
          area: 'Indiranagar',
          city: 'Bengaluru',
          state: 'Karnataka'
        }
      }
    });
    api.get.mockResolvedValueOnce({
      data: { complaints: [], pagination: { total: 0 } }
    });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <ToastProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/citizen/dashboard" element={<div>Citizen Dashboard Loaded</div>} />
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument());

    // Submit empty -> validation errors
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText(/please enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();

    // Fill valid credentials and submit
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'citizen@civicfix.demo' }
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'CivicFix@2026' }
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Citizen Dashboard Loaded')).toBeInTheDocument();
  });

  it('validates weak password on citizen registration form', async () => {
    api.get.mockRejectedValueOnce(new Error('Unauthenticated'));

    renderWithProviders(<RegisterPage />, { route: '/register' });

    await waitFor(() =>
      expect(screen.getByRole('button', { name: /create citizen account/i })).toBeInTheDocument()
    );

    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: /create citizen account/i }));

    expect(await screen.findByText(/password must be at least 8 characters/i)).toBeInTheDocument();
  });

  it('renders loading state, real complaint cards, and API error handling on CitizenDashboard', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: {
            user: {
              id: 'u1',
              name: 'Priya Menon',
              role: 'CITIZEN',
              area: 'Indiranagar',
              city: 'Bengaluru'
            }
          }
        });
      }
      return Promise.resolve({
        data: {
          complaints: [
            {
              _id: 'c1',
              complaintId: 'CFX-2026-1001',
              title: 'Broken Streetlight on 100ft Road',
              description: 'Lamp pole near junction is dark.',
              category: 'Broken Streetlights',
              priority: 'HIGH',
              status: 'IN_PROGRESS',
              area: 'Indiranagar',
              city: 'Bengaluru',
              state: 'Karnataka',
              beforeImage: { url: 'https://example.com/lamp.jpg', publicId: 'lamp' },
              createdAt: new Date().toISOString()
            }
          ],
          pagination: { total: 1 }
        }
      });
    });

    renderWithProviders(<CitizenDashboard />);

    expect(screen.getByText(/loading your complaints/i)).toBeInTheDocument();
    expect(await screen.findByText('Broken Streetlight on 100ft Road')).toBeInTheDocument();
    expect(screen.getByText('CFX-2026-1001')).toBeInTheDocument();

    // Error state test
    api.get.mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({ data: { user: { id: 'u1', name: 'Priya Menon', role: 'CITIZEN' } } });
      }
      return Promise.reject({ response: { data: { message: 'Database unavailable' } } });
    });
    renderWithProviders(<CitizenDashboard />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Database unavailable');
  });

  it('renders responsive Navbar links for unauthenticated visitor', async () => {
    api.get.mockRejectedValueOnce(new Error('No session'));
    renderWithProviders(<Navbar />);

    expect(await screen.findByText('CivicFix')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /login/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /register/i })).toBeInTheDocument();
  });
});
