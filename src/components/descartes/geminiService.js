// Chat goes through the server (POST /api/descartes), which holds the API key,
// the system prompt and the competition manual. Nothing secret reaches the browser.
export const callGemini = async (messages) => {
    const conversation = messages.filter((m) => m.role === 'user' || m.role === 'assistant');
    const response = await fetch('/api/descartes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: conversation }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
    return data.reply;
};
