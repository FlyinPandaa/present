export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    textarea.remove();
    return copied;
  }
}

export async function copyChatText(text: string): Promise<boolean> {
  return copyText(formatForChatPaste(text));
}

export function formatForChatPaste(text: string): string {
  const lines = text.replaceAll("\r\n", "\n").split("\n");
  const output: string[] = [];
  let paragraph: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length > 0) {
      output.push(paragraph.join(" "));
      paragraph = [];
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      if (output.at(-1) !== "") output.push("");
      continue;
    }

    if (/^(?:[-•*]|\d+[.)])\s+/.test(trimmed)) {
      flushParagraph();
      output.push(trimmed);
      continue;
    }

    paragraph.push(trimmed);
  }

  flushParagraph();
  while (output.at(-1) === "") output.pop();
  return output.join("\n");
}
