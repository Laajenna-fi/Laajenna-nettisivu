function escHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!process.env.RESEND_API_KEY) {
    return res.status(500).json({ error: "RESEND_API_KEY is not configured." });
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: "Invalid JSON" });
    }
  }

  const { name, email, message } = body ?? {};

  if (!name?.trim() || !email?.trim() || !message?.trim()) {
    return res.status(400).json({ error: "Kaikki kentät ovat pakollisia." });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Tarkista sähköpostiosoite." });
  }

  const safeName = escHtml(name);
  const safeEmail = escHtml(email);
  const safeMessage = escHtml(message);
  const from = process.env.RESEND_FROM_EMAIL || "hei@laajenna.fi";
  const to = process.env.RESEND_TO_EMAIL || "hei@laajenna.fi";

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to,
        reply_to: email,
        subject: `Uusi yhteydenotto — ${safeName}`,
        html: `
          <h2 style="font-family:sans-serif">Uusi yhteydenotto</h2>
          <p style="font-family:sans-serif"><strong>Nimi:</strong> ${safeName}</p>
          <p style="font-family:sans-serif"><strong>Sähköposti:</strong> <a href="mailto:${safeEmail}">${safeEmail}</a></p>
          <p style="font-family:sans-serif"><strong>Viesti:</strong></p>
          <p style="font-family:sans-serif;white-space:pre-wrap">${safeMessage}</p>
        `,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      let errorBody = errorText;

      try {
        errorBody = JSON.parse(errorText);
      } catch {
        // Keep the plain text body when Resend does not return JSON.
      }

      console.error("Resend error:", {
        status: response.status,
        statusText: response.statusText,
        errorBody,
      });
      return res.status(response.status).json({
        error:
          errorBody?.message ||
          errorBody?.error ||
          "Viestin lähetys epäonnistui.",
      });
    }

    return res.status(200).json({ success: true });
  } catch (err) {
    console.error("Contact handler error:", err);
    return res.status(500).json({ error: "Palvelinvirhe." });
  }
}
