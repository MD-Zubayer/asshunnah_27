import { API_ENDPOINTS } from '../constants/api';

export const correctionKey = (recordType, recordKey, fieldName) => `${recordType}:${recordKey}:${fieldName}`;

export async function fetchDataCorrections() {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeout = controller ? setTimeout(() => controller.abort(), 8000) : null;
  try {
    const response = await fetch(
      API_ENDPOINTS.DATA_CORRECTIONS_LIST,
      controller ? { signal: controller.signal } : undefined,
    );
    if (!response.ok) return {};
    const rows = await response.json();
    return rows.reduce((result, row) => {
      result[correctionKey(row.record_type, row.record_key, row.field_name)] = row.suggested_value;
      return result;
    }, {});
  } catch (_error) {
    return {};
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

export function mergeCorrection(overrides, correction) {
  return {
    ...overrides,
    [correctionKey(correction.recordType, correction.recordKey, correction.fieldName)]: correction.suggestedValue,
  };
}

export function applyCorrections(record, recordType, recordKey, overrides) {
  const get = (field, fallback) => overrides[correctionKey(recordType, recordKey, field)] ?? fallback;
  const next = { ...record };
  if (recordType === 'teacher' || recordType === 'staff') {
    next.name = get('name', record.name);
    next.title = get('designation', record.title);
    next.address = get('address', record.address);
    next.serial = get('serial', record.serial);
    next.phone = get('mobile', record.phone);
    next.departmentOverride = get('department', record.departmentOverride);
  } else if (recordType === 'student') {
    next.name = get('name', record.name);
    next.father = get('father', record.father);
    next.dakhila = get('dakhila', record.dakhila);
    next.addressOverride = get('address', record.addressOverride);
    next.mobileOverride = get('mobile', record.mobileOverride);
    next.village = get('village', record.village);
    next.post = get('post', record.post);
    next.thana = get('thana', record.thana);
    next.district = get('district', record.district);
    next.bloodGroup = get('bloodGroup', record.bloodGroup);
    next.studyPeriod = get('studyPeriod', record.studyPeriod);
  }
  return next;
}
