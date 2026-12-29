import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { PASSWORD_RULES, isStrongPassword } from '../utils/passwordPolicy';
import { Dialog } from './ui';

const PasswordInput: React.FC<{ id: string; label: string; value: string; onChange: (v: string) => void; autoComplete: string }> = ({ id, label, value, onChange, autoComplete }) => {
    const [visible, setVisible] = useState(false);
    return (
        <div>
            <label className="form-label" htmlFor={id}>{label}</label>
            <div className="input-group">
                <input id={id} className="form-control password-input" type={visible ? 'text' : 'password'} required value={value} autoComplete={autoComplete} onChange={e => onChange(e.target.value)} />
                <button type="button" className="btn btn-light" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(v => !v)}><i className={`fas ${visible ? 'fa-eye-slash' : 'fa-eye'}`}></i></button>
            </div>
        </div>
    );
};

const LoginPage: React.FC<{ onClose: () => void; onSuccess: () => void }> = ({ onClose, onSuccess }) => {
    const { login, register } = useAuth();
    const [mode, setMode] = useState<'login' | 'register'>('login');
    const [form, setForm] = useState({ loginId: '', name: '', email: '', mobile: '', password: '', confirm: '' });
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const set = (field: keyof typeof form) => (value: string) => { setForm(f => ({ ...f, [field]: value })); setError(''); };
    const input = (field: 'loginId' | 'name' | 'email' | 'mobile', label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
        <div>
            <label className="form-label" htmlFor={`auth-${field}`}>{label}</label>
            <input id={`auth-${field}`} className="form-control" value={form[field]} onChange={e => set(field)(e.target.value)} {...props} />
        </div>
    );

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (mode === 'register') {
            if (!form.email.trim() && !form.mobile.trim()) return setError('Please enter an email address or mobile number.');
            if (!isStrongPassword(form.password)) return setError('Please choose a password that meets all the rules below.');
            if (form.password !== form.confirm) return setError('The passwords do not match.');
        }
        setBusy(true);
        const result = mode === 'login'
            ? await login(form.loginId.trim(), form.password)
            : await register(form.name.trim(), form.email.trim(), form.mobile.trim(), form.password);
        if (result.success) return onSuccess();
        setError(result.message);
        setBusy(false);
    };

    return (
        <Dialog title={mode === 'login' ? 'Sign in' : 'Create your account'} width={440} onClose={onClose}>
            <form className="d-grid gap-3" onSubmit={submit}>
                {error && <div className="notice bad" role="alert"><i className="fas fa-exclamation-circle"></i>{error}</div>}
                {mode === 'login' ? (
                    <>
                        {input('loginId', 'Email or mobile number', { required: true, autoComplete: 'username' })}
                        <PasswordInput id="auth-password" label="Password" value={form.password} onChange={set('password')} autoComplete="current-password" />
                    </>
                ) : (
                    <>
                        {input('name', 'Full name', { required: true, autoComplete: 'name' })}
                        {input('email', 'Email', { type: 'email', autoComplete: 'email' })}
                        {input('mobile', 'Mobile number (optional)', { type: 'tel', autoComplete: 'tel' })}
                        <PasswordInput id="auth-password" label="Password" value={form.password} onChange={set('password')} autoComplete="new-password" />
                        <ul className="list-unstyled mb-0 small d-flex flex-wrap gap-2">
                            {PASSWORD_RULES.map(r => <li key={r.label} className={`pill ${r.test(form.password) ? 'good' : 'off'}`}><i className={`fas ${r.test(form.password) ? 'fa-check' : 'fa-circle'}`}></i>{r.label}</li>)}
                        </ul>
                        <PasswordInput id="auth-confirm" label="Confirm password" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" />
                    </>
                )}
                <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
                <button type="button" className="btn btn-link p-0" onClick={() => { setMode(m => (m === 'login' ? 'register' : 'login')); setError(''); }}>
                    {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}
                </button>
                {mode === 'login' && <p className="small muted text-center mb-0">Forgot your password, or want your account deleted? <a href="mailto:santosh@rbotics.in">Email us</a>.</p>}
            </form>
        </Dialog>
    );
};

export default LoginPage;
