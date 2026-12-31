import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../api';
import { useShop } from '../context/useShop';
import { formatDate } from '../types';
import type { ChatMessage } from '../types';

/** Messages plus the box to write one. Used by the customer's chat and the dashboard's. */
const ChatLog: React.FC<{
    messages: ChatMessage[];
    me: 'customer' | 'admin';
    onSend: (text: string) => Promise<boolean>;
    /** Load the messages again after one was edited or deleted. */
    onChanged: () => Promise<unknown>;
    empty: string;
    onOpenOrder?: () => void;
}> = ({ messages, me, onSend, onChanged, empty, onOpenOrder }) => {
    const { toast } = useShop();
    const [text, setText] = useState('');
    const [editing, setEditing] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const log = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const lastId = messages.at(-1)?.id;

    useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [lastId]);

    const stopEditing = () => { setEditing(null); setText(''); };

    const change = async (task: Promise<unknown>, done: string) => {
        try {
            await task;
            toast(done);
            await onChanged().catch(() => { /* the next update shows it */ });
            return true;
        } catch (err) {
            toast(errorMessage(err), 'error');
            return false;
        }
    };

    const send = async (e: React.FormEvent) => {
        e.preventDefault();
        const value = text.trim();
        if (!value || busy) return;
        setBusy(true);
        if (await (editing ? change(api.patch(`/messages/${editing}`, { text: value }), 'Message edited') : onSend(value))) stopEditing();
        setBusy(false);
    };

    const startEditing = (m: ChatMessage) => { setEditing(m.id); setText(m.text); input.current?.focus(); };

    const remove = async (m: ChatMessage) => {
        if (!window.confirm('Delete this message for everyone?')) return;
        if (await change(api.delete(`/messages/${m.id}`), 'Message deleted') && editing === m.id) stopEditing();
    };

    return (
        <>
            <div className="chat-log" ref={log} role="log" aria-label="Messages" tabIndex={0}>
                {messages.length === 0 && <p className="muted text-center my-auto">{empty}</p>}
                {messages.map(m => (
                    <div key={m.id} className={`bubble ${m.sender === me ? 'mine' : ''} ${m.sender === 'system' ? 'system' : ''}`}>
                        {m.sender === 'system' && <strong className="d-block tiny"><i className="fas fa-box me-1"></i>Order update</strong>}
                        {m.text}
                        {m.sender === 'system' && m.orderId && me === 'customer' && <Link to={`/orders/${m.orderId}`} className="d-block fw-bold small mt-1" onClick={onOpenOrder}>View order</Link>}
                        <span className="bubble-foot">
                            <time dateTime={m.createdAt}>{formatDate(m.createdAt, true)}{m.edited && ', edited'}</time>
                            {m.sender === me && (
                                <>
                                    <button type="button" onClick={() => startEditing(m)}>Edit</button>
                                    <button type="button" onClick={() => remove(m)}>Delete</button>
                                </>
                            )}
                        </span>
                    </div>
                ))}
            </div>
            {editing && <div className="chat-editing">Editing your message<button type="button" className="btn btn-link btn-sm p-0 ms-auto" onClick={stopEditing}>Cancel</button></div>}
            <form className="chat-form" onSubmit={send}>
                <input ref={input} className="form-control" aria-label="Write a message" placeholder="Write a message" maxLength={2000} value={text} onChange={e => setText(e.target.value)} />
                <button className="btn btn-primary" disabled={busy || !text.trim()} aria-label={editing ? 'Save message' : 'Send'}><i className={`fas ${editing ? 'fa-check' : 'fa-paper-plane'}`}></i></button>
            </form>
        </>
    );
};

export default ChatLog;
