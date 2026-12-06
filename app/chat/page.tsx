"use client"

import { useState, type FormEvent } from "react";

const conversations = [
    { id: "1", title: "Build a landing page" },
    { id: "2", title: "Review a React component" },
];

const messages = [
    { id: "1", author: "You", text: "Help me build a landing page." },
    { id: "2", author: "Assistant", text: "What is the landing page for?" },
];

export default function Chat() {
    const [message, setMessage] = useState("");
    const [selectedConversationId, setSelectedConversationId] = useState("");
    const [image, setImage] = useState<File | null>(null);

    const canSend = message.trim().length > 0 || image !== null;

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        // Add your send logic here.
    }

    return (
        <div>
            <aside aria-labelledby="history-heading">
                <h2 id="history-heading">Chat history</h2>
                <button type="button">New chat</button>

                <ul>
                    {conversations.map((conversation) => (
                        <li key={conversation.id}>
                            <button type="button">{conversation.title}</button>
                        </li>
                    ))}
                </ul>
            </aside>

            <section aria-labelledby="conversation-heading">
                <h2 id="conversation-heading">Conversation</h2>

                <ol>
                    {messages.map((item) => (
                        <li key={item.id}>
                            <strong>{item.author}</strong>
                            <p>{item.text}</p>
                        </li>
                    ))}
                </ol>

                <form onSubmit={handleSubmit}>
                    <label htmlFor="chat-image">Attach an image</label>
                    <input
                        id="chat-image"
                        type="file"
                        accept="image/*"
                        onChange={(event) => {
                            setImage(event.currentTarget.files?.[0] ?? null);
                            event.currentTarget.value = "";
                        }}
                    />

                    {image && (
                        <div>
                            <span>{image.name}</span>
                            <button type="button" onClick={() => setImage(null)}>
                                Remove image
                            </button>
                        </div>
                    )}

                    <label htmlFor="chat-message">Message</label>
                    <textarea
                        id="chat-message"
                        placeholder="Let's build something..."
                        value={message}
                        onChange={(event) => setMessage(event.target.value)}
                        maxLength={5000}
                    />

                    <button type="submit" disabled={!canSend}>
                        Send
                    </button>
                </form>
            </section>
        </div>
    );
}
