import React, { useCallback, useState } from 'react';
import api, { errorMessage } from '../../api';
import { useShop } from '../../context/useShop';
import { usePolling } from '../../hooks/usePolling';
import { formatDate } from '../../types';
import type { ChatMessage } from '../../types';
import ChatLog from '../ChatLog';
import { EmptyState } from '../ui';

export interface Thread {
    userId: string;
    name: string;
    contact: string;
    lastText: string;
    lastSender: ChatMessage['sender'];
    lastAt: string;
    unread: number;
}

const Conversation: React.FC<{ userId: string; onChanged: () => void }> = ({ userId, onChanged }) => {
    const { toast } = useShop();
    const [messages, setMessages] = useState<ChatMessage[] | null>(null);
    const load = useCallback(async () => {
        setMessages((await api.get<{ messages: ChatMessage[] }>(`/messages/threads/${userId}`)).data.messages);
    }, [userId]);
    usePolling(load, 5_000);

    const send = async (text: string) => {
        try {
            await api.post(`/messages/threads/${userId}`, { text });
            await load();
            onChanged();
            return true;
        } catch (err) {
            toast(errorMessage(err, 'The message was not sent. Please try again.'), 'error');
            return false;
        }
    };
    if (!messages) return <p className="muted p-4">Loading messages…</p>;
    return <ChatLog messages={messages} me="admin" onSend={send} empty="No messages yet." />;
};

const AdminChats: React.FC<{ threads: Thread[] | null; selected: string | null; onSelect: (id: string) => void; onChanged: () => void }> = ({ threads, selected, onSelect, onChanged }) => {
    if (!threads) return <p className="muted">Loading chats…</p>;
    if (threads.length === 0) return <div className="panel"><EmptyState icon="fa-comments" title="No customer chats yet">When a customer writes to you, it appears here.</EmptyState></div>;
    const current = threads.find(t => t.userId === selected);
    return (
        <div className="panel admin-chat">
            <div className="threads">
                {threads.map(t => (
                    <button key={t.userId} type="button" className={`thread ${t.userId === selected ? 'active' : ''}`} onClick={() => onSelect(t.userId)}>
                        <span className="d-flex justify-content-between gap-2">
                            <strong style={{ color: 'var(--ink)' }}>{t.name}</strong>
                            {t.unread > 0 && t.userId !== selected ? <span className="count position-static">{t.unread}</span> : <span className="muted tiny text-nowrap">{formatDate(t.lastAt)}</span>}
                        </span>
                        <span className="d-block text-truncate small muted">{t.lastSender === 'admin' ? 'You: ' : ''}{t.lastText}</span>
                    </button>
                ))}
            </div>
            <div className="d-flex flex-column" style={{ minHeight: 0 }}>
                {selected ? (
                    <>
                        <div className="px-3 py-2 border-bottom"><strong style={{ color: 'var(--ink)' }}>{current?.name ?? 'Customer'}</strong> <span className="muted small">{current?.contact}</span></div>
                        <Conversation key={selected} userId={selected} onChanged={onChanged} />
                    </>
                ) : <EmptyState icon="fa-comments" title="Choose a customer to read their messages" />}
            </div>
        </div>
    );
};

export default AdminChats;
