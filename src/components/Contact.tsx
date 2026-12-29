import React, { useState } from 'react';
import api, { errorMessage } from '../api';

const EMPTY = { name: '', email: '', mobile: '', subject: '', message: '' };

const Contact: React.FC = () => {
    const [form, setForm] = useState(EMPTY);
    const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
    const [error, setError] = useState('');

    const change = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setForm(f => ({ ...f, [e.target.name]: e.target.value }));
        setState('idle');
    };

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setState('sending');
        setError('');
        try {
            await api.post('/enquiries', form);
            setForm(EMPTY);
            setState('sent');
        } catch (err) {
            setError(errorMessage(err, 'Your message was not sent. Please try again, or call or email us.'));
            setState('idle');
        }
    };

    const field = (name: keyof typeof EMPTY, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
        <>
            <label className="form-label" htmlFor={`contact-${name}`}>{label}</label>
            <input className="form-control" id={`contact-${name}`} name={name} value={form[name]} onChange={change} required {...props} />
        </>
    );

    return (
        <section id="contact" className="section">
            <div className="container-xl">
                <div className="row g-4">
                    <div className="col-lg-5">
                        <h2 className="mb-3">Contact us</h2>
                        <p className="muted">Reach out for quotes, bulk orders or help with your next project.</p>
                        <div className="d-grid gap-3 mt-4">
                            {[
                                { icon: 'fa-map-marker-alt', title: 'Address', text: 'Ayyakoneru East Bund, Vizianagaram, Andhra Pradesh, India, 535002' },
                                { icon: 'fa-phone-alt', title: 'Phone', text: '+91 99512 56658', href: 'tel:+919951256658' },
                                { icon: 'fa-envelope', title: 'Email', text: 'santosh@rbotics.in', href: 'mailto:santosh@rbotics.in' },
                                { icon: 'fab fa-instagram', title: 'Instagram', text: '@rbotics_innovations', href: 'https://www.instagram.com/rbotics_innovations' },
                            ].map(c => (
                                <div key={c.title} className="d-flex gap-3">
                                    <span className="icon-box"><i className={c.icon.startsWith('fab') ? c.icon : `fas ${c.icon}`} aria-hidden="true"></i></span>
                                    <div><strong style={{ color: 'var(--ink)' }}>{c.title}</strong><br />{c.href ? <a href={c.href}>{c.text}</a> : c.text}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="col-lg-7">
                        <form className="panel" onSubmit={submit}>
                            {state === 'sent' && <div className="notice good mb-3" role="status"><i className="fas fa-check-circle"></i>Message sent. We will get back to you soon.</div>}
                            {error && <div className="notice bad mb-3" role="alert"><i className="fas fa-exclamation-circle"></i>{error}</div>}
                            <div className="row g-3">
                                <div className="col-md-6">{field('name', 'Name', { autoComplete: 'name' })}</div>
                                <div className="col-md-6">{field('mobile', 'Mobile number', { type: 'tel', pattern: '[+]?[0-9 \\-]{7,15}', autoComplete: 'tel' })}</div>
                                <div className="col-12">{field('email', 'Email', { type: 'email', autoComplete: 'email' })}</div>
                                <div className="col-12">{field('subject', 'Subject')}</div>
                                <div className="col-12">
                                    <label className="form-label" htmlFor="contact-message">Message</label>
                                    <textarea className="form-control" id="contact-message" name="message" rows={5} value={form.message} onChange={change} required></textarea>
                                </div>
                                <div className="col-12"><button className="btn btn-primary px-4" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Send message'}</button></div>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default Contact;
