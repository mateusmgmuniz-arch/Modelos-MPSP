export const copyRichText = async (html: string) => {
  const text = html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (navigator.clipboard && "write" in navigator.clipboard && typeof ClipboardItem !== "undefined") {
    const blobHtml = new Blob([html], { type: "text/html" });
    const blobText = new Blob([text], { type: "text/plain" });
    const data = [new ClipboardItem({ "text/html": blobHtml, "text/plain": blobText })];
    await navigator.clipboard.write(data);
    return;
  }

  const container = document.createElement("div");
  container.innerHTML = html;
  container.style.position = "fixed";
  container.style.pointerEvents = "none";
  container.style.opacity = "0";
  document.body.appendChild(container);

  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(container);
  selection?.removeAllRanges();
  selection?.addRange(range);

  document.execCommand("copy");
  selection?.removeAllRanges();
  document.body.removeChild(container);
};
