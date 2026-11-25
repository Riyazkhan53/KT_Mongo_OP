export async function copyToClipboard(text) {
  if (typeof text !== "string") {
    text = String(text);
  }

  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch (err) {
      console.warn("Clipboard API failed, falling back to execCommand", err);
    }
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  textarea.style.top = "0";
  document.body.appendChild(textarea);

  const selection = document.getSelection();
  const range = document.createRange();
  range.selectNodeContents(textarea);
  selection.removeAllRanges();
  selection.addRange(range);

  let success = false;
  try {
    success = document.execCommand("copy");
  } catch (err) {
    console.error("execCommand copy failed", err);
  }

  selection.removeAllRanges();
  document.body.removeChild(textarea);

  if (!success) {
    throw new Error("Failed to copy text to clipboard");
  }
}
