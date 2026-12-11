import { useState } from 'react';
import { chatRequest } from '@/api-requests/chat.requests';

export default function Home() {
  const [reply, setReply] = useState('');
  return (
    <button
      className="rounded bg-blue-600 px-4 py-2 text-white"
      onClick={() => chatRequest('hello').then((r) => setReply(r.reply))}
    >
      Test AI {reply}
    </button>
  );
}
