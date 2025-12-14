/**
 * Convert snake_case string to camelCase
 */
function snakeToCamel(str: string): string {
  return str.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
}

/**
 * Transform an object's keys from snake_case to camelCase
 * Also handles Date objects by converting them to ISO strings for JSON serialization
 */
export function toCamelCase<T = any>(obj: any): T {
  if (obj === null || obj === undefined) {
    return obj;
  }

  // Handle Date objects - convert to ISO string for proper JSON serialization
  if (obj instanceof Date) {
    // Check if date is valid before converting
    if (isNaN(obj.getTime())) {
      console.warn('[toCamelCase] Invalid Date object detected:', obj);
      return null as T;
    }
    return obj.toISOString() as T;
  }

  if (Array.isArray(obj)) {
    return obj.map(item => toCamelCase(item)) as T;
  }

  if (typeof obj === 'object' && obj.constructor === Object) {
    const transformed: any = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        const camelKey = snakeToCamel(key);
        const value = obj[key];
        // Convert Date objects to ISO strings
        if (value instanceof Date) {
          // Check if date is valid before converting
          if (isNaN(value.getTime())) {
            console.warn(`[toCamelCase] Invalid Date object for key ${key}:`, value);
            transformed[camelKey] = null;
          } else {
            transformed[camelKey] = value.toISOString();
          }
        } else if (value && typeof value === 'object' && value.constructor === Object) {
          // Handle plain objects (nested objects)
          transformed[camelKey] = toCamelCase(value);
        } else {
          // Handle primitives and other types (including null)
          transformed[camelKey] = toCamelCase(value);
        }
      }
    }
    return transformed as T;
  }

  return obj as T;
}

