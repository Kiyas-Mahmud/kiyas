/* kiyas.me/card: fills in phone links, copy, share and the QR code. */
(() => {
  "use strict";

  let data = {};
  try {
    data = JSON.parse(document.getElementById("cardData").textContent);
  } catch {
    /* no data */
  }
  const phone = data.p ? atob(data.p) : "";
  const wa = data.w ? atob(data.w) : "";
  const cardUrl = data.url || location.href;

  // "+8801609785885" → "+880 1609 785885" for display
  const pretty = (p) => {
    const m = p.match(/^\+880(\d{4})(\d+)$/);
    return m ? `+880 ${m[1]} ${m[2]}` : p;
  };

  document.querySelectorAll("[data-tel]").forEach((a) => {
    if (!phone) return;
    a.href = `tel:${phone}`;
    if (a.hasAttribute("data-show")) a.textContent = pretty(phone);
  });
  document.querySelectorAll("[data-wa]").forEach((a) => {
    if (wa) a.href = `https://wa.me/${wa}`;
  });

  const toastEl = document.getElementById("toast");
  let timer = 0;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("on");
    clearTimeout(timer);
    timer = setTimeout(() => toastEl.classList.remove("on"), 2400);
  }

  async function copy(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${label} copied`);
    } catch {
      toast(text);
    }
  }

  document.addEventListener("click", (e) => {
    const c = e.target.closest("[data-copy]");
    if (c) return copy(c.dataset.copy, "Email");
    if (e.target.closest("[data-copy-phone]") && phone) return copy(pretty(phone), "Phone number");
  });

  document.getElementById("shareBtn")?.addEventListener("click", async () => {
    const share = { title: `${data.name || "Contact"} · Contact card`, url: cardUrl };
    if (navigator.share) {
      try {
        await navigator.share(share);
      } catch {
        /* cancelled */
      }
    } else {
      copy(cardUrl, "Card link");
    }
  });

  // QR code for this card (qrcodejs from cdnjs)
  const qrBox = document.getElementById("qr");
  function drawQR(el, size) {
    if (!el || typeof QRCode === "undefined") return null;
    el.innerHTML = "";
    return new QRCode(el, { text: cardUrl, width: size, height: size, colorDark: "#06080f", colorLight: "#ffffff", correctLevel: QRCode.CorrectLevel.M });
  }
  drawQR(qrBox, 180);

  // Download a large, print-ready QR as PNG
  document.getElementById("qrDownload")?.addEventListener("click", () => {
    const tmp = document.createElement("div");
    tmp.style.cssText = "position:absolute;left:-9999px";
    document.body.append(tmp);
    if (!drawQR(tmp, 1024)) return toast("QR is still loading, try again");
    setTimeout(() => {
      const canvas = tmp.querySelector("canvas");
      if (!canvas) return tmp.remove();
      // add a white margin around the code
      const pad = 96;
      const out = document.createElement("canvas");
      out.width = out.height = canvas.width + pad * 2;
      const ctx = out.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(canvas, pad, pad);
      const a = document.createElement("a");
      a.href = out.toDataURL("image/png");
      a.download = `${(data.name || "contact").replace(/\s+/g, "-")}-card-QR.png`;
      document.body.append(a);
      a.click();
      a.remove();
      tmp.remove();
    }, 60);
  });
})();
