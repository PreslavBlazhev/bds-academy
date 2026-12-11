"use client";

// Резервна страница при грешка в основния layout. Без зависимости от стиловете на приложението.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="bg">
      <body style={{ fontFamily: "system-ui, sans-serif", color: "#0F172A", margin: 0 }}>
        <main style={{ maxWidth: 560, margin: "15vh auto", padding: "0 20px" }}>
          <h1 style={{ fontSize: 28 }}>Нещо се обърка</h1>
          <p style={{ color: "#334155", fontSize: 17 }}>Възникна неочаквана грешка. Опитайте отново след малко.</p>
          <button onClick={() => retry()} style={{ marginTop: 16, background: "#2563EB", color: "#fff", border: 0, borderRadius: 10, padding: "12px 18px", fontSize: 16, fontWeight: 600, cursor: "pointer" }}>Опитай отново</button>
        </main>
      </body>
    </html>
  );
}
