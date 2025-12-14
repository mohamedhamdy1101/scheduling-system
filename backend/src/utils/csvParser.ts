import { parse } from 'csv-parse/sync';
import { stringify } from 'csv-stringify/sync';

export interface CSVParseResult {
  headers: string[];
  rows: Record<string, any>[];
  errors: Array<{ row: number; field: string; message: string }>;
}

/**
 * Parse CSV string into rows with validation
 */
export function parseCSV(
  csvContent: string,
  expectedHeaders: string[],
  validateRow?: (row: Record<string, any>, index: number) => string | null,
  optionalHeaders: string[] = []
): CSVParseResult {
  const errors: Array<{ row: number; field: string; message: string }> = [];
  
  try {
    const records = parse(csvContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });
    
    if (!Array.isArray(records) || records.length === 0) {
      return {
        headers: expectedHeaders,
        rows: [],
        errors: [{ row: 0, field: 'file', message: 'CSV file is empty or invalid' }],
      };
    }
    
    // Check headers
    const actualHeaders = Object.keys(records[0]);
    const requiredHeaders = expectedHeaders.filter(h => !optionalHeaders.includes(h));
    const missingHeaders = requiredHeaders.filter(h => !actualHeaders.includes(h));
    const extraHeaders = actualHeaders.filter(h => !expectedHeaders.includes(h));
    
    if (missingHeaders.length > 0) {
      errors.push({
        row: 0,
        field: 'headers',
        message: `Missing required headers: ${missingHeaders.join(', ')}`,
      });
    }
    
    if (extraHeaders.length > 0) {
      // Extra headers are warnings, not errors
      console.warn(`Extra headers found: ${extraHeaders.join(', ')}`);
    }
    
    // Validate rows
    const validRows: Record<string, any>[] = [];
    records.forEach((row: Record<string, any>, index: number) => {
      const rowNum = index + 2; // +2 because index is 0-based and we account for header row
      
      // Check required fields (excluding optional ones)
      for (const header of requiredHeaders) {
        if (!row[header] && row[header] !== 0 && row[header] !== false) {
          errors.push({
            row: rowNum,
            field: header,
            message: `Missing required field: ${header}`,
          });
          return; // Skip this row
        }
      }
      
      // Custom validation
      if (validateRow) {
        const validationError = validateRow(row, index);
        if (validationError) {
          errors.push({
            row: rowNum,
            field: 'row',
            message: validationError,
          });
          return; // Skip this row
        }
      }
      
      validRows.push(row);
    });
    
    return {
      headers: actualHeaders,
      rows: validRows,
      errors,
    };
  } catch (error: any) {
    return {
      headers: expectedHeaders,
      rows: [],
      errors: [{ row: 0, field: 'file', message: `CSV parsing error: ${error.message}` }],
    };
  }
}

/**
 * Convert data to CSV string
 */
export function toCSV(data: Record<string, any>[], headers?: string[]): string {
  if (data.length === 0) {
    return headers ? headers.join(',') + '\n' : '';
  }
  
  const csvHeaders = headers || Object.keys(data[0]);
  return stringify(data, {
    header: true,
    columns: csvHeaders,
  });
}

/**
 * Generate CSV template with headers only
 */
export function generateCSVTemplate(headers: string[]): string {
  return headers.join(',') + '\n';
}

