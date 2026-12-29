import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDate } from '../types';
import type { ChatMessage } from '../types';

/** Messages plus the box to write one. Used by the customer's chat and the admin's. */
const ChatLog: React.FC<{
    messages: ChatMessage[];
    me: 'customer' | 'admin';
    onSend: (text: string) => Promise<boolean>;
    empty: string;
    onOpenOrder?: () => void;
}> = ({ messages, me, onSend, empty, onOpenOrder }) => {
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const log = useRef<HTMLDivElement>(null);
    const lastId = messages.at(-1)?.id;

    useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [lastId]);

    const send = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!text.trim() || busy) return;
        setBusy(true);
        if (await onSend(text.trim())) setText('');
        setBusy(false);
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
                        <time dateTime={m.createdAt}>{formatDate(m.createdAt, true)}</time>
                    </div>
                ))}
            </div>
            <form className="chat-form" onSubmit={send}>
                <input className="form-control" aria-label="Write a message" placeholder="Write a message" maxLength={2000} value={text} onChange={e => setText(e.target.value)} />
                <button className="btn btn-primary" disabled={busy || !text.trim()} aria-label="Send"><i className="fas fa-paper-plane"></i></button>
            </form>
        </>
    );
};

export default ChatLog;
