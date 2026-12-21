import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../lib/api';
import { useAuth } from '../auth/AuthContext';
import { Modal } from './ui/Misc';
import { Textarea } from './ui/Field';
import { Button } from './ui/Button';
import { useToast } from './ui/Toast';

export function ChatModal({ open, onClose, sellerId, sellerName, productId, orderId, preset }: { open: boolean; onClose: () => void; sellerId: string; sellerName: string; productId?: string; orderId?: string; preset?: string }) {
  const [body, setBody] = useState(preset ?? '');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const nav = useNavigate();
  const { user } = useAuth();
  const send = async () => {
    setBusy(true);
    try {
      const r = await api.post<{ conversationId: string }>('/messages', { sellerId, productId, orderId, body });
      toast.success('Message sent');
      onClose();
      nav(`/messages?c=${r.conversationId}`);
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={`Message ${sellerName}`}>
      {user?.role !== 'CUSTOMER' ? <p className="text-sm text-muted">Sign in with a customer account to message designers.</p> : (
        <div className="space-y-4">
          <Textarea label="Your message" value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} placeholder="Ask about fabric, fit, timelines or a custom idea…" />
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button onClick={send} loading={busy} disabled={!body.trim()}>Send</Button></div>
        </div>
      )}
    </Modal>
  );
}
