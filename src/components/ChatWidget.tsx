import React, { useEffect } from 'react';
import api, { errorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import { useShop } from '../context/useShop';
import ChatLog from './ChatLog';

/** Customer chat. Order updates (accepted, rejected, shipped…) arrive here too. */
const ChatWidget: React.FC<{ onRequestLogin: () => void }> = ({ onRequestLogin }) => {
    const { isLoggedIn, isStaff } = useAuth();
    const { messages, unread, chatOpen, setChatOpen, refreshMessages, markMessagesRead, toast } = useShop();
    const open = chatOpen && isLoggedIn;

    useEffect(() => {
        if (open && unread > 0) markMessagesRead().catch(() => { /* stays unread, tried again on next update */ });
    }, [open, unread, markMessagesRead]);

    if (isStaff) return null;

    const send = async (text: string) => {
        try {
            await api.post('/messages', { text });
            await refreshMessages();
            return true;
        } catch (err) {
            toast(errorMessage(err, 'Your message was not sent. Please try again.'), 'error');
            return false;
        }
    };

    if (!open) {
        return (
            <button type="button" className="chat-button" aria-label={`Chat with us${unread ? `, ${unread} unread` : ''}`} onClick={() => (isLoggedIn ? setChatOpen(true) : onRequestLogin())}>
                <i className="fas fa-comment-dots fs-5"></i><span>Chat with us</span>
                {unread > 0 && <b className="count">{unread}</b>}
            </button>
        );
    }
    return (
        <div className="chat-panel" role="dialog" aria-label="Chat with RBOTICS">
            <div className="chat-head">
                <div><strong>RBOTICS support</strong><div className="tiny" style={{ color: '#b9ced4' }}>Order updates and help</div></div>
                <button type="button" className="btn-close btn-close-white" aria-label="Close chat" onClick={() => setChatOpen(false)}></button>
            </div>
            <ChatLog messages={messages} me="customer" onSend={send} onChanged={refreshMessages} empty="Ask us anything about a product or your order." onOpenOrder={() => setChatOpen(false)} />
        </div>
    );
};

export default ChatWidget;
