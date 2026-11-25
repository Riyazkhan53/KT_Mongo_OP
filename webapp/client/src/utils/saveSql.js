export async function saveSql(content, defaultInput = "maria_query") {
  if (typeof content !== "string" || !content) return;

  const userInput = window.prompt("Enter file name suffix:", defaultInput);
  if (userInput === null) return;

  const suffix = userInput.trim() || defaultInput;
  const date = new Date().toLocaleDateString("en-GB").replace(/\//g, "-");
  const filename = `DC-[env-cmn-plt-ds]-${suffix}-${date}.sql`;

  try {
    const res = await fetch("/api/save-sql", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, filename }),
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Save failed");
    window.alert(`Saved to:\n${data.path}`);
  } catch (err) {
    window.alert(`Failed to save SQL file: ${err.message}`);
  }
}
