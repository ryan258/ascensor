/**
 * Feature-detected Web Speech API dictation controller.
 * Cleanly disables itself when the browser has no SpeechRecognition support.
 */
export function createVoiceController({ button, onTranscript, onStateChange }) {
  const Recognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  if (!Recognition) {
    button.disabled = true;
    button.title = 'Voice dictation unavailable in this browser';
    button.setAttribute('aria-pressed', 'false');
    return {
      supported: false,
      isListening: () => false,
      toggle: () => false,
      stop: () => {}
    };
  }

  let recognition = null;
  let listening = false;

  function setListening(next) {
    listening = next;
    button.setAttribute('aria-pressed', next ? 'true' : 'false');
    button.textContent = next ? 'Listening…' : 'Voice ';
    if (!next) {
      const kbd = document.createElement('kbd');
      kbd.textContent = 'V';
      button.appendChild(kbd);
    }
    onStateChange?.(next);
  }

  function stop() {
    if (recognition && listening) {
      try {
        recognition.stop();
      } catch {
        // Ignore stop errors
      }
    }
    setListening(false);
  }

  function start() {
    recognition = new Recognition();
    recognition.lang = navigator.language || 'en-US';
    recognition.interimResults = false;
    recognition.continuous = true;

    recognition.onresult = (event) => {
      const parts = [];
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        if (event.results[i].isFinal) {
          parts.push(event.results[i][0].transcript.trim());
        }
      }
      const text = parts.filter(Boolean).join(' ');
      if (text) onTranscript(text);
    };

    recognition.onerror = () => {
      setListening(false);
    };

    recognition.onend = () => {
      setListening(false);
    };

    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  }

  return {
    supported: true,
    isListening: () => listening,
    toggle() {
      if (listening) {
        stop();
        return false;
      }
      start();
      return true;
    },
    stop
  };
}
