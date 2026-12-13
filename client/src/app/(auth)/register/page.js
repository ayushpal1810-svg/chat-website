'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

const USERNAME_RE = /^[a-zA-Z0-9_]{3,24}$/;

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ username: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    setError('');

    // The server validates again; these checks just save a round trip.
    if (!USERNAME_RE.test(form.username.trim())) {
      return setError('Username must be 3–24 characters: letters, numbers and underscores only.');
    }
    if (form.password.length < 8) return setError('Password must be at least 8 characters.');
    if (form.password !== form.confirm) return setError('The two passwords do not match.');

    setSubmitting(true);
    try {
      await register(form.username.trim(), form.email, form.password);
      router.replace('/chat');
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={onSubmit}>
      <h1>Create your account</h1>
      <p className="auth-sub">Pick a username so people can find you.</p>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <label className="field">
        <span>Username</span>
        <input
          type="text"
          autoComplete="username"
          required
          maxLength={24}
          value={form.username}
          onChange={update('username')}
        />
      </label>

      <label className="field">
        <span>Email</span>
        <input
          type="email"
          autoComplete="email"
          required
          value={form.email}
          onChange={update('email')}
        />
      </label>

      <label className="field">
        <span>Password</span>
        <input
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={form.password}
          onChange={update('password')}
        />
        <small className="form-hint">At least 8 characters.</small>
      </label>

      <label className="field">
        <span>Confirm password</span>
        <input
          type="password"
          autoComplete="new-password"
          required
          value={form.confirm}
          onChange={update('confirm')}
        />
      </label>

      <button className="btn btn-primary btn-block" disabled={submitting}>
        {submitting ? 'Creating account…' : 'Create account'}
      </button>

      <p className="auth-footer">
        Already have an account? <Link href="/login">Log in</Link>
      </p>
    </form>
  );
}
