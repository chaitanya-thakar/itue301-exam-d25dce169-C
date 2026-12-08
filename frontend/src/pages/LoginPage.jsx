import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { loginUser, registerUser } from '../services/api';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\d{10}$/;

export default function LoginPage() {
  const { token, role, login } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (token) {
      navigate(role === 'doctor' ? '/doctor' : '/my-appointments', { replace: true });
    }
  }, [token, role, navigate]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
  };

  const fillDemo = (demoEmail, demoPassword) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError('');
  };

  const validate = () => {
    const trimmedEmail = email.trim();
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      return 'Please enter a valid email address.';
    }
    if (password.length < 6) {
      return 'Password must be at least 6 characters long.';
    }
    if (mode === 'register') {
      if (!name.trim()) {
        return 'Full name is required.';
      }
      if (!PHONE_REGEX.test(phone.trim())) {
        return 'Phone number must be exactly 10 digits.';
      }
    }
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      const data =
        mode === 'login'
          ? await loginUser({ email: email.trim(), password })
          : await registerUser({
              name: name.trim(),
              email: email.trim(),
              password,
              phone: phone.trim(),
            });

      const nextToken = data?.token || data?.data?.token;
      const nextUser = data?.user || data?.data?.user;

      if (!nextToken || !nextUser) {
        throw new Error('Unexpected authentication response from server.');
      }

      login(nextUser, nextToken);
      navigate(nextUser.role === 'doctor' ? '/doctor' : '/my-appointments', {
        replace: true,
      });
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="auth-wrapper" aria-labelledby="auth-heading">
      <div className="card card-elevated">
        <div className="page-header" style={{ marginBottom: '1rem' }}>
          <div>
            <h1 id="auth-heading" className="page-title">
              {mode === 'login' ? 'Welcome to MediSlot' : 'Create Patient Account'}
            </h1>
            <p className="page-subtitle">
              {mode === 'login'
                ? 'Sign in to book and manage your clinic appointments.'
                : 'Register as a patient to schedule in-person or video visits.'}
            </p>
          </div>
        </div>

        <div className="mode-tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`mode-tab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => switchMode('login')}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`mode-tab ${mode === 'register' ? 'active' : ''}`}
            onClick={() => switchMode('register')}
          >
            Register Patient
          </button>
        </div>

        {error && (
          <div className="alert alert-error" role="alert" style={{ marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          {mode === 'register' && (
            <div className="form-group">
              <label htmlFor="auth-name" className="form-label">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                className="form-control"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Chaitanya Thakar"
                autoComplete="name"
                required
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="auth-email" className="form-label">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              className="form-control"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@medislot.com"
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="auth-password" className="form-label">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              className="form-control"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
            />
          </div>

          {mode === 'register' && (
            <div className="form-group">
              <label htmlFor="auth-phone" className="form-label">
                Phone Number (10 digits)
              </label>
              <input
                id="auth-phone"
                type="tel"
                className="form-control"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                autoComplete="tel"
                maxLength={10}
                required
              />
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={submitting}
          >
            {submitting
              ? mode === 'login'
                ? 'Signing in...'
                : 'Creating account...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>

        <div className="demo-box">
          <p className="demo-title">Demo Quick-Fill</p>
          <div className="demo-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fillDemo('patient@medislot.com', 'Patient@123')}
            >
              Patient Demo
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fillDemo('doctor@medislot.com', 'Doctor@123')}
            >
              Doctor Demo
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
