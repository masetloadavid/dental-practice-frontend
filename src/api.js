const API_BASE_URL = "https://dental-practice-backend-production.up.railway.app";


export async function getPatients() {
  const response = await fetch(`${API_BASE_URL}/api/patients`);
  const data = await response.json();

  console.log("PATIENTS API RESPONSE:", data);

  return data;
}

export async function addPatient(patient) {
  const response = await fetch(`${API_BASE_URL}/api/patients`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(patient),
  });

  return response.json();
}

export async function getAppointments() {
  const token = localStorage.getItem("love2smile_auth_token");

  const response = await fetch(`${API_BASE_URL}/api/appointments`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || data.message || `Failed to load appointments (${response.status})`);
  }

  return response.json();
}


export async function addAppointment(appointment) {
  const token = localStorage.getItem("love2smile_auth_token");

  const response = await fetch(`${API_BASE_URL}/api/appointments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(appointment),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error || data.message || "Failed to create appointment."
    );
  }

  return data;
}



export async function getAnalytics() {
  const token = localStorage.getItem("love2smile_auth_token");

  const response = await fetch(`${API_BASE_URL}/api/analytics`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`
    }
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Failed to load analytics");
  }

  return data;
}


export async function runReminders() {
  const response = await fetch(`${API_BASE_URL}/api/reminders/run`, {
    method: "POST",
  });

  return response.json();
}
