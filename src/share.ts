export type ShareOutcome = "shared" | "cancelled" | "copied" | "blocked";

/**
 * Opens the phone's share menu, or copies the text where there isn't one. Both need https, and
 * browsers inside other apps often lack them, so there is an older copy method as a last resort.
 */
export async function shareResult(text: string, preferMenu: boolean): Promise<ShareOutcome> {
  if (preferMenu && navigator.share) {
    try {
      await navigator.share({ text });
      return "shared";
    } catch (error) {
      if ((error as Error).name === "AbortError") return "cancelled";
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return copyFromField(text) ? "copied" : "blocked";
  }
}

function copyFromField(text: string): boolean {
  const field = document.createElement("textarea");
  field.value = text;
  field.readOnly = true;
  field.style.cssText = "position:fixed;top:0;opacity:0;font-size:16px";
  document.body.append(field);
  field.select();
  field.setSelectionRange(0, text.length);
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
  }
}
