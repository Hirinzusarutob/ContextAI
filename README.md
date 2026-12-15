# ContextAI – Context-Aware Virtual Assistant

ContextAI is an AI-powered virtual assistant built using Flask, Python, and the Google Gemini API.

## Features
- AI-powered conversational chat
- Context-aware conversation history
- Browser-based chat history
- User-managed memory
- Voice input and speech responses
- Responsive dark-themed interface
- Secure API key management

## Technology
- Python 3.12
- Flask
- Google Gemini API
- HTML, CSS and JavaScript
- Browser LocalStorage
- Web Speech API

## Setup

1. Create and activate a Python virtual environment.
2. Install dependencies:

   `pip install -r requirements.txt`

3. Add your Gemini API key to `.env`:

   `GEMINI_API_KEY=your_api_key_here`

4. Run the application:

   `python app.py`

5. Open http://127.0.0.1:5000 in your browser.

## Security

Never share or upload your `.env` file. Keep your API key private.

## Project Structure

    ContextAI/
    ├── app.py
    ├── requirements.txt
    ├── .env
    ├── README.md
    ├── templates/
    │   └── index.html
    └── static/
        ├── style.css
        └── script.js

## License

Created for educational and development purposes.

## Live Demo

[Open ContextAI](https://contextai-jggq.onrender.com)
