import os
from flask import Flask, render_template, request, jsonify
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

app = Flask(__name__)
app.config["JSON_SORT_KEYS"] = False

MODEL_NAME = "gemini-3.5-flash-lite"
API_KEY = os.getenv("GEMINI_API_KEY", "").strip()

client = genai.Client(api_key=API_KEY) if API_KEY else None

SYSTEM_INSTRUCTION = """
You are ContextAI, an intelligent, context-aware virtual assistant.

Your responsibilities:
- Understand the user's current question and conversation context.
- Use relevant information from the supplied conversation history.
- Use user-provided saved memory when it is relevant.
- Give accurate, clear, friendly and helpful answers.
- Explain complex topics in simple steps.
- Avoid inventing facts or pretending to know information.
- Respect user privacy and never request passwords or secret credentials.
- Format responses using readable Markdown.
"""

@app.route("/")
def home():
    return render_template("index.html")


@app.route("/api/health")
def health():
    return jsonify({
        "status": "online",
        "application": "ContextAI",
        "model": MODEL_NAME,
        "gemini_configured": client is not None
    })


@app.route("/api/chat", methods=["POST"])
def chat():
    if client is None:
        return jsonify({
            "error": "Gemini API key is missing. Configure GEMINI_API_KEY in your .env file."
        }), 503

    data = request.get_json(silent=True) or {}

    message = str(data.get("message", "")).strip()
    history = data.get("history", [])
    memory = data.get("memory", [])

    if not message:
        return jsonify({"error": "Please enter a message."}), 400

    if len(message) > 12000:
        return jsonify({"error": "Message is too long. Please shorten it."}), 400

    if not isinstance(history, list):
        history = []

    if not isinstance(memory, list):
        memory = []

    context_parts = []

    if memory:
        safe_memory = [
            str(item)[:1000]
            for item in memory[-15:]
            if isinstance(item, (str, int, float))
        ]
        if safe_memory:
            context_parts.append(
                "USER'S SAVED MEMORY:\n" + "\n".join(safe_memory)
            )

    for item in history[-12:]:
        if not isinstance(item, dict):
            continue

        role = item.get("role", "")
        content = str(item.get("content", "")).strip()

        if role in ("user", "assistant") and content:
            label = "User" if role == "user" else "ContextAI"
            context_parts.append(f"{label}: {content[:3000]}")

    context_parts.append(f"User: {message}")
    prompt = "\n\n".join(context_parts)

    try:
        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_INSTRUCTION,
                temperature=0.7,
                max_output_tokens=2048
            )
        )

        reply = response.text

        if not reply:
            return jsonify({
                "error": "Gemini returned an empty response. Please try again."
            }), 502

        return jsonify({
            "reply": reply,
            "model": MODEL_NAME
        })

    except Exception as error:
        app.logger.exception("Gemini request failed")
        return jsonify({
            "error": "Unable to generate a response. Check your API key, model access and internet connection."
        }), 502


@app.errorhandler(404)
def not_found(error):
    return jsonify({"error": "The requested resource was not found."}), 404


@app.errorhandler(500)
def server_error(error):
    return jsonify({"error": "An internal server error occurred."}), 500


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)


