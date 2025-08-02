import DOMPurify from "dompurify";
import { JSDOM } from "jsdom";

// Create a JSDOM instance to provide a DOM context for DOMPurify
const { window } = new JSDOM("");
const purify = DOMPurify(window);

export const sanitizeOutput = (data, visited = new Set()) => {
  if (!data) return data;

  // Handle Mongoose documents by converting to plain object
  if (data.toObject && typeof data.toObject === "function") {
    data = data.toObject({ virtuals: true });
  }

  // Prevent circular references
  if (visited.has(data)) return data;
  if (typeof data === "object" && data !== null) {
    visited.add(data);
  }

  if (Array.isArray(data)) {
    return data.map((item) => sanitizeOutput(item, visited));
  }

  if (typeof data === "object" && data !== null) {
    // Create a shallow copy to avoid modifying read-only objects
    const sanitized = { ...data };

    for (const key in data) {
      // Skip internal Mongoose fields (except _id)
      if (key.startsWith("_") && key !== "_id") continue;
      if (key === "__v") continue;

      // Handle _id conversion safely
      if (key === "_id" && data[key] && typeof data[key] !== "string" && data[key].toString) {
        const descriptor = Object.getOwnPropertyDescriptor(data, key);
        if (!descriptor || descriptor.writable || descriptor.set) {
          sanitized[key] = data[key].toString();
        } else {
          // If _id is read-only, skip modification
          sanitized[key] = data[key];
        }
      }
      // Convert nested Date fields
      else if (data[key] instanceof Date) {
        sanitized[key] = data[key].toISOString();
      }
      // Handle nested objects with _id fields
      else if (typeof data[key] === "object" && data[key] !== null && data[key]._id && data[key]._id.toString) {
        const nestedObj = { ...data[key] }; // Shallow copy nested object
        const descriptor = Object.getOwnPropertyDescriptor(data[key], "_id");
        if (!descriptor || descriptor.writable || descriptor.set) {
          nestedObj._id = data[key]._id.toString();
        }
        sanitized[key] = sanitizeOutput(nestedObj, visited);
      }
      else {
        sanitized[key] = sanitizeOutput(data[key], visited);
      }
    }

    // Convert top-level Date fields
    if (sanitized.createdAt && sanitized.createdAt instanceof Date) {
      sanitized.createdAt = sanitized.createdAt.toISOString();
    }
    if (sanitized.updatedAt && sanitized.updatedAt instanceof Date) {
      sanitized.updatedAt = sanitized.updatedAt.toISOString();
    }
    if (sanitized.timestamp && sanitized.timestamp instanceof Date) {
      sanitized.timestamp = sanitized.timestamp.toISOString();
    }

    return sanitized;
  }

  if (typeof data === "string") {
    return purify.sanitize(data, { ALLOWED_TAGS: [] });
  }

  return data;
};