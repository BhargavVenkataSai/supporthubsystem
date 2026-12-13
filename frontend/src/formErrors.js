export function fieldState(id, error) {
  return { id, "aria-invalid": Boolean(error), "aria-describedby": error ? id + "-error" : undefined };
}

export function setFormError(error, fields, setError, fallback) {
  const payload = error.response?.data;
  let focused = false;
  for (const field of fields) {
    if (Array.isArray(payload?.[field])) {
      setError(field, { message: payload[field].join(" ") }, { shouldFocus: !focused });
      focused = true;
    }
  }
  if (!focused) setError("root", { message: payload?.detail || fallback });
}
