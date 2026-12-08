const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

/**
 * Sends an HTTP request to the MediSlot REST API and normalizes JSON/error handling.
 * @param {string} path
 * @param {RequestInit & { token?: string, body?: unknown }} [options]
 * @returns {Promise<any>}
 */
async function request(path, options = {}) {
  const { token, headers = {}, body, ...rest } = options;

  const mergedHeaders = {
    ...headers,
  };

  if (body !== undefined && !mergedHeaders['Content-Type']) {
    mergedHeaders['Content-Type'] = 'application/json';
  }

  if (token) {
    mergedHeaders.Authorization = `Bearer ${token}`;
  }

  const fetchOptions = {
    ...rest,
    headers: mergedHeaders,
  };

  if (body !== undefined) {
    fetchOptions.body = typeof body === 'string' ? body : JSON.stringify(body);
  }

  const res = await fetch(`${API_BASE}${path}`, fetchOptions);

  let data = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await res.json();
    } catch {
      data = null;
    }
  } else {
    const text = await res.text().catch(() => '');
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = { message: text };
      }
    }
  }

  if (!res.ok) {
    const err = new Error(data?.message || `Request failed with status ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

export function loginUser({ email, password }) {
  return request('/api/v1/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export function registerUser({ name, email, password, phone }) {
  return request('/api/v1/auth/register', {
    method: 'POST',
    body: { name, email, password, phone },
  });
}

export function getDoctors() {
  return request('/api/v1/doctors', {
    method: 'GET',
  });
}

export function toggleDoctorAvailability(id, isAvailable, token) {
  const hasExplicitFlag = typeof isAvailable === 'boolean';
  const authToken = hasExplicitFlag ? token : isAvailable;
  const payload = hasExplicitFlag ? { isAvailable } : undefined;

  return request(`/api/v1/doctors/${id}`, {
    method: 'PATCH',
    token: authToken,
    ...(payload !== undefined ? { body: payload } : {}),
  });
}

export function bookAppointment(payload, token) {
  return request('/api/v1/appointments', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function getMyAppointments(token) {
  return request('/api/v1/appointments/my', {
    method: 'GET',
    token,
  });
}

export function getDoctorAppointments(token) {
  return request('/api/v1/appointments/doctor', {
    method: 'GET',
    token,
  });
}

export function cancelAppointment(id, token) {
  return request(`/api/v1/appointments/${id}/cancel`, {
    method: 'PATCH',
    token,
  });
}

export function updateAppointmentStatus(id, status, token) {
  return request(`/api/v1/appointments/${id}/status`, {
    method: 'PATCH',
    token,
    body: { status },
  });
}

export function payAppointment(id, payload, token) {
  return request(`/api/v1/appointments/${id}/pay`, {
    method: 'POST',
    token,
    body: payload,
  });
}

export function getVideoToken(id, token) {
  return request(`/api/v1/appointments/${id}/video-token`, {
    method: 'POST',
    token,
  });
}

export { API_BASE, request };
