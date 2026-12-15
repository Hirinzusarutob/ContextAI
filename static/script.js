const STORAGE = {
    chats: "contextai_chats",
    memories: "contextai_memories",
    voice: "contextai_voice",
    useMemory: "contextai_use_memory"
};

const $ = (id) => document.getElementById(id);

let chats = load(STORAGE.chats, []);
let memories = load(STORAGE.memories, []);
let currentChatId = null;
let isSending = false;

function load(key, fallback) {
    try {
        const value = JSON.parse(localStorage.getItem(key));
        return value ?? fallback;
    } catch {
        return fallback;
    }
}

function save(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

function createId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function currentChat() {
    return chats.find(chat => chat.id === currentChatId);
}

function createChat() {
    const chat = {
        id: createId(),
        title: "New conversation",
        messages: [],
        updatedAt: new Date().toISOString()
    };

    chats.unshift(chat);
    currentChatId = chat.id;
    save(STORAGE.chats, chats);
    renderAll();
    showView("chat");
    return chat;
}

function ensureChat() {
    return currentChat() || createChat();
}

function saveChats() {
    save(STORAGE.chats, chats);
    renderSidebarHistory();
    renderHistory();
}

function showView(viewName) {
    document.querySelectorAll(".view").forEach(view => {
        view.classList.remove("active");
    });

    const target = $(viewName + "View");
    if (target) target.classList.add("active");

    document.querySelectorAll(".nav-item").forEach(button => {
        button.classList.toggle("active", button.dataset.view === viewName);
    });

    const titles = {
        chat: "AI Assistant",
        history: "Conversation history",
        memory: "Saved memory"
    };

    $("pageTitle").textContent = titles[viewName] || "ContextAI";
    $("sidebar").classList.remove("open");

    if (viewName === "history") renderHistory();
    if (viewName === "memory") renderMemories();
}

function openChat(chatId) {
    currentChatId = chatId;
    renderChat();
    showView("chat");
}

function renderChat() {
    const chat = currentChat();
    const messages = $("messages");
    messages.innerHTML = "";

    const welcome = $("welcomeScreen");
    welcome.classList.toggle("hidden", Boolean(chat && chat.messages.length));

    if (!chat) return;

    chat.messages.forEach(message => {
        addMessageToScreen(message.role, message.content);
    });

    scrollToBottom();
}

function addMessageToScreen(role, content) {
    const row = document.createElement("div");
    row.className = "message-row " + (role === "user" ? "user-row" : "assistant-row");

    const avatar = document.createElement("div");
    avatar.className = "message-avatar " +
        (role === "user" ? "user-avatar" : "assistant-avatar");
    avatar.textContent = role === "user" ? "U" : "✳";

    const contentArea = document.createElement("div");
    contentArea.className = "message-content";

    const author = document.createElement("div");
    author.className = "message-author";
    author.textContent = role === "user" ? "You" : "ContextAI";

    const bubble = document.createElement("div");
    bubble.className = "message-bubble";
    bubble.textContent = content;

    contentArea.append(author, bubble);
    row.append(avatar, contentArea);
    $("messages").appendChild(row);
}

function scrollToBottom() {
    const area = $("chatScroll");
    requestAnimationFrame(() => {
        area.scrollTop = area.scrollHeight;
    });
}

function setLoading(loading) {
    $("typingIndicator").classList.toggle("hidden", !loading);
    $("sendBtn").disabled = loading;
    $("sendBtn").style.opacity = loading ? ".5" : "1";
    $("messageInput").disabled = loading;

    if (loading) scrollToBottom();
}

async function sendMessage(text) {
    const message = text.trim();
    if (!message || isSending) return;

    const chat = ensureChat();

    chat.messages.push({
        role: "user",
        content: message
    });

    if (chat.messages.length === 1) {
        chat.title = message.length > 42
            ? message.slice(0, 42) + "..."
            : message;
    }

    chat.updatedAt = new Date().toISOString();
    saveChats();

    $("welcomeScreen").classList.add("hidden");
    addMessageToScreen("user", message);
    $("messageInput").value = "";
    resizeInput();

    isSending = true;
    setLoading(true);

    const history = chat.messages.slice(0, -1).map(item => ({
        role: item.role,
        content: item.content
    }));

    const savedMemory = $("memoryToggle").checked ? memories : [];

    try {
        const response = await fetch("/api/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                message: message,
                history: history,
                memory: savedMemory
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || data.message || "The server could not process your request.");
        }

        const reply = data.reply || data.response || data.text ||
            data.answer || data.message;

        if (typeof reply !== "string" || !reply.trim()) {
            throw new Error("The server returned an empty response. Check the Flask API response format.");
        }

        chat.messages.push({
            role: "assistant",
            content: reply
        });

        chat.updatedAt = new Date().toISOString();
        saveChats();
        addMessageToScreen("assistant", reply);

        if ($("voiceResponseToggle").checked) {
            speak(reply);
        }

    } catch (error) {
        const errorMessage = "Sorry, I couldn't get a response. " +
            error.message + " Please check that the Flask server is running.";

        chat.messages.push({
            role: "assistant",
            content: errorMessage
        });

        saveChats();
        addMessageToScreen("assistant", errorMessage);

    } finally {
        isSending = false;
        setLoading(false);
        $("messageInput").disabled = false;
        $("messageInput").focus();
        scrollToBottom();
    }
}

function renderSidebarHistory() {
    const container = $("sidebarHistory");
    container.innerHTML = "";

    const recent = chats.slice(0, 8);

    if (!recent.length) {
        container.innerHTML = '<p class="empty-sidebar">Your conversations will appear here.</p>';
        return;
    }

    recent.forEach(chat => {
        const button = document.createElement("button");
        button.className = "history-entry";
        button.textContent = chat.title || "New conversation";
        button.title = button.textContent;
        button.addEventListener("click", () => openChat(chat.id));
        container.appendChild(button);
    });
}

function renderHistory() {
    const container = $("historyList");
    container.innerHTML = "";

    if (!chats.length) {
        container.innerHTML = '<p class="empty-message">No conversations yet. Start a new chat!</p>';
        return;
    }

    chats.forEach(chat => {
        const card = document.createElement("div");
        card.className = "history-card";

        const openButton = document.createElement("button");
        openButton.textContent = chat.title || "New conversation";
        openButton.addEventListener("click", () => openChat(chat.id));

        const details = document.createElement("small");
        const date = new Date(chat.updatedAt);
        details.textContent = (Number.isNaN(date.getTime()) ? "" : date.toLocaleString()) +
            " · " + chat.messages.length + " messages";

        openButton.appendChild(details);

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete";
        deleteButton.className = "danger-button";
        deleteButton.addEventListener("click", () => {
            if (!confirm("Delete this conversation?")) return;

            chats = chats.filter(item => item.id !== chat.id);

            if (currentChatId === chat.id) {
                currentChatId = null;
                $("messages").innerHTML = "";
                $("welcomeScreen").classList.remove("hidden");
            }

            saveChats();
            renderHistory();
        });

        card.append(openButton, deleteButton);
        container.appendChild(card);
    });
}

function renderMemories() {
    const container = $("memoryList");
    container.innerHTML = "";
    $("memoryCount").textContent = memories.length +
        (memories.length === 1 ? " item" : " items");

    if (!memories.length) {
        container.innerHTML = '<p class="empty-message">No saved memories yet.</p>';
        return;
    }

    memories.forEach((memory, index) => {
        const item = document.createElement("div");
        item.className = "memory-item";

        const text = document.createElement("span");
        text.textContent = memory;

        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "Remove";
        remove.addEventListener("click", () => {
            memories.splice(index, 1);
            save(STORAGE.memories, memories);
            renderMemories();
        });

        item.append(text, remove);
        container.appendChild(item);
    });
}

function renderAll() {
    renderSidebarHistory();
    renderHistory();
    renderMemories();
    renderChat();
}

function resizeInput() {
    const input = $("messageInput");
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 150) + "px";
}

function speak(text) {
    if (!("speechSynthesis" in window)) {
        alert("Speech output is not supported by this browser.");
        return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1;
    utterance.pitch = 1;
    window.speechSynthesis.speak(utterance);
}

// Chat form
$("chatForm").addEventListener("submit", event => {
    event.preventDefault();
    sendMessage($("messageInput").value);
});

$("messageInput").addEventListener("input", resizeInput);

$("messageInput").addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        $("chatForm").requestSubmit();
    }
});

// New conversation
$("newChatBtn").addEventListener("click", () => {
    currentChatId = null;
    createChat();
    $("messageInput").focus();
});

// Navigation
document.querySelectorAll(".nav-item").forEach(button => {
    button.addEventListener("click", () => showView(button.dataset.view));
});

// Suggested prompts
document.querySelectorAll(".suggestion-card").forEach(button => {
    button.addEventListener("click", () => {
        sendMessage(button.dataset.prompt || "");
    });
});

// Clear current conversation
$("clearChatBtn").addEventListener("click", () => {
    const chat = currentChat();

    if (!chat || !chat.messages.length) return;
    if (!confirm("Clear the messages in this conversation?")) return;

    chat.messages = [];
    chat.title = "New conversation";
    chat.updatedAt = new Date().toISOString();

    saveChats();
    renderChat();
});

// Memory form
$("memoryForm").addEventListener("submit", event => {
    event.preventDefault();

    const input = $("memoryInput");
    const value = input.value.trim();

    if (!value) return;

    if (memories.includes(value)) {
        alert("That memory is already saved.");
        return;
    }

    memories.push(value);
    save(STORAGE.memories, memories);
    input.value = "";
    renderMemories();
});

// Settings modal
$("settingsBtn").addEventListener("click", () => {
    $("settingsModal").classList.remove("hidden");
});

$("closeSettingsBtn").addEventListener("click", () => {
    $("settingsModal").classList.add("hidden");
});

$("settingsModal").addEventListener("click", event => {
    if (event.target === $("settingsModal")) {
        $("settingsModal").classList.add("hidden");
    }
});

// Save settings
$("voiceResponseToggle").checked = load(STORAGE.voice, false);
$("memoryToggle").checked = load(STORAGE.useMemory, true);

$("voiceResponseToggle").addEventListener("change", event => {
    save(STORAGE.voice, event.target.checked);
});

$("memoryToggle").addEventListener("change", event => {
    save(STORAGE.useMemory, event.target.checked);
});

// Clear all local data
$("clearDataBtn").addEventListener("click", () => {
    if (!confirm("This will permanently clear all locally saved conversations and memories. Continue?")) {
        return;
    }

    chats = [];
    memories = [];
    currentChatId = null;

    save(STORAGE.chats, chats);
    save(STORAGE.memories, memories);

    renderAll();
    showView("chat");
    $("settingsModal").classList.add("hidden");
});

// Mobile sidebar
$("menuBtn").addEventListener("click", () => {
    $("sidebar").classList.toggle("open");
});

// Voice input
const SpeechRecognition = window.SpeechRecognition ||
    window.webkitSpeechRecognition;

if (SpeechRecognition) {
    const recognition = new SpeechRecognition();
    recognition.lang = navigator.language || "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    $("voiceBtn").addEventListener("click", () => {
        try {
            recognition.start();
            $("voiceBtn").textContent = "●";
        } catch {
            recognition.stop();
        }
    });

    recognition.addEventListener("result", event => {
        const transcript = event.results[0][0].transcript;
        $("messageInput").value = transcript;
        resizeInput();
        $("messageInput").focus();
    });

    recognition.addEventListener("end", () => {
        $("voiceBtn").textContent = "🎙";
    });

    recognition.addEventListener("error", event => {
        $("voiceBtn").textContent = "🎙";
        if (event.error !== "no-speech") {
            alert("Voice input error: " + event.error);
        }
    });
} else {
    $("voiceBtn").addEventListener("click", () => {
        alert("Voice input is not supported in this browser. Try Microsoft Edge or Google Chrome.");
    });
}

// Initial page setup
renderAll();
showView("chat");
