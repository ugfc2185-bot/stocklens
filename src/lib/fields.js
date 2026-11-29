// Whitelisted, typed columns for every editable table. Used to validate API input.

export const AUDIT_FIELDS = {
  borrower_name: "text",
  borrower_address: "text",
  bank_name: "text",
  branch: "text",
  account_no: "text",
  facility: "text",
  sanctioned_limit: "money",
  outstanding: "money",
  stock_margin: "pct",
  debtor_margin: "pct",
  debtor_age_limit: "int",
  slow_moving_days: "int",
  exclude_slow_moving: "bool",
  inspection_date: "date",
  stock_statement_date: "date",
  declared_stock: "money",
  declared_debtors: "money",
  declared_creditors: "money",
  insurance_amount: "money",
  insurance_expiry: "date",
  auditor_name: "text",
  udin: "text",
  observations: "text",
  status: "status",
  report_format: "format",
  checklist: "checklist",
  assigned_to: "user_ref",
};

export const ITEM_KINDS = {
  stock: {
    table: "stock_items",
    required: ["description"],
    fields: {
      description: "text",
      category: "category",
      unit: "text",
      book_qty: "qty",
      physical_qty: "qty",
      rate: "money",
      last_movement_date: "date",
      condition: "condition",
      location: "text",
    },
  },
  debtors: {
    table: "debtors",
    required: ["party"],
    fields: { party: "text", amount: "money", invoice_date: "date" },
  },
  creditors: {
    table: "creditors",
    required: ["party"],
    fields: { party: "text", amount: "money" },
  },
  photos: {
    table: "photos",
    required: ["image_data"],
    fields: { image_data: "image", caption: "text", lat: "float", lng: "float", accuracy: "float", taken_at: "timestamp" },
  },
};

import { FORMAT_IDS } from "./formats.js";

export const CATEGORIES = ["Raw Material", "Work in Progress", "Finished Goods", "Stores & Spares", "Packing Material", "Traded Goods"];
export const CONDITIONS = ["good", "slow", "obsolete", "damaged"];

class ValidationError extends Error {
  constructor(msg) {
    super(msg);
    this.status = 400;
    this.expose = true;
  }
}

function coerce(type, value, key) {
  if (value === undefined) return undefined;
  if (value === "" || value === null) {
    if (["money", "qty", "pct"].includes(type)) return 0;
    return null;
  }
  switch (type) {
    case "text":
      return String(value).trim().slice(0, 5000);
    case "money":
    case "qty":
    case "float": {
      const n = Number(String(value).replace(/,/g, ""));
      if (!Number.isFinite(n)) throw new ValidationError(`${key} must be a number`);
      if (type !== "float" && n < 0) throw new ValidationError(`${key} cannot be negative`);
      return n;
    }
    case "pct": {
      const n = Number(value);
      if (!Number.isFinite(n) || n < 0 || n > 100) throw new ValidationError(`${key} must be 0–100`);
      return n;
    }
    case "int": {
      const n = parseInt(value, 10);
      if (!Number.isInteger(n) || n < 0) throw new ValidationError(`${key} must be a whole number`);
      return n;
    }
    case "bool":
      return value === true || value === "true" || value === "on" || value === 1;
    case "date":
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) throw new ValidationError(`${key} must be a date (YYYY-MM-DD)`);
      return String(value);
    case "timestamp": {
      const d = new Date(value);
      if (Number.isNaN(d.getTime())) throw new ValidationError(`${key} must be a timestamp`);
      return d.toISOString();
    }
    case "status":
      if (!["draft", "final"].includes(value)) throw new ValidationError("status must be draft or final");
      return value;
    case "category":
      return CATEGORIES.includes(value) ? value : String(value).trim().slice(0, 100) || "Finished Goods";
    case "condition": {
      const v = String(value).toLowerCase().trim();
      if (!CONDITIONS.includes(v)) throw new ValidationError(`condition must be one of ${CONDITIONS.join(", ")}`);
      return v;
    }
    case "format":
      if (!FORMAT_IDS.includes(value)) throw new ValidationError(`report_format must be one of ${FORMAT_IDS.join(", ")}`);
      return value;
    case "checklist": {
      if (typeof value !== "object" || Array.isArray(value)) throw new ValidationError("checklist must be an object");
      const out = {};
      for (const [k, v] of Object.entries(value).slice(0, 200)) {
        if (!/^[a-z0-9_]{1,60}$/.test(k)) continue;
        const ans = ["yes", "no", "na", ""].includes(v?.answer) ? v.answer : "";
        out[k] = { answer: ans, remark: String(v?.remark ?? "").slice(0, 1000) };
      }
      return JSON.stringify(out);
    }
    case "user_ref": {
      const n = Number(value);
      if (!Number.isInteger(n) || n <= 0) throw new ValidationError(`${key} must be a user id`);
      return n;
    }
    case "image":
      if (!/^data:image\/(jpeg|png|webp);base64,/.test(value)) throw new ValidationError("image must be a JPEG/PNG data URL");
      if (value.length > 3_000_000) throw new ValidationError("image too large (max ~2 MB)");
      return value;
    default:
      throw new ValidationError(`unknown field type for ${key}`);
  }
}

/** Returns { cols: [...], vals: [...] } with only known fields that were provided. */
export function pick(spec, body, required = []) {
  const cols = [];
  const vals = [];
  for (const [key, type] of Object.entries(spec)) {
    const v = coerce(type, body?.[key], key);
    if (v !== undefined) {
      cols.push(key);
      vals.push(v);
    }
  }
  for (const r of required) {
    const i = cols.indexOf(r);
    if (i === -1 || vals[i] === null || vals[i] === "") throw new ValidationError(`${r} is required`);
  }
  return { cols, vals };
}
