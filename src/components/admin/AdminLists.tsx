import React, { useCallback, useEffect, useState } from 'react';
import api, { API_BASE_URL, errorMessage } from '../../api';
import { useAuth } from '../../context/AuthContext';
import type { AuthUser } from '../../context/AuthContext';
import { useShop } from '../../context/useShop';
import { formatDate } from '../../types';
import type { Review } from '../../types';
import { EmptyState, Stars } from '../ui';

interface Enquiry { id: string; name: string; email: string; mobile: string; subject: string; message: string; createdAt: string }

/** Load a list from the server and delete rows from it. */
const useList = <T extends { id: string }>(url: string, key: string, deleteUrl: string) => {
    const { toast } = useShop();
    const [items, setItems] = useState<T[] | null>(null);
    const [error, setError] = useState('');
    const load = useCallback(() => api.get(url).then(r => { setItems(r.data[key]); setError(''); }, e => setError(errorMessage(e))), [url, key]);
    useEffect(() => { load(); }, [load]);
    const remove = async (id: string, question: string) => {
        if (!window.confirm(question)) return;
        try {
            await api.delete(`${deleteUrl}/${id}`);
            setItems(list => list?.filter(i => i.id !== id) ?? null);
            toast('Deleted');
        } catch (e) {
            toast(errorMessage(e), 'error');
        }
    };
    const status = error
        ? <div className="notice bad">{error} <button type="button" className="btn btn-link btn-sm p-0" onClick={load}>Try again</button></div>
        : items === null ? <p className="muted">Loading…</p> : null;
    return { items: items ?? [], status, remove };
};

const ROLE_LABELS = { admin: 'Admin', sales: 'Sales', user: 'Customer' };

const DeleteButton: React.FC<{ onClick: () => void }> = ({ onClick }) => <button type="button" className="btn btn-sm btn-outline-danger" onClick={onClick}>Delete</button>;

export const AdminReviews: React.FC = () => {
    const { products, refreshProducts } = useShop();
    const { items, status, remove } = useList<Review>('/reviews/all', 'reviews', '/reviews');
    if (status) return status;
    if (!items.length) return <div className="panel"><EmptyState icon="fa-star" title="No reviews yet">Customers can review a product after it is delivered.</EmptyState></div>;
    return (
        <div className="d-grid gap-3">
            {items.map(r => (
                <article key={r.id} className="panel">
                    <div className="d-flex flex-wrap gap-2 align-items-center">
                        <strong style={{ color: 'var(--ink)' }}>{products.find(p => p.sku === r.sku)?.name ?? r.sku}</strong><Stars rating={r.rating} />
                        <span className="muted small ms-auto">{r.userName}, {formatDate(r.createdAt)}</span>
                    </div>
                    <p className="my-2" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{r.text}</p>
                    <div className="d-flex flex-wrap gap-2 align-items-end">
                        {r.photos.map(p => <a key={p} href={API_BASE_URL + p} target="_blank" rel="noreferrer"><img className="review-photo" src={API_BASE_URL + p} alt="Customer photo" /></a>)}
                        <span className="ms-auto"><DeleteButton onClick={() => remove(r.id, 'Delete this review?').then(() => refreshProducts()).catch(() => {})} /></span>
                    </div>
                </article>
            ))}
        </div>
    );
};

export const AdminUsers: React.FC = () => {
    const { items, status, remove } = useList<AuthUser>('/users', 'users', '/users');
    if (status) return status;
    return (
        <div className="panel p-0 table-responsive">
            <table className="table data-table">
                <thead><tr><th>Name</th><th>Email</th><th>Mobile</th><th>Role</th><th>Joined</th><th></th></tr></thead>
                <tbody>{items.map(u => (
                    <tr key={u.id}>
                        <td className="fw-bold">{u.name}</td><td>{u.email || '-'}</td><td>{u.mobile || '-'}</td>
                        <td><span className={`pill ${u.role === 'user' ? 'off' : ''}`}>{ROLE_LABELS[u.role ?? 'user']}</span></td>
                        <td className="text-nowrap">{formatDate(u.joinedAt)}</td>
                        <td className="text-end">{u.role !== 'admin' && <DeleteButton onClick={() => remove(u.id, `Delete the account of ${u.name}? This cannot be undone.`)} />}</td>
                    </tr>
                ))}</tbody>
            </table>
        </div>
    );
};

export const AdminEnquiries: React.FC = () => {
    const { isAdmin } = useAuth();
    const { items, status, remove } = useList<Enquiry>('/enquiries', 'enquiries', '/enquiries');
    if (status) return status;
    if (!items.length) return <div className="panel"><EmptyState icon="fa-envelope-open" title="No enquiries yet">Messages from the contact form appear here.</EmptyState></div>;
    return (
        <div className="d-grid gap-3">
            {items.map(e => (
                <article key={e.id} className="panel">
                    <div className="d-flex flex-wrap gap-2"><h2 className="h6 mb-0">{e.subject}</h2><span className="muted small ms-auto">{formatDate(e.createdAt, true)}</span></div>
                    <p className="my-2" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{e.message}</p>
                    <div className="d-flex flex-wrap gap-3 align-items-center small">
                        <span>{e.name}</span><a href={`mailto:${e.email}?subject=${encodeURIComponent(`Re: ${e.subject}`)}`}>{e.email}</a>{e.mobile && <a href={`tel:${e.mobile}`}>{e.mobile}</a>}
                        {isAdmin && <span className="ms-auto"><DeleteButton onClick={() => remove(e.id, 'Delete this enquiry?')} /></span>}
                    </div>
                </article>
            ))}
        </div>
    );
};
