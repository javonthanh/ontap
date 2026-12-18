import { ShuffledQuizQuestion } from "./local-quiz-storage";

const OPTION_LABELS = ["A", "B", "C", "D"];

export interface SpeakCallbacks {
  onWordBoundary?: (charIndex: number, charLength: number) => void;
  onEnd?: () => void;
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(text: string, callbacks?: SpeakCallbacks) {
  if (
    typeof window === "undefined" ||
    !("speechSynthesis" in window) ||
    !text.trim()
  ) {
    callbacks?.onEnd?.();
    return;
  }

  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  const voices = window.speechSynthesis.getVoices();
  const viVoice = voices.find((v) => v.lang.toLowerCase().includes("vi"));

  if (viVoice) {
    utter.voice = viVoice;
    utter.lang = viVoice.lang;
  } else {
    utter.lang = "vi-VN";
  }
  utter.rate = 1.0;

  if (callbacks?.onWordBoundary) {
    utter.onboundary = (event) => {
      if (event.name === "word") {
        const start = event.charIndex;
        let len = event.charLength;
        if (!len || len <= 0) {
          const rest = text.slice(start);
          const match = rest.match(/^\S+/);
          len = match ? match[0].length : 1;
        }
        callbacks.onWordBoundary?.(start, len);
      }
    };
  }

  utter.onend = () => callbacks?.onEnd?.();
  utter.onerror = () => callbacks?.onEnd?.();

  window.speechSynthesis.speak(utter);
}

export function formatQuestionSpeech(
  q: ShuffledQuizQuestion,
  displayNumber: number
): string {
  const cleanQ =
    q.type === "drag_fill"
      ? q.question.replace(/___+/g, " chỗ trống ")
      : q.question;
  return `Câu ${displayNumber}: ${cleanQ}`;
}

export function formatOptionsSpeech(q: ShuffledQuizQuestion): string {
  if ((q.type === "single" || q.type === "multiple") && q.options?.length) {
    return q.options
      .map((opt, idx) => `Đáp án ${OPTION_LABELS[idx]}: ${opt}`)
      .join(". ");
  }
  if (q.type === "true_false") {
    return "Lựa chọn Đúng hoặc Sai.";
  }
  if (q.type === "matching" && q.pairs?.length) {
    return `Ghép nối các mục: ${q.pairs.map((p) => p.left).join(", ")}.`;
  }
  if (q.type === "drag_fill" && q.shuffledWordPool?.length) {
    return `Các từ khóa gợi ý: ${q.shuffledWordPool.join(", ")}.`;
  }
  return "Nhập câu trả lời tự luận của bạn.";
}
