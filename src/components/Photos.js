"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { toast } from "@/lib/toast";

/** Resize to max 1280px and re-encode as JPEG so uploads stay small (~150–300 KB). */
async function compress(file, max = 1280, quality = 0.72) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function getPosition() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  });
}

export default function Photos({ auditId, photos, locked, onChange }) {
  const [caption, setCaption] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function upload(e) {
    const files = [...(e.target.files || [])];
    e.target.value = "";
    if (!files.length) return;
    setError("");
    setBusy(true);
    try {
      setStatus("Getting location…");
      const pos = await getPosition();
      if (!pos) setError("Location unavailable — photos saved without GPS. Allow location access for geotagging.");
      for (const [i, f] of files.entries()) {
        setStatus(`Uploading ${i + 1} of ${files.length}…`);
        const image_data = await compress(f);
        await api(`/api/audits/${auditId}/photos`, {
          method: "POST",
          body: { image_data, caption: caption || f.name.replace(/\.[^.]+$/, ""), ...(pos || {}), taken_at: new Date().toISOString() },
        });
      }
      setCaption("");
      await onChange();
      toast(files.length > 1 ? `${files.length} photos added` : "Photo added");
    } catch (err) {
      setError(err.message);
    } finally {
      setStatus("");
      setBusy(false);
    }
  }

  async function remove(id) {
    if (!confirm("Delete this photo?")) return;
    try {
      await api(`/api/audits/${auditId}/photos/${id}`, { method: "DELETE" });
      await onChange();
      toast("Photo deleted");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      {!locked && (
        <div className="capture">
          <div>
            <div className="eyebrow">Evidence</div>
            <h2 style={{ margin: "2px 0 4px" }}>Capture geotagged photos</h2>
            <p className="small muted" style={{ margin: "0 0 12px" }}>
              On a phone this opens the camera. Every photo is stamped with GPS location and time.
            </p>
            <input style={{ maxWidth: 420 }} placeholder="Caption, e.g. Godown 2 — finished goods" value={caption}
              onChange={(e) => setCaption(e.target.value)} />
          </div>
          <div className="row">
            <label className="btn" style={{ margin: 0, color: "#fff", height: 44, padding: "0 20px" }}>
              {busy ? status || "Working…" : "📷 Take / upload photo"}
              <input type="file" accept="image/*" capture="environment" multiple hidden disabled={busy} onChange={upload} />
            </label>
          </div>
        </div>
      )}
      {error && <div className="error mb">{error}</div>}
      {photos.length === 0 ? (
        <div className="card empty"><div className="display">No photos yet</div><div className="small">Photos of the godown, stock stacks and hypothecation board go here.</div></div>
      ) : (
        <div className="photo-grid">
          {photos.map((p) => (
            <div key={p.id} className="photo">
              <a href={p.image_data} target="_blank" rel="noreferrer" className="img" style={{ display: "block" }}><img src={p.image_data} alt={p.caption || "Audit photo"} /></a>
              <div className="info">
                <strong>{p.caption || "Untitled"}</strong>
                <div>{new Date(p.taken_at).toLocaleString("en-IN")}</div>
                <div className="row between">
                  {p.lat != null ? (
                    <a href={`https://maps.google.com/?q=${p.lat},${p.lng}`} target="_blank" rel="noreferrer">
                      📍 {p.lat.toFixed(5)}, {p.lng.toFixed(5)}
                    </a>
                  ) : (
                    <span className="badge amber">No GPS</span>
                  )}
                  {!locked && <button className="btn danger sm" onClick={() => remove(p.id)}>Delete</button>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
