/**
 * Love2Smile Dental Suites Management System
 * ============================================
 * A full-featured dental practice management app with:
 *  - Live calendar with appointment scheduling
 *  - WhatsApp reminder system (6-month recall + 1wk/1day/day-of reminders)
 *  - Patient opt-in consent for WhatsApp messages
 *  - Patient database with search
 *  - Key practice metrics dashboard
 *
 * SETUP INSTRUCTIONS:
 * ─────────────────────────────
 * 1. Clone into your React project (Next.js, Vite, or CRA).
 * 2. Install dependencies:
 *      npm install lucide-react recharts
 * 3. WhatsApp Integration:
 *    - Sign up at https://www.twilio.com or https://www.infobip.com
 *    - Get a WhatsApp Business API account
 *    - Set up a backend endpoint (Node.js/Express example at bottom of file)
 *    - Replace WHATSAPP_API_ENDPOINT with your backend URL
 * 4. For production: connect to a real database (PostgreSQL, MongoDB, Firebase)
 *    Replace all mockData and useState storage with API calls.
 * 5. Set up a cron job (node-cron, Vercel cron, etc.)
 *    to call checkAndSendReminders() daily at 8:00 AM.
 *
 * BACKEND EXAMPLE (Node.js + Express + Twilio) — see bottom of file.
 */

import { useState, useEffect, useMemo } from "react";
import {
  Calendar, CalendarCheck, Users, Bell, BarChart2, Plus, Search, Phone,
  Check, X, ChevronLeft, ChevronRight, Clock, MessageSquare,
  TrendingUp, AlertCircle, CheckCircle, User, Trash2,
  Settings, RefreshCw, Activity
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell
} from "recharts";
import {
  getPatients,
  getAppointments,
  getAnalytics,
  runReminders
} from "./api";


// ─── CONFIG ──────────────────────────────────────────────────────────────────
const WHATSAPP_API_ENDPOINT = "/api/send-whatsapp"; // Replace with your backend URL
const PRACTICE_NAME = "Love2Smile Dental Suites Practice";
const PRACTICE_PHONE = "+27 81 740 9291";

// ─── MOCK DATA ────────────────────────────────────────────────────────────────
const generateId = () => Math.random().toString(36).substr(2, 9);

const INITIAL_PATIENTS = [
  {
    id: "p1", name: "Thandi Mokoena", phone: "+27821234567", email: "thandi@email.com",
    dob: "1985-03-15", whatsappOptIn: true, lastVisit: "2024-11-20",
    nextRecall: "2025-05-20", appointments: [], notes: "No allergies. Prefers morning slots."
  },
  {
    id: "p2", name: "Sipho Dlamini", phone: "+27831234567", email: "sipho@email.com",
    dob: "1990-07-22", whatsappOptIn: true, lastVisit: "2024-10-05",
    nextRecall: "2025-04-05", appointments: [], notes: "Anxious patient. Needs extra reassurance."
  },
  {
    id: "p3", name: "Priya Naidoo", phone: "+27841234567", email: "priya@email.com",
    dob: "1978-12-01", whatsappOptIn: false, lastVisit: "2025-01-10",
    nextRecall: "2025-07-10", appointments: [], notes: "Braces follow-up required."
  },
  {
    id: "p4", name: "James van der Berg", phone: "+27851234567", email: "james@email.com",
    dob: "1965-09-30", whatsappOptIn: true, lastVisit: "2024-12-15",
    nextRecall: "2025-06-15", appointments: [], notes: "Partial dentures. Annual review."
  },
  {
    id: "p5", name: "Fatima Cassim", phone: "+27861234567", email: "fatima@email.com",
    dob: "2001-05-18", whatsappOptIn: true, lastVisit: "2025-02-20",
    nextRecall: "2025-08-20", appointments: [], notes: "Wisdom teeth monitoring."
  },
];

const today = new Date();
const fmt = (d) => d.toISOString().split("T")[0];

const INITIAL_APPOINTMENTS = [
  {
    id: "a1", patientId: "p1", patientName: "Thandi Mokoena",
    date: fmt(new Date(today.getFullYear(), today.getMonth(), today.getDate())),
    time: "09:00", duration: 60, type: "Check-up & Clean", status: "confirmed",
    remindersSent: { week: true, day: true, sameDay: false }
  },
  {
    id: "a2", patientId: "p2", patientName: "Sipho Dlamini",
    date: fmt(new Date(today.getFullYear(), today.getMonth(), today.getDate())),
    time: "10:30", duration: 45, type: "Filling", status: "confirmed",
    remindersSent: { week: true, day: false, sameDay: false }
  },
  {
    id: "a3", patientId: "p4", patientName: "James van der Berg",
    date: fmt(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)),
    time: "14:00", duration: 30, type: "Consultation", status: "pending",
    remindersSent: { week: false, day: false, sameDay: false }
  },
  {
    id: "a4", patientId: "p3", patientName: "Priya Naidoo",
    date: fmt(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 3)),
    time: "11:00", duration: 60, type: "Orthodontic Review", status: "confirmed",
    remindersSent: { week: false, day: false, sameDay: false }
  },
  {
    id: "a5", patientId: "p5", patientName: "Fatima Cassim",
    date: fmt(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7)),
    time: "15:30", duration: 45, type: "X-Ray & Review", status: "confirmed",
    remindersSent: { week: false, day: false, sameDay: false }
  },
];

// ─── WHATSAPP MESSAGE TEMPLATES ───────────────────────────────────────────────
const buildMessage = (type, patient, appointment) => {
  const apptDate = appointment ? new Date(appointment.date + "T00:00:00").toLocaleDateString("en-ZA", {
    weekday: "long", year: "numeric", month: "long", day: "numeric"
  }) : null;

  const templates = {
    recall: `Hello ${patient.name}! This is ${PRACTICE_NAME}. It has been 6 months since your last dental check-up. We recommend booking your routine check-up and clean to keep your smile healthy! Reply YES to confirm you would like us to call you, or call us at ${PRACTICE_PHONE}. Reply STOP to opt out.`,
    week: `Hello ${patient.name}! Just a reminder that you have a ${appointment?.type} appointment at ${PRACTICE_NAME} on ${apptDate} at ${appointment?.time}. We look forward to seeing you! Reply CONFIRM to confirm or call ${PRACTICE_PHONE} to reschedule.`,
    day: `Hello ${patient.name}! Reminder: Your appointment at ${PRACTICE_NAME} is TOMORROW (${apptDate}) at ${appointment?.time} for ${appointment?.type}. Please remember to arrive 5 minutes early. See you tomorrow!`,
    sameDay: `Good morning, ${patient.name}! This is ${PRACTICE_NAME} — your appointment is TODAY at ${appointment?.time} for ${appointment?.type}. We are excited to see you! If you need to cancel, please call ${PRACTICE_PHONE} as soon as possible.`,
    optIn: `Hello! Welcome to ${PRACTICE_NAME}'s WhatsApp reminder service. You have opted in to receive appointment reminders and 6-monthly recall messages via WhatsApp. Reply STOP at any time to unsubscribe.`,
  };
  return templates[type] || "";
};

// ─── UTILITY HELPERS ──────────────────────────────────────────────────────────
const daysBetween = (date1, date2) => {
  const d1 = new Date(date1);
  const d2 = new Date(date2);
  return Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
};

const APPOINTMENT_TYPES = [
  "Check-up & Clean", "Filling", "Extraction", "Root Canal",
  "Crown/Bridge", "Orthodontic Review", "Whitening", "X-Ray & Review",
  "Consultation", "Emergency", "Dentures", "Implant"
];

const STATUS_COLORS = {
  confirmed: { bg: "#dcfce7", text: "#166534", border: "#86efac" },
  pending: { bg: "#fef9c3", text: "#854d0e", border: "#fde047" },
  cancelled: { bg: "#fee2e2", text: "#991b1b", border: "#fca5a5" },
  completed: { bg: "#e0e7ff", text: "#3730a3", border: "#a5b4fc" },
};

// ─── SIMULATED REMINDER ENGINE ────────────────────────────────────────────────
const simulateSendWhatsApp = async (phone, message) => {
  console.log(`[WhatsApp] to ${phone}:`, message);
  // In production, replace with:
  // const res = await fetch(WHATSAPP_API_ENDPOINT, {
  //   method: "POST",
  //   headers: { "Content-Type": "application/json" },
  //   body: JSON.stringify({ to: phone, message })
  // });
  // return res.json();
  return { success: true, simulated: true };
};

// ─── MAIN APP COMPONENT ───────────────────────────────────────────────────────
export default function DentalPracticeSystem({ user, onLogout }) {
  console.log("DENTAL COMPONENT BODY STARTED", user);
  const [authUser, setAuthUser] = useState(user || null);
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  const [activeTab, setActiveTab] = useState("dashboard");
  
const [managedUsers, setManagedUsers] = useState([]);
const [usersLoading, setUsersLoading] = useState(false);
const [usersError, setUsersError] = useState("");
const [userForm, setUserForm] = useState({
  full_name: "",
  username: "",
  password: "",
  branch: "Love2Smile With Braces",
});

    const handleLogin = async (e) => {
    e.preventDefault();

    setLoginError("");
    setLoginLoading(true);

    try {
      const response = await fetch("https://dental-practice-backend-production.up.railway.app/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: loginUsername.trim(),
          password: loginPassword,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Login failed.");
      }

      localStorage.setItem("love2smile_auth_token", data.token);
      localStorage.setItem(
        "love2smile_auth_user",
        JSON.stringify(data.user)
      );

      setAuthUser(data.user);

      setLoginPassword("");
      setLoginError("");
    } catch (err) {
      console.error("Login error:", err);
      setLoginError(err.message || "Invalid username or password.");
    } finally {
      setLoginLoading(false);
    }
  };

const loadManagedUsers = async () => {
  setUsersLoading(true);
  setUsersError("");

  const token = localStorage.getItem("love2smile_auth_token");

console.log("TOKEN INSIDE loadManagedUsers:", {
  exists: !!token,
  length: token?.length,
});

  try {
    const response = await fetch(
      "https://dental-practice-backend-production.up.railway.app/api/users",
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || data.message || "Could not load users."
      );
    }

    setManagedUsers(Array.isArray(data) ? data : data.users || []);
  } catch (error) {
    setUsersError(error.message || "Could not load users.");
  } finally {
    setUsersLoading(false);
  }
};

const handleCreateReceptionist = async (e) => {
  e.preventDefault();
  setUsersError("");

  try {
    const response = await fetch(
      "https://dental-practice-backend-production.up.railway.app/api/users",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("love2smile_auth_token")}`,
        },
        body: JSON.stringify(userForm),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || data.message || "Could not create receptionist account."
      );
    }

    setUserForm({
      full_name: "",
      username: "",
      password: "",
      branch: "Love2Smile With Braces",
    });

    await loadManagedUsers();
    alert(data.message || "Receptionist account created successfully.");
  } catch (error) {
    setUsersError(error.message || "Could not create receptionist account.");
  }
};

useEffect(() => {
  console.log("Manager access check:", authUser, activeTab);

  if (activeTab === "manageUsers" && authUser?.role === "MANAGER") {
    loadManagedUsers();
  }
}, [activeTab, authUser]);

const handleToggleUserStatus = async (managedUser) => {
  const nextIsActive = !managedUser.is_active;

  const action = nextIsActive ? "activate" : "deactivate";

  if (
    !window.confirm(
      `Are you sure you want to ${action} ${managedUser.full_name}'s account?`
    )
  ) {
    return;
  }

  try {
    const response = await fetch(
      `https://dental-practice-backend-production.up.railway.app/api/users/${managedUser.id}/status`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sessionStorage.getItem("dental_auth_token")}`,
        },
        body: JSON.stringify({
          is_active: nextIsActive,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok || data.success === false) {
      throw new Error(
        data.error || data.message || "Could not update account status."
      );
    }

    await loadManagedUsers();

    alert(
      data.message ||
        `Account ${nextIsActive ? "activated" : "deactivated"} successfully.`
    );
  } catch (error) {
    setUsersError(
      error.message || "Could not update account status."
    );
  }
};

const handleLogout = () => {
  localStorage.removeItem("love2smile_auth_token");
  localStorage.removeItem("love2smile_auth_user");

  setAuthUser(null);
  setAuthToken("");
};

  const [patients, setPatients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [showGoogleReviewPopup, setShowGoogleReviewPopup] = useState(false);
  const [showReviewPopup, setShowReviewPopup] = useState(false);
  const [showNegativeFeedbackPopup, setShowNegativeFeedbackPopup] = useState(false);
  const [reviewPatient, setReviewPatient] = useState(null);
  const [showBookingForm, setShowBookingForm] = useState(false);
  const [bookingName, setBookingName] = useState("");
  const [bookingPhone, setBookingPhone] = useState("");
  const [bookingDate, setBookingDate] = useState("");
  const [bookingTime, setBookingTime] = useState("");
  const [paymentType, setPaymentType] = useState("Cash");
  const [medicalAidName, setMedicalAidName] = useState("");
  const [membershipNumber, setMembershipNumber] = useState("");
  const [beneficiaryType, setBeneficiaryType] = useState("Main Member");
  const [bookingEmail, setBookingEmail] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [appointmentType, setAppointmentType] = useState("Check-up & Clean");
  const [selectedStars, setSelectedStars] = useState(0);
  const [reviewText, setReviewText] = useState("");

 useEffect(() => {
  const path = window.location.pathname;

  if (path === "/review") {
   const params = new URLSearchParams(window.location.search);

   const patientName = params.get("name") || "Unknown Patient";
   const phone = params.get("phone") || "No phone";

   setReviewPatient({
      patientName,
      phone
   });

   setShowReviewPopup(true);
}
}, []); 
  
  useEffect(() => {
  async function loadData() {
    try {
      
const patientsData = await getPatients();
console.log("PATIENTS DATA INSIDE loadData:", patientsData);

// Save patients even if the appointments request fails.
const mappedPatients = Array.isArray(patientsData)
  ? patientsData.map((p) => ({
      id: p.id,
      name: p.name || p.full_name || "",
      phone: p.phone || "",
      email: p.email || "",
      dob: p.dob || p.date_of_birth || "",
      whatsappOptIn: p.whatsappOptIn ?? p.whatsapp_opt_in ?? false,
      notes: p.notes || "",
      lastVisit: p.lastVisit || p.last_visit || "",
      nextRecall: p.nextRecall || p.next_recall || "",
      appointments: [],
    }))
  : [];

setPatients(mappedPatients);

let appointmentsData = [];

try {
  appointmentsData = await getAppointments();
  console.log("APPOINTMENTS DATA INSIDE loadData:", appointmentsData);
} catch (appointmentError) {
  console.error("Appointments could not load:", appointmentError);
}


setPatients(mappedPatients);
const mappedAppointments = Array.isArray(appointmentsData)
  ? appointmentsData.map(a => {
      const patient = mappedPatients.find(p => p.id == (a.patient_id || a.patientId));

      return {
        id: a.id,
        patientId: a.patientId || a.patient_id || "",
        patientName: a.patientName || a.patient_name || patient?.name || "",
        date: a.date || a.appointment_date || "",
        time: a.time || a.appointment_time || "",
        duration: a.duration || 60,
        type: a.type || a.appointment_type || "Check-up & Clean",
        status: a.status || "confirmed",
        branch: a.branch || a.branch_name || "",
        dentistSlot: a.dentistSlot ?? a.dentist_slot ?? 1,
        remindersSent: {
          week: false,
          day: false,
          sameDay: false
        },
        reminderStatus: "pending",
        reviewStatus: "not_sent"
      };
    })
  : [];

setAppointments(mappedAppointments);
    } catch (error) {
      console.error("Failed to load backend data:", error);
    }
  }
    loadData();
}, []);
  
  const [reminderLog, setReminderLog] = useState(() => {
  const saved = localStorage.getItem("reminderLog");
  return saved ? JSON.parse(saved) : [];
});
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(fmt(new Date()));
  const [showAddAppointment, setShowAddAppointment] = useState(false);
  const [showAddPatient, setShowAddPatient] = useState(false);
  const [showOptInModal, setShowOptInModal] = useState(null);
  const [editPatient, setEditPatient] = useState(null);
  const [patientSearch, setPatientSearch] = useState("");
  const [notification, setNotification] = useState(null);
  const [newAppointment, setNewAppointment] = useState({
    patientId: "", branch: "", dentist_slot: 1, date: fmt(new Date()), time: "09:00",
    duration: 60, type: "Check-up & Clean", status: "confirmed"
  });
  const [newPatient, setNewPatient] = useState({
    name: "", phone: "", email: "", dob: "", whatsappOptIn: false, notes: ""
  });
  const [reviewMetrics, setReviewMetrics] = useState({
totalReviews: 0,
averageRating: 0,
fiveStarReviews: 0,
fourStarReviews: 0,
threeStarReviews: 0,
twoStarReviews: 0,
oneStarReviews: 0,
pendingRequests: 0,
sentToday: 0
});

useEffect(() => {
const loadReviewMetrics = async () => {
try {
const response = await fetch(
"https://dental-practice-backend-production.up.railway.app/api/reviews/dashboard"
);

if (!response.ok) {
throw new Error("Failed to load review metrics");
}

const data = await response.json();

setReviewMetrics(data);
} catch (error) {
console.error("Error loading review metrics:", error);
}
};

loadReviewMetrics();
}, []);

  useEffect(() => {
    if (notification) {
      const t = setTimeout(() => setNotification(null), 3500);
      return () => clearTimeout(t);
    }
  }, [notification]);

  const showNotif = (msg, type = "success") => setNotification({ msg, type });

  const runReminders = async () => {
  const response = await fetch(
    "https://dental-practice-backend-production.up.railway.app/api/reminders/run",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" }
    }
  );

  if (!response.ok) {
    throw new Error("Failed to run reminders");
  }

  return await response.json();
};

const runReviews = async () => {
const response = await fetch(
"https://dental-practice-backend-production.up.railway.app/api/reviews/run",
{
method: "POST",
headers: { "Content-Type": "application/json" }
}
);

if (!response.ok) {
throw new Error("Failed to run reviews");
}

return await response.json();
};
  
  // ── REMINDER ENGINE ──────────────────────────────────────────────────────
  const checkAndSendReminders = async () => {
  try {
    const result = await runReminders();

    const logs = [
      ...(result.sent || []).map(r => ({
        time: new Date().toLocaleTimeString(),
        type: r.type || r.reminder_type || "Reminder",
        patient: r.patient,
        phone: r.phone,
      })),
      ...(result.skipped || []).map(r => ({
        time: new Date().toLocaleTimeString(),
        type: "Skipped",
        patient: r.patient,
        reason: r.reason,
      })),
    ];

   if (logs.length > 0) {
  setReminderLog(prev => {
    const updated = [...logs, ...prev];
    localStorage.setItem("reminderLog", JSON.stringify(updated));
    return updated.slice(0, 50);
  });
} 

    showNotif(
      result.total_sent > 0
        ? `${result.total_sent} WhatsApp reminder(s) sent!`
        : "No reminders due today.",
      result.total_sent > 0 ? "success" : "info"
    );
  } catch (error) {
    console.error(error);
    showNotif("Failed to run reminders", "error");
  }
};

  // ── PATIENT OPT-IN ───────────────────────────────────────────────────────
  const handleOptIn = async (patientId, optIn) => {
  const patient = patients.find(p => p.id === patientId);
  if (!patient) return;

  try {
    await fetch(
      `https://dental-practice-backend-production.up.railway.app/api/patients/${patientId}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          whatsapp_opt_in: optIn
        }),
      }
    );

    setPatients(prev =>
      prev.map(p =>
        p.id === patientId
          ? { ...p, whatsappOptIn: optIn }
          : p
      )
    );

    if (optIn) {
      await simulateSendWhatsApp(
        patient.phone,
        buildMessage("optIn", patient)
      );
      showNotif(`${patient.name} opted in. Welcome message sent!`);
    } else {
      showNotif(
        `${patient.name} opted out of WhatsApp reminders.`,
        "info"
      );
    }

    setShowOptInModal(null);
  } catch (error) {
    console.error(error);
    showNotif("Failed to save opt-in status", "error");
  }
};


  // ── CALENDAR HELPERS ─────────────────────────────────────────────────────
  const calYear = calendarDate.getFullYear();
  const calMonth = calendarDate.getMonth();
  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const prevMonth = () => setCalendarDate(new Date(calYear, calMonth - 1, 1));
  const nextMonth = () => setCalendarDate(new Date(calYear, calMonth + 1, 1));

  const apptsByDate = useMemo(() => {
  const map = {};

  appointments.forEach(a => {
    const dateKey = a.date || a.appointment_date;

    if (!dateKey) return;

    const cleanDate = String(dateKey).slice(0, 10);

    if (!map[cleanDate]) map[cleanDate] = [];
    map[cleanDate].push({
      ...a,
      date: cleanDate
    });
  });

  return map;
}, [appointments]);
  // ── ADD APPOINTMENT ──────────────────────────────────────────────────────
  const addAppointment = async () => {
  if (!newAppointment.patientId || !newAppointment.date || !newAppointment.time) {
  showNotif("Please fill in all required fields.", "error");
  return;
}

let patient = patients.find(p => p.id == newAppointment.patientId);
let finalPatientId = newAppointment.patientId;

if (newAppointment.patientId === "new") {
  if (!newPatient.name || !newPatient.phone || !newPatient.dob) {
    showNotif("Name, phone and date of birth are required.", "error");
    return;
  }

  const patientResponse = await fetch(
    "https://dental-practice-backend-production.up.railway.app/api/patients",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: newPatient.name,
        phone: newPatient.phone,
        email: newPatient.email,
        date_of_birth: newPatient.dob,
        notes: newPatient.notes,
        whatsapp_opt_in: newPatient.whatsappOptIn
      }),
    }
  );

  const savedPatient = await patientResponse.json();

  patient = {
    id: savedPatient.id,
    name: savedPatient.full_name || newPatient.name,
    phone: savedPatient.phone || newPatient.phone,
    email: savedPatient.email || newPatient.email,
    dob: savedPatient.date_of_birth || newPatient.dob,
    notes: savedPatient.notes || newPatient.notes,
    whatsappOptIn: savedPatient.whatsapp_opt_in ?? newPatient.whatsappOptIn,
  };

  finalPatientId = savedPatient.id;
  setPatients(prev => [patient, ...prev]);
}

try {
    const response = await fetch(
      "https://dental-practice-backend-production.up.railway.app/api/appointments",
      {
        method: "POST",
        
headers: {
  "Content-Type": "application/json",
  "Authorization": `Bearer ${localStorage.getItem("love2smile_auth_token")}`,
},

        body: JSON.stringify({
          patient_id: finalPatientId,
          appointment_date: newAppointment.date,
          appointment_time: newAppointment.time,
          duration: newAppointment.duration,
          type: newAppointment.type,
          status: newAppointment.status,
          branch: newAppointment.branch,
          dentist_slot: newAppointment.dentist_slot
        }),
      }
    );

    if (!response.ok) {
const errorData = await response.json().catch(() => ({}));

showNotif(
errorData.error || "Failed to save appointment.",
"error"
);

return;
}

const saved = await response.json();

const appt = {
      id: saved.id || generateId(),
      patientId: saved.patient_id || newAppointment.patientId,
      patientName: patient?.name || "",
      date: saved.appointment_date || newAppointment.date,
      time: saved.appointment_time || newAppointment.time,
      duration: saved.duration || newAppointment.duration,
      type: saved.type || newAppointment.type,
      status: saved.status || newAppointment.status,
      branch: saved.branch || newAppointment.branch,
      dentistSlot: saved.dentist_slot || newAppointment.dentistSlot,
      remindersSent: {
        week: false,
        day: false,
        sameDay: false
      },
      reminderStatus: "pending",
      reviewStatus: "not_sent"
    };

    setAppointments(prev => [...prev, appt]);

    setShowAddAppointment(false);

    setNewAppointment({
      patientId: "",
      date: fmt(new Date()),
      time: "09:00",
      duration: 60,
      type: "Check-up & Clean",
      status: "confirmed",
      branch: "",
      dentist_slot: 1
    });

    showNotif(`Appointment booked for ${patient?.name}!`);
  } catch (error) {
    console.error(error);
    showNotif("Failed to save appointment", "error");
  }
};
  // ── ADD PATIENT ──────────────────────────────────────────────────────────
  const addPatient = async () => {
  if (!newPatient.name || !newPatient.phone || !newPatient.dob) {
    showNotif("Name, phone and date of birth are required.", "error");
    return;
  }

  try {
    const response = await fetch(
      "https://dental-practice-backend-production.up.railway.app/api/patients",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: newPatient.name,
          phone: newPatient.phone,
          email: newPatient.email,
          date_of_birth: newPatient.dob,
          notes: newPatient.notes,
          whatsapp_opt_in: newPatient.whatsappOptIn
        }),
      }
    );

    const saved = await response.json();

    const savedPatient = {
      id: saved.id || generateId(),
      name: saved.full_name || saved.name || newPatient.name,
      phone: saved.phone || newPatient.phone,
      email: saved.email || newPatient.email,
      dob: saved.date_of_birth || newPatient.dob,
      whatsappOptIn: saved.whatsapp_opt_in ?? newPatient.whatsappOptIn,
      notes: saved.notes || newPatient.notes,
      lastVisit: fmt(new Date()),
      nextRecall: fmt(new Date(Date.now() + 180 * 24 * 60 * 60 * 1000)),
      appointments: []
    };

    setPatients(prev => [savedPatient, ...prev]);
    setPatientSearch("");
    setShowAddPatient(false);

    setNewPatient({
      name: "",
      phone: "",
      email: "",
      dob: "",
      whatsappOptIn: false,
      notes: "",
    });

    showNotif(`Patient ${savedPatient.name} added successfully!`);
  } catch (error) {
    console.error(error);
    showNotif("Failed to save patient", "error");
  }
};



  const updateApptStatus = async (id, status) => {
  try {
    const response = await fetch(
      `https://dental-practice-backend-production.up.railway.app/api/appointments/${id}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      }
    );

    if (!response.ok) {
      throw new Error("Failed to update appointment");
    }

    setAppointments(prev =>
  prev.map(a =>
    a.id === id
      ? {
          ...a,
          status,
          reviewStatus:
            status === "completed"
              ? "ready_to_send"
              : a.reviewStatus
        }
      : a
  )
);

    showNotif(`Appointment marked as ${status}.`);
  } catch (error) {
    console.error(error);
    showNotif("Failed to update appointment status", "error");
  }
};

  const deleteAppointment = async (id) => {
  try {
    const response = await fetch(
      `https://dental-practice-backend-production.up.railway.app/api/appointments/${id}`,
      {
        method: "DELETE",
      }
    );

    if (!response.ok) {
      throw new Error("Failed to delete appointment");
    }

    setAppointments(prev => prev.filter(a => a.id !== id));

    showNotif("Appointment removed.", "info");
  } catch (error) {
    console.error(error);
    showNotif("Failed to delete appointment", "error");
  }
};

  const sendReviewRequests = () => {
    
    console.log("=== SEND REVIEW REQUESTS CLICKED ===");
    console.log("Review Queue:", reviewQueue);
    console.log("Patients:", patients);
    
  if (reviewQueue.length === 0) {
    showNotif("No review requests to send", "info");
    return;
  }

  reviewQueue.forEach(async (appt) => {
  const patient = patients.find(p => p.id === appt.patientId);
  console.log("PATIENT OBJECT:", patient);
  console.log("PATIENT PHONE:", patient?.phone);  

  if (!patient || !patient.email) {
    console.log("No email for patient:", appt.patientId);
    return;
  }

  await fetch("https://dental-practice-backend-production.up.railway.app/api/reviews/send-request", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      patientName: patient.name,
      patientEmail: patient.email,
      patientPhone: patient.phone
    })
  });
});
    
alert("BACKEND RESPONDED");
    
  setAppointments(prev =>
    prev.map(a =>
      a.reviewStatus === "ready_to_send"
        ? { ...a, reviewStatus: "sent" }
        : a
    )
  );

  showNotif(`${reviewQueue.length} review requests sent`, "success");
};

  // ── METRICS ──────────────────────────────────────────────────────────────
  const reviewQueue = appointments.filter(
  a =>
    a.status === "completed" &&
    a.reviewStatus === "ready_to_send"
);
  
  const metrics = useMemo(() => {
    const total = appointments.length;
    const confirmed = appointments.filter(a => a.status === "confirmed").length;
    const completed = appointments.filter(a => a.status === "completed").length;
    const cancelled = appointments.filter(a => a.status === "cancelled").length;
    const optedIn = patients.filter(p => p.whatsappOptIn).length;
    const recallDue = patients.filter(p => p.nextRecall && daysBetween(fmt(new Date()), p.nextRecall) <= 30).length;

    const monthlyData = Array.from({ length: 6 }, (_, i) => {
      const d = new Date();
      d.setMonth(d.getMonth() - (5 - i));
      const m = fmt(d).slice(0, 7);
      const count = appointments.filter(a => a.date.startsWith(m)).length;
      return { month: d.toLocaleDateString("en-ZA", { month: "short" }), appointments: count + Math.floor(Math.random() * 8) };
    });

    const typeData = APPOINTMENT_TYPES.slice(0, 5).map((type, i) => ({
      name: type, value: appointments.filter(a => a.type === type).length + i + 1
    }));

    return { total, confirmed, completed, cancelled, optedIn, recallDue, monthlyData, typeData };
  }, [appointments, patients]);

  const CHART_COLORS = ["#2563eb", "#7c3aed", "#db2777", "#d97706", "#059669"];
  const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

  const filteredPatients = patients.filter(p =>
    p.name.toLowerCase().includes(patientSearch.toLowerCase()) || p.phone.includes(patientSearch)
  );

  // ── STYLES ───────────────────────────────────────────────────────────────
  const s = {
    app: { fontFamily: "'DM Sans', 'Segoe UI', sans-serif", minHeight: "100vh", background: "#f8fafc" },
    sidebar: { width: 220, background: "#0f172a", color: "#e2e8f0", display: "flex", flexDirection: "column", position: "fixed", top: 0, left: 0, bottom: 0, zIndex: 100 },
    logo: { padding: "24px 20px 20px", borderBottom: "1px solid #1e293b" },
    logoText: { fontSize: 15, fontWeight: 700, color: "#f8fafc", letterSpacing: "-0.3px" },
    logoSub: { fontSize: 11, color: "#64748b", marginTop: 2 },
    nav: { padding: "16px 0", flex: 1 },
    navItem: (active) => ({
      display: "flex", alignItems: "center", gap: 10, padding: "10px 20px",
      color: active ? "#f8fafc" : "#94a3b8", background: active ? "#1e293b" : "transparent",
      cursor: "pointer", fontSize: 13, fontWeight: active ? 600 : 400,
      borderLeft: `3px solid ${active ? "#3b82f6" : "transparent"}`,
      transition: "all 0.15s",
    }),
    main: { marginLeft: 220, padding: "28px 32px", minHeight: "100vh" },
    header: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 28 },
    h1: { fontSize: 22, fontWeight: 700, color: "#0f172a", margin: 0 },
    h2: { fontSize: 16, fontWeight: 600, color: "#0f172a", margin: 0 },
    card: { background: "#fff", borderRadius: 12, border: "1px solid #e2e8f0", padding: "20px 24px" },
    metricCard: { background: "#fff", borderRadius: 10, border: "1px solid #e2e8f0", padding: "16px 20px" },
    btn: { display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 16px", borderRadius: 8, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 500, transition: "all 0.15s" },
    btnPrimary: { background: "#2563eb", color: "#fff" },
    btnSuccess: { background: "#059669", color: "#fff" },
    btnDanger: { background: "#dc2626", color: "#fff" },
    btnGhost: { background: "#f1f5f9", color: "#475569", border: "1px solid #e2e8f0" },
    btnWhatsApp: { background: "#25D366", color: "#fff" },
    badge: (status) => ({
      display: "inline-block", padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 600,
      background: STATUS_COLORS[status]?.bg || "#f1f5f9",
      color: STATUS_COLORS[status]?.text || "#475569",
      border: `1px solid ${STATUS_COLORS[status]?.border || "#e2e8f0"}`,
    }),
    input: { width: "100%", padding: "9px 12px", borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 13, outline: "none", boxSizing: "border-box", background: "#fff", color: "#0f172a" },
    label: { fontSize: 12, fontWeight: 500, color: "#64748b", marginBottom: 5, display: "block" },
    formGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 },
    modal: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 999, display: "flex", alignItems: "center", justifyContent: "center" },
    modalBox: { background: "#fff", borderRadius: 14, padding: 28, width: 500, maxWidth: "90vw", maxHeight: "85vh", overflowY: "auto" },
    tag: (on) => ({ display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 600, background: on ? "#dcfce7" : "#fee2e2", color: on ? "#166534" : "#991b1b" }),
  };
  
const handleDeletePatient = async (id) => {
  if (!window.confirm("Delete this patient?")) return;

  try {
    await fetch(`https://dental-practice-backend-production.up.railway.app/api/patients/${id}`, {
      method: "DELETE"
    });

    setPatients(prev => prev.filter(p => p.id !== id));
    setEditPatient(null);
    showNotif("Patient deleted");
  } catch (error) {
    console.error(error);
    showNotif("Failed to delete patient", "error");
  }
};

const handleSavePatientEdit = async () => {
  try {
    const response = await fetch(
      `https://dental-practice-backend-production.up.railway.app/api/patients/${editPatient.id}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: editPatient.name,
          phone: editPatient.phone,
          email: editPatient.email,
          date_of_birth: editPatient.dob,
          notes: editPatient.notes,
          whatsapp_opt_in: editPatient.whatsappOptIn
        })
      }
    );

    const updated = await response.json();

    setPatients(prev =>
      prev.map(p =>
        p.id === editPatient.id
          ? {
              ...p,
              name: updated.full_name,
              phone: updated.phone,
              email: updated.email,
              dob: updated.date_of_birth,
              notes: updated.notes,
              whatsappOptIn: updated.whatsapp_opt_in
            }
          : p
      )
    );

    setEditPatient(null);
    showNotif("Patient updated");
  } catch (error) {
    console.error(error);
    showNotif("Failed to update patient", "error");
  }
};

  if (showReviewPopup) {
  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      background: "#f8fafc",
      fontFamily: "DM Sans, sans-serif"
    }}>
      <div style={{
        background: "white",
        padding: 30,
        borderRadius: 16,
        boxShadow: "0 10px 30px rgba(0,0,0,0.1)",
        width: 420,
        textAlign: "center"
      }}>
        <h1>How was your visit at Love2Smile? 🦷</h1>
        <p>Please rate your experience</p>

       <div style={{ marginTop: 20 }}>
  <div style={{ display: "flex", justifyContent: "center", gap: 8, marginBottom: 20 }}>
    {[1,2,3,4,5].map(star => (
      <span
        key={star}
        onClick={() => setSelectedStars(star)}
        style={{
          fontSize: 42,
          cursor: "pointer",
          color: star <= selectedStars ? "#fbbc04" : "#dadce0",
          transition: "all 0.2s ease"
        }}
      >
        ★
      </span>
    ))}
  </div>

  <textarea
    value={reviewText}
    onChange={(e) => setReviewText(e.target.value)}
    placeholder="Tell us about your experience..."
    rows={5}
    style={{
      width: "100%",
      padding: 14,
      borderRadius: 12,
      border: "1px solid #dadce0",
      fontSize: 15,
      resize: "none",
      boxSizing: "border-box"
    }}
  />

  <button
    onClick={async () => {
      if (selectedStars === 0) {
        alert("Please select a rating first.");
        return;
      }

     if (selectedStars >= 4) {
try {
const response = await fetch(
"https://dental-practice-backend-production.up.railway.app/api/reviews/positive",
{
method: "POST",
headers: {
"Content-Type": "application/json"
},
body: JSON.stringify({
patientName:
reviewPatient?.patientName ||
bookingName ||
"Unknown Patient",

patientPhone:
reviewPatient?.phone ||
bookingPhone ||
"No phone",

rating: selectedStars,

feedback:
reviewText ||
"No written feedback provided"
})
}
);

if (!response.ok) {
throw new Error("Failed to save positive review");
}

setShowReviewPopup(false);

setTimeout(() => {
setShowGoogleReviewPopup(true);
}, 100);

} catch (error) {
console.error("Error saving positive review:", error);
alert("We could not save your review. Please try again.");
}
}
     else {
   setShowReviewPopup(false);

   try {
      await fetch(
        "https://dental-practice-backend-production.up.railway.app/api/reviews/negative",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
         body: JSON.stringify({
  patientName: reviewPatient?.patientName || bookingName || "Unknown Patient",
  patientPhone: reviewPatient?.phone || bookingPhone || "No phone",
  rating: selectedStars,
  feedback: reviewText || "No written feedback provided"
}) 
        }
      );
   } catch (error) {
      console.error(error);
   }

   setTimeout(() => {
      setShowNegativeFeedbackPopup(true);
   }, 100);
} 
    }}
    style={{
      marginTop: 20,
      width: "100%",
      padding: 14,
      border: "none",
      borderRadius: 12,
      background: "#2563eb",
      color: "white",
      fontWeight: "bold",
      fontSize: 16,
      cursor: "pointer"
    }}
  >
    Submit Review
  </button>
</div> 
      </div>
    </div>
  );
}
  
 if (showNegativeFeedbackPopup) {
  return (
  <div style={{
    position: "fixed",
    top: 0,
    left: 0,
    width: "100vw",
    height: "100vh",
    background: "rgba(0,0,0,0.45)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 9999
  }}> 
      <div style={{
        background: "white",
        padding: 30,
        borderRadius: 16,
        boxShadow: "0 10px 30px rgba(0,0,0,0.1)",
        width: 420,
        textAlign: "center"
      }}>
        <h1>Thank You 💙</h1>

        <p>
          We appreciate your honest feedback.
        </p>

        <p>
          We’re sorry your experience did not fully meet expectations.
          A team member from Love2Smile Dental Suites will contact you
          to better understand how we can improve our service.
        </p>

        <button
          onClick={() => {
  if (window.history.length > 1) {
    window.history.back();
  } else {
    window.close();
  }
}}
          style={{
            marginTop: 20,
            width: "100%",
            padding: 14,
            border: "none",
            borderRadius: 12,
            background: "#2563eb",
            color: "white",
            fontWeight: "bold",
            fontSize: 16,
            cursor: "pointer"
          }}
        >
          Close
        </button>
      </div>
    </div>
     );
}  

return (
    <>
      {showGoogleReviewPopup && (
  <div
    style={{
      position: "fixed",
      top: 0,
      left: 0,
      width: "100vw",
      height: "100vh",
      background: "white",
      zIndex: 9997
    }}
  />
)}
      
    <div style={s.app}>
    
      {notification && (
  <div
    style={{
      backgroundColor: notification.type === "success" ? "#d4edda" : "#f8d7da",
      color: notification.type === "success" ? "#155724" : "#721c24",
      padding: "12px",
      margin: "10px 0",
      borderRadius: "8px",
      fontWeight: "bold"
    }}
  >
    {notification.message}
  </div>
)}

      {/* SIDEBAR */}
      <aside style={s.sidebar}>
        <div style={s.logo}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: "#2563eb", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span style={{ fontSize: 18 }}>🦷</span>
            </div>
            <div>
              <div style={s.logoText}>Love2Smile</div>
              <div style={s.logoSub}>Dental Suites Practice</div>
            </div>
          </div>
        </div>
        <nav style={s.nav}>
          {[
            { id: "dashboard", icon: <BarChart2 size={16} />, label: "Dashboard" },
            { id: "calendar", icon: <Calendar size={16} />, label: "Calendar" },
            { id: "patients", icon: <Users size={16} />, label: "Patients" },
            { id: "reminders", icon: <Bell size={16} />, label: "Reminders" },
            { id: "onlineBooking", icon: <CalendarCheck size={16} />, label: "Online Booking" },
            { id: "metrics", icon: <TrendingUp size={16} />, label: "Analytics" },
            { id: "reviews", icon: <TrendingUp size={16} />, label: "Google Reviews" },
            ...(user?.role === "MANAGER" ? [
  { id: "manageUsers", icon: <Users size={16} />, label: "Manage Users" },
] : []),
          ].map(item => (
            <div key={item.id} style={s.navItem(activeTab === item.id)} onClick={() => setActiveTab(item.id)}>
              {item.icon} {item.label}
            </div>
          ))}
        </nav>
        <div style={{ padding: "16px 20px", borderTop: "1px solid #1e293b" }}>
        <div style={{ fontSize: 11, color: "#475569" }}>v1.0.0 — SmileCare HMS</div>
        <button
  onClick={onLogout}
  style={{
    width: "100%",
    marginTop: 12,
    padding: "10px 12px",
    border: "none",
    borderRadius: 8,
    background: "#dc2626",
    color: "#fff",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer"
  }}
>
  Logout
</button>
        </div>
      </aside>

      {/* NOTIFICATION */}
      {notification && (
        <div style={{
          position: "fixed", top: 20, right: 20, zIndex: 9999,
          background: notification.type === "error" ? "#dc2626" : notification.type === "info" ? "#2563eb" : "#059669",
          color: "#fff", padding: "12px 20px", borderRadius: 10, fontSize: 13, fontWeight: 500,
          display: "flex", alignItems: "center", gap: 8, boxShadow: "0 4px 12px rgba(0,0,0,0.15)"
        }}>
          {notification.type === "error" ? <AlertCircle size={15} /> : <CheckCircle size={15} />}
          {notification.msg}
        </div>
      )}

      <main style={s.main}>

        {/* DASHBOARD */}
        {activeTab === "dashboard" && (
          <div>
            <div style={s.header}>
              <div>
                <h1 style={s.h1}>Good morning 👋</h1>
                <p style={{ margin: "4px 0 0", color: "#64748b", fontSize: 13 }}>
                  {new Date().toLocaleDateString("en-ZA", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
                </p>
              </div>
              <>
<button
style={{ ...s.btn, ...s.btnSuccess }}
onClick={checkAndSendReminders}
>
<RefreshCw size={14} /> Run Reminders
</button>

<button
style={{ ...s.btn, marginLeft: 10 }}
onClick={async () => {
try {
const result = await runReviews();
alert(JSON.stringify(result, null, 2));
console.log(result);
} catch (err) {
alert(err.message);
}
}}
>
Run Reviews
</button>
</>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginBottom: 24 }}>
              {[
                { label: "Total Patients", value: patients.length, icon: <Users size={18} />, color: "#2563eb" },
                { label: "Today's Appointments", value: (apptsByDate[fmt(new Date())] || []).length, icon: <Calendar size={18} />, color: "#7c3aed" },
                { label: "WhatsApp Opt-ins", value: `${metrics.optedIn}/${patients.length}`, icon: <MessageSquare size={18} />, color: "#25D366" },
                { label: "Recalls Due (30d)", value: metrics.recallDue, icon: <Bell size={18} />, color: "#d97706" },
              ].map((m, i) => (
                <div key={i} style={s.metricCard}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                    <span style={{ fontSize: 12, color: "#64748b", fontWeight: 500 }}>{m.label}</span>
                    <span style={{ color: m.color }}>{m.icon}</span>
                  </div>
                  <div style={{ fontSize: 28, fontWeight: 700, color: "#0f172a" }}>{m.value}</div>
                </div>
              ))}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr", gap: 20 }}>
              <div style={s.card}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                  <h2 style={s.h2}>Today's Schedule</h2>
                  <button style={{ ...s.btn, ...s.btnPrimary, padding: "7px 12px" }} onClick={() => { setShowAddAppointment(true); setNewAppointment(a => ({ ...a, date: fmt(new Date()) })); }}>
                    <Plus size={13} />
                  </button>
                </div>
                {appointments.filter(a => String(a.date || a.appointment_date || "").slice(0, 10) === fmt(new Date())).length === 0 ? (
                  <p style={{ color: "#94a3b8", fontSize: 13 }}>No appointments today.</p>
                ) : (
                  appointments.filter(a =>
  String(a.date || a.appointment_date || "").slice(0, 10) === fmt(new Date())
).map(appt => (
                    <div key={appt.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderBottom: "1px solid #f1f5f9" }}>
                      <div style={{ width: 40, height: 40, borderRadius: 8, background: "#eff6ff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <Clock size={16} color="#2563eb" />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: "#0f172a", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{appt.patientName}</div>
                        <div style={{ fontSize: 11, color: "#64748b" }}>{appt.time} · {appt.type}</div>
                        <div style={{ fontSize: 11, color: "#64748b", marginTop: 3 }}>
  {appt.branch || appt.branch_name || "Surgery not specified"}
</div>

{(appt.branch || appt.branch_name) === "Love2Smile at Reitz" && (
  <div style={{ fontSize: 11, color: "#2563eb", marginTop: 2 }}>
    Dentist: {Number(appt.dentist_slot) === 2 ? "Dr Kekana" : "Dr Ramosobela"}
  </div>
)}
                      </div>
                      <span style={s.badge(appt.status)}>{appt.status}</span>
                    </div>
                  ))
                )}
              </div>

              <div style={s.card}>
                <h2 style={{ ...s.h2, marginBottom: 16 }}>Monthly Appointments</h2>
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart data={metrics.monthlyData}>
                    <defs>
                      <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#94a3b8" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} />
                    <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e2e8f0" }} />
                    <Area type="monotone" dataKey="appointments" stroke="#2563eb" fill="url(#cg)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div style={{ ...s.card, marginTop: 20 }}>
              <h2 style={{ ...s.h2, marginBottom: 14 }}>Recent Reminder Activity</h2>
              {reminderLog.length === 0 ? (
                <p style={{ color: "#94a3b8", fontSize: 13 }}>No reminders sent yet. Click "Run Reminders" to check and dispatch due messages.</p>
              ) : (
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid #e2e8f0" }}>
                      {["Time", "Type", "Patient", "Appt Date"].map(h => (
                        <th key={h} style={{ textAlign: "left", padding: "6px 10px", color: "#64748b", fontWeight: 500, fontSize: 11 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {reminderLog.slice(0, 8).map((log, i) => (
                      <tr key={i} style={{ borderBottom: "1px solid #f8fafc" }}>
                        <td style={{ padding: "8px 10px", color: "#64748b" }}>{log.time}</td>
                        <td style={{ padding: "8px 10px" }}>
                          <span style={{ ...s.badge("confirmed") }}>{log.type}</span>
                        </td>
                        <td style={{ padding: "8px 10px", fontWeight: 500 }}>{log.patient}</td>
                        <td style={{ padding: "8px 10px", color: "#64748b" }}>{log.apptDate}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* ONLINE BOOKING */}
{activeTab === "onlineBooking" && (
  <div>
    <div style={s.header}>
      <h1 style={s.h1}>Online Booking</h1>
      <p>Patients can use this link to book online.</p>
    </div>

    <div style={s.card}>
      <p><strong>Booking endpoint:</strong></p>
      <code>/api/appointments/book-online</code>

      <br /><br />

      <button
        style={{ ...s.btn, ...s.btnPrimary }}
        onClick={() => setShowBookingForm(true)}
        
      >
        Open Booking Form
      </button>
      {showBookingForm && (
  <div style={{ marginTop: 20 }}>
    <input
      placeholder="Full Name"
      value={bookingName}
      onChange={(e) => setBookingName(e.target.value)}
    />

    <br /><br />

    <input
      placeholder="Phone Number"
      value={bookingPhone}
      onChange={(e) => setBookingPhone(e.target.value)}
    />

    <br /><br />

<input
  type="email"
  placeholder="Email Address"
  value={bookingEmail}
  onChange={(e) => setBookingEmail(e.target.value)}
/>

    <br /><br />

<label>Date of Birth:</label>
<br />

<input
  type="date"
  value={dateOfBirth}
  onChange={(e) => setDateOfBirth(e.target.value)}
/>

   <br /><br />

<label>Appointment Date:</label>
<br />

<input
  type="date"
  value={bookingDate}
  onChange={(e) => setBookingDate(e.target.value)}
/>

    <br /><br />

    <input
      type="time"
      value={bookingTime}
      onChange={(e) => setBookingTime(e.target.value)}
    />

    <label>Appointment Type:</label>
<select
  value={appointmentType}
  onChange={(e) => setAppointmentType(e.target.value)}
>
  <option value="Check-up & Clean">Check-up & Clean</option>
  <option value="Consultation">Consultation</option>
  <option value="Tooth Extraction">Tooth Extraction</option>
  <option value="Filling">Filling</option>
  <option value="Teeth Whitening">Teeth Whitening</option>
  <option value="Braces Consultation">Braces Consultation</option>
  <option value="Root Canal">Root Canal</option>
</select>

<br /><br />

    <br /><br />

    <label>Payment Method:</label>
    <select
      value={paymentType}
      onChange={(e) => setPaymentType(e.target.value)}
    >
      <option value="Cash">Cash</option>
      <option value="Medical Aid">Medical Aid</option>
    </select>
    <br /><br />

{paymentType === "Medical Aid" && (
  <div>
    <br />

    <input
      placeholder="Medical Aid Name"
      value={medicalAidName}
      onChange={(e) => setMedicalAidName(e.target.value)}
    />

    <br /><br />

    <input
      placeholder="Membership Number"
      value={membershipNumber}
      onChange={(e) => setMembershipNumber(e.target.value)}
    />

    <br /><br />

    <label>Beneficiary Type:</label>
    <select
      value={beneficiaryType}
      onChange={(e) => setBeneficiaryType(e.target.value)}
    >
      <option value="Main Member">Main Member</option>
      <option value="Dependent">Dependent</option>
    </select>

    <br /><br />
  </div>
)}

<button
  style={{ ...s.btn, ...s.btnPrimary }}
  onClick={async () => {
    try {
      const res = await fetch('https://dental-practice-backend-production.up.railway.app/api/appointments/book-online', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: bookingName,
          phone: bookingPhone,
          email: bookingEmail,
          date_of_birth: dateOfBirth,
          appointment_date: bookingDate,
          appointment_time: bookingTime,
          payment_type: paymentType,
          medical_aid_name: medicalAidName,
          membership_number: membershipNumber,
          beneficiary_type: beneficiaryType,
          appointment_type: appointmentType
        })
      });

      const data = await res.json();
      const updatedPatients = await getPatients();

const mappedPatients = Array.isArray(updatedPatients)
  ? updatedPatients.map(p => ({
      id: p.id,
      name: p.name || p.full_name || "",
      phone: p.phone || "",
      email: p.email || "",
      dob: p.dob || p.date_of_birth || "",
      whatsappOptIn: p.whatsappOptIn ?? p.whatsapp_opt_in ?? false,
      notes: p.notes || "",
      lastVisit: p.last_visit || "",
      nextRecall: p.next_recall || "",
      appointments: []
    }))
  : [];

setPatients(mappedPatients);

const updatedAppointments = await getAppointments();

const mappedAppointments = Array.isArray(updatedAppointments)
  ? updatedAppointments.map(a => ({
      id: a.id,
      patientId: a.patientId || a.patient_id || "",
      patientName: a.patientName || a.patient_name || "",
      date: a.date || a.appointment_date || "",
      time: a.time || a.appointment_time || "",
      duration: a.duration || 60,
      type: a.type || a.appointment_type || "Check-up & Clean",
      status: a.status || "confirmed",
      branch: a.branch || a.branch_name || "",
      dentistSlot: a.dentistSlot ?? a.dentist_slot ?? 1,
      remindersSent: {
        week: false,
        day: false,
        sameDay: false
      },
      reminderStatus: "pending",
      reviewStatus: "not_sent"
    }))
  : [];

setAppointments(mappedAppointments);

setNotification({
  type: "success",
  message: "Booking successful!"
});
setBookingName("");
setBookingPhone("");
setBookingEmail("");
setDateOfBirth("");
setBookingDate("");
setBookingTime("");
setPaymentType("Cash");
setMedicalAidName("");
setMembershipNumber("");
setBeneficiaryType("Main Member");
setAppointmentType("Check-up & Clean");      
setShowBookingForm(false);
    } catch (err) {
      setNotification({
  type: "error",
  message: "Booking failed!"
});
      console.error(err);
    }
  }}
>
  Submit Booking
</button>
  </div>
)}

    </div>
  </div>
)}

        {/* CALENDAR */}
        {activeTab === "calendar" && (
          <div>
            <div style={s.header}>
              <h1 style={s.h1}>Appointment Calendar</h1>
              <button style={{ ...s.btn, ...s.btnPrimary }} onClick={() => setShowAddAppointment(true)}>
                <Plus size={14} /> New Appointment
              </button>

              <button
  style={{
    ...s.btn,
    ...s.btnPrimary,
    marginLeft: 8
  }}
  onClick={() => {
    sendReviewRequests();
}}
>
  Send Review Requests
</button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "340px 1fr", gap: 20 }}>
              <div style={s.card}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                  <button style={{ ...s.btn, ...s.btnGhost, padding: "6px 10px" }} onClick={prevMonth}><ChevronLeft size={15} /></button>
                  <span style={{ fontWeight: 600, fontSize: 14, color: "#0f172a" }}>{MONTHS[calMonth]} {calYear}</span>
                  <button style={{ ...s.btn, ...s.btnGhost, padding: "6px 10px" }} onClick={nextMonth}><ChevronRight size={15} /></button>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2, marginBottom: 8 }}>
                  {["Su","Mo","Tu","We","Th","Fr","Sa"].map(d => (
                    <div key={d} style={{ textAlign: "center", fontSize: 11, fontWeight: 600, color: "#94a3b8", padding: "4px 0" }}>{d}</div>
                  ))}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2 }}>
                  {Array(firstDay).fill(null).map((_, i) => <div key={`e${i}`} />)}
                  {Array(daysInMonth).fill(null).map((_, i) => {
                    const day = i + 1;
                    const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                    const hasAppts = apptsByDate[dateStr]?.length > 0;
                    const isToday = dateStr === fmt(new Date());
                    const isSelected = dateStr === selectedDate;
                    return (
                      <div key={day} onClick={() => setSelectedDate(dateStr)} style={{
                        textAlign: "center", padding: "6px 2px", borderRadius: 7, cursor: "pointer", fontSize: 13,
                        background: isSelected ? "#2563eb" : isToday ? "#eff6ff" : "transparent",
                        color: isSelected ? "#fff" : isToday ? "#2563eb" : "#374151",
                        fontWeight: isToday || isSelected ? 700 : 400, position: "relative",
                      }}>
                        {day}
                        {hasAppts && <span style={{ position: "absolute", bottom: 2, left: "50%", transform: "translateX(-50%)", width: 4, height: 4, borderRadius: "50%", background: isSelected ? "#fff" : "#2563eb" }} />}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={s.card}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                  <h2 style={s.h2}>
                    {new Date(selectedDate + "T00:00:00").toLocaleDateString("en-ZA", { weekday: "long", month: "long", day: "numeric" })}
                  </h2>
                  <span style={{ fontSize: 12, color: "#64748b" }}>{(apptsByDate[selectedDate] || []).length} appointments</span>
                </div>
                {(apptsByDate[selectedDate] || []).length === 0 ? (
                  <div style={{ textAlign: "center", padding: "40px 0", color: "#94a3b8" }}>
                    <Calendar size={32} style={{ margin: "0 auto 12px", display: "block", opacity: 0.3 }} />
                    <p style={{ margin: 0, fontSize: 13 }}>No appointments on this day.</p>
                    <button style={{ ...s.btn, ...s.btnPrimary, marginTop: 14 }} onClick={() => { setShowAddAppointment(true); setNewAppointment(a => ({ ...a, date: selectedDate })); }}>
                      <Plus size={13} /> Book Appointment
                    </button>
                  </div>
                ) : (
                  [...(apptsByDate[selectedDate] || [])].sort((a, b) => a.time.localeCompare(b.time)).map(appt => (
                    <div key={appt.id} style={{ border: "1px solid #e2e8f0", borderRadius: 10, padding: "14px 16px", marginBottom: 10 }}>
                      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14, color: "#0f172a" }}>{appt.patientName}</div>
                          <div style={{ fontSize: 12, color: "#2563eb", marginTop: 3 }}>
  {appt.branch || appt.branch_name || "Surgery not specified"}
  {(appt.branch || appt.branch_name) === "Love2Smile at Reitz" && (
  <div style={{ fontSize: 12, color: "#2563eb", marginTop: 3 }}>
    Dentist: {Number(appt.dentist_slot) === 2 ? "Dr Kekana" : "Dr Ramosobela"}
  </div>
)}
</div>
                          <div style={{ fontSize: 12, color: "#64748b", marginTop: 3 }}>{appt.time} · {appt.duration} min · {appt.type}</div>
                        </div>
                        <span style={s.badge(appt.status)}>{appt.status}</span>
                        {appt.reminderStatus && (
  <div style={{
    marginTop: 6,
    fontSize: 12,
    padding: "4px 8px",
    borderRadius: 12,
    background:
      appt.reminderStatus === "sent"
        ? "#dcfce7"
        : appt.reminderStatus === "failed"
        ? "#fee2e2"
        : "#fef3c7",
    color:
      appt.reminderStatus === "sent"
        ? "#166534"
        : appt.reminderStatus === "failed"
        ? "#991b1b"
        : "#92400e"
  }}>
    Reminder: {appt.reminderStatus}
  </div>
)} 
                      </div>
                      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                        {appt.status !== "completed" && (
                          <button style={{ ...s.btn, ...s.btnSuccess, padding: "5px 12px", fontSize: 12 }} onClick={() => updateApptStatus(appt.id, "completed")}>
                            <Check size={12} /> Done
                          </button>
                        )}
                        {appt.status !== "cancelled" && (
                          <button style={{ ...s.btn, ...s.btnGhost, padding: "5px 12px", fontSize: 12 }} onClick={() => updateApptStatus(appt.id, "cancelled")}>
                            <X size={12} /> Cancel
                          </button>
                        )}
                        <button style={{ ...s.btn, ...s.btnGhost, padding: "5px 12px", fontSize: 12 }} onClick={() => deleteAppointment(appt.id)}>
                          <Trash2 size={12} /> Delete
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* PATIENTS */}
        {activeTab === "patients" && (
          <div>
            <div style={s.header}>
              <h1 style={s.h1}>Patient Directory</h1>
              <button style={{ ...s.btn, ...s.btnPrimary }} onClick={() => setShowAddPatient(true)}>
                <Plus size={14} /> Add Patient
              </button>
            </div>
            <div style={{ position: "relative", marginBottom: 20 }}>
              <Search size={15} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
              <input style={{ ...s.input, paddingLeft: 36 }} placeholder="Search by name or phone..." value={patientSearch} onChange={e => setPatientSearch(e.target.value)} />
            </div>
            <div style={{ display: "grid", gap: 12 }}>
              {filteredPatients.map(patient => (
                <div key={patient.id} style={{ ...s.card, padding: "16px 20px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                      <div style={{ width: 42, height: 42, borderRadius: "50%", background: "#eff6ff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <span style={{ fontSize: 15, fontWeight: 700, color: "#2563eb" }}>
                          {patient.name.split(" ").map(n => n[0]).join("").slice(0, 2)}
                        </span>
                      </div>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 14, color: "#0f172a" }}>{patient.name}</div>
                        <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
                          {patient.phone} · Last visit: {patient.lastVisit || "N/A"}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span style={s.tag(patient.whatsappOptIn)}>
                        <MessageSquare size={11} /> WhatsApp {patient.whatsappOptIn ? "On" : "Off"}
                      </span>
                      {patient.nextRecall && daysBetween(fmt(new Date()), patient.nextRecall) <= 30 && (
                        <span style={s.badge("pending")}>Recall Due</span>
                      )}
                      <button style={{ ...s.btn, ...s.btnGhost, padding: "6px 12px", fontSize: 12 }} onClick={() => setShowOptInModal(patient.id)}>
                        <Settings size={12} /> Manage
                      </button>
                    </div>
                  </div>
                  {patient.notes && (
                    <div style={{ marginTop: 10, padding: "8px 12px", background: "#f8fafc", borderRadius: 7, fontSize: 12, color: "#64748b", borderLeft: "3px solid #e2e8f0" }}>
                      Notes: {patient.notes}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* REMINDERS */}
        {activeTab === "reminders" && (
          <div>
            <div style={s.header}>
              <div>
                <h1 style={s.h1}>WhatsApp Reminders</h1>
                <p style={{ margin: "4px 0 0", color: "#64748b", fontSize: 13 }}>Automated patient reminders via WhatsApp Business API</p>
              </div>
              <button style={{ ...s.btn, ...s.btnWhatsApp }} onClick={checkAndSendReminders}>
                <MessageSquare size={14} /> Send Due Reminders
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 24 }}>
              {[
                { label: "6-Month Recall", desc: "Sent when recall date is within 7 days", icon: "🔁", color: "#7c3aed" },
                { label: "1 Week Before", desc: "Sent 7 days before appointment", icon: "📅", color: "#2563eb" },
                { label: "Day Before", desc: "Sent the day before appointment", icon: "⏰", color: "#d97706" },
                { label: "Day Of", desc: "Sent on morning of appointment", icon: "🌟", color: "#059669" },
              ].map((r, i) => (
                <div key={i} style={{ ...s.metricCard, borderLeft: `3px solid ${r.color}` }}>
                  <div style={{ fontSize: 24, marginBottom: 8 }}>{r.icon}</div>
                  <div style={{ fontWeight: 600, fontSize: 13, color: "#0f172a" }}>{r.label}</div>
                  <div style={{ fontSize: 11, color: "#64748b", marginTop: 4 }}>{r.desc}</div>
                </div>
              ))}
            </div>

            <div style={s.card}>
              <h2 style={{ ...s.h2, marginBottom: 16 }}>Upcoming Reminders — Next 7 Days</h2>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: "2px solid #e2e8f0" }}>
                    {["Patient", "Phone", "WhatsApp", "Appointment", "Type", "Reminders Sent", "Action"].map(h => (
                      <th key={h} style={{ textAlign: "left", padding: "8px 12px", color: "#64748b", fontWeight: 500, fontSize: 11 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {appointments
                    .filter(a => { const d = daysBetween(fmt(new Date()), a.date); return d >= 0 && d <= 7 && a.status !== "cancelled"; })
                    .sort((a, b) => a.date.localeCompare(b.date))
                    .map(appt => {
                      const patient = patients.find(p => p.id === appt.patientId);
                      if (!patient) return null;
                      return (
                        <tr key={appt.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                          <td style={{ padding: "10px 12px", fontWeight: 500 }}>{patient.name}</td>
                          <td style={{ padding: "10px 12px", color: "#64748b" }}>{patient.phone}</td>
                          <td style={{ padding: "10px 12px" }}>
                            <span style={s.tag(patient.whatsappOptIn)}>{patient.whatsappOptIn ? "Opted In" : "Opted Out"}</span>
                          </td>
                          <td style={{ padding: "10px 12px" }}>{appt.date} {appt.time}</td>
                          <td style={{ padding: "10px 12px", color: "#64748b" }}>{appt.type}</td>
                          <td style={{ padding: "10px 12px" }}>
                            <div style={{ display: "flex", gap: 4 }}>
                              {["week","day","sameDay"].map(k => (
                                <span key={k} style={{ padding: "2px 7px", borderRadius: 10, fontSize: 10, fontWeight: 600, background: appt.remindersSent[k] ? "#dcfce7" : "#f1f5f9", color: appt.remindersSent[k] ? "#166534" : "#94a3b8" }}>
                                  {k === "week" ? "7d" : k === "day" ? "1d" : "0d"} {appt.remindersSent[k] ? "✓" : "–"}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td style={{ padding: "10px 12px" }}>
                            {patient.whatsappOptIn && (
                              <button style={{ ...s.btn, ...s.btnWhatsApp, padding: "5px 10px", fontSize: 11 }}
                                onClick={async () => {
                                  await runReminders();
                                  setReminderLog(prev => [{ time: new Date().toLocaleTimeString(), type: "Manual", patient: patient.name, apptDate: appt.date }, ...prev]);
                                  showNotif(`Reminder sent to ${patient.name}!`);
                                }}>
                                <MessageSquare size={11} /> Send
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>

            <div style={{ ...s.card, marginTop: 20 }}>
              <h2 style={{ ...s.h2, marginBottom: 16 }}>Patient WhatsApp Consent</h2>
              <p style={{ fontSize: 13, color: "#64748b", marginBottom: 16 }}>Patients must opt in before receiving WhatsApp messages. Use the button below to manage consent per patient.</p>
              <div style={{ display: "grid", gap: 10 }}>
                {patients.map(patient => (
                  <div key={patient.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <User size={14} color="#64748b" />
                      <span style={{ fontSize: 13, fontWeight: 500, color: "#0f172a" }}>{patient.name}</span>
                      <span style={{ fontSize: 12, color: "#94a3b8" }}>{patient.phone}</span>
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <span style={s.tag(patient.whatsappOptIn)}>{patient.whatsappOptIn ? "✓ Opted In" : "✗ Opted Out"}</span>
                      <button
                        style={{ ...s.btn, ...(patient.whatsappOptIn ? s.btnGhost : s.btnWhatsApp), padding: "5px 12px", fontSize: 12 }}
                        onClick={() => handleOptIn(patient.id, !patient.whatsappOptIn)}
                      >
                        {patient.whatsappOptIn ? "Opt Out" : "Opt In & Send Welcome"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ANALYTICS */}
        {activeTab === "metrics" && (
          <div>
            <h1 style={{ ...s.h1, marginBottom: 24 }}>
Analytics Dashboard
</h1>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 24 }}>
              {[
                { label: "Total Appointments", value: metrics.total, delta: "+12%" },
                { label: "Completion Rate", value: `${metrics.total > 0 ? Math.round((metrics.completed / metrics.total) * 100) : 0}%`, delta: "+5%" },
                { label: "Cancellation Rate", value: `${metrics.total > 0 ? Math.round((metrics.cancelled / metrics.total) * 100) : 0}%`, delta: "-2%" },
                { label: "Confirmed", value: metrics.confirmed, delta: "+8%" },
                { label: "Completed", value: metrics.completed, delta: "+3%" },
                { label: "Opt-in Rate", value: `${Math.round((metrics.optedIn / patients.length) * 100)}%`, delta: "+15%" },
              ].map((m, i) => (
                <div key={i} style={s.metricCard}>
                  <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8, fontWeight: 500 }}>{m.label}</div>
                  <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                    <span style={{ fontSize: 28, fontWeight: 700, color: "#0f172a" }}>{m.value}</span>
                    <span style={{ fontSize: 12, color: "#059669", fontWeight: 600 }}>{m.delta}</span>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
              <div style={s.card}>
                <h2 style={{ ...s.h2, marginBottom: 16 }}>Appointments by Month</h2>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={metrics.monthlyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#94a3b8" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} />
                    <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                    <Bar dataKey="appointments" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div style={s.card}>
                <h2 style={{ ...s.h2, marginBottom: 16 }}>Appointment Types</h2>
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie data={metrics.typeData} cx="50%" cy="50%" outerRadius={80} dataKey="value"
                      label={({ name, percent }) => `${name.split(" ")[0]} ${Math.round(percent * 100)}%`}
                      labelLine={false} fontSize={10}>
                      {metrics.typeData.map((_, index) => (
                        <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div style={{ ...s.card, gridColumn: "1 / -1" }}>
                <h2 style={{ ...s.h2, marginBottom: 16 }}>Upcoming Recalls — Next 30 Days</h2>
                <div style={{ display: "grid", gap: 8 }}>
                  {patients.filter(p => p.nextRecall && daysBetween(fmt(new Date()), p.nextRecall) <= 30 && daysBetween(fmt(new Date()), p.nextRecall) >= 0).length === 0 ? (
                    <p style={{ color: "#94a3b8", fontSize: 13 }}>No recalls due in the next 30 days.</p>
                  ) : (
                    patients
                      .filter(p => p.nextRecall && daysBetween(fmt(new Date()), p.nextRecall) <= 30 && daysBetween(fmt(new Date()), p.nextRecall) >= 0)
                      .map(p => (
                        <div key={p.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", background: "#fffbeb", borderRadius: 8, border: "1px solid #fde047" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <Activity size={14} color="#d97706" />
                            <span style={{ fontWeight: 600, fontSize: 13, color: "#0f172a" }}>{p.name}</span>
                            <span style={{ fontSize: 12, color: "#64748b" }}>Last visit: {p.lastVisit}</span>
                          </div>
                          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                            <span style={{ fontSize: 12, color: "#92400e", fontWeight: 600 }}>
                              Recall: {p.nextRecall} ({daysBetween(fmt(new Date()), p.nextRecall)}d)
                            </span>
                            <button style={{ ...s.btn, ...s.btnWhatsApp, padding: "5px 12px", fontSize: 12 }}
                              onClick={async () => {
                                if (!p.whatsappOptIn) { showNotif(`${p.name} has not opted in to WhatsApp.`, "error"); return; }
                                await simulateSendWhatsApp(p.phone, buildMessage("recall", p));
                                setReminderLog(prev => [{ time: new Date().toLocaleTimeString(), type: "6-Month Recall", patient: p.name, apptDate: p.nextRecall }, ...prev]);
                                showNotif(`Recall reminder sent to ${p.name}!`);
                              }}>
                              <MessageSquare size={11} /> Send Recall
                            </button>
                          </div>
                        </div>
                      ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}


{/* MANAGE USERS */}
{activeTab === "manageUsers" && authUser?.role === "MANAGER" && (
  <div>
    <div style={s.header}>
      <h1 style={s.h1}>Manage Users</h1>
      <p>Create receptionist accounts and assign them to a surgery.</p>
    </div>

    <div style={s.card}>
      <h2 style={s.h2}>Create Receptionist Account</h2>

      {usersError && (
        <p style={{ color: "red" }}>{usersError}</p>
      )}

      <form
  onSubmit={handleCreateReceptionist}
  style={{
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    maxWidth: "500px",
  }}
>
        <label>Full name</label>
        <input
          required
          value={userForm.full_name}
          onChange={(e) =>
            setUserForm({ ...userForm, full_name: e.target.value })
          }
        />

        <label>Username</label>
        <input
          required
          value={userForm.username}
          onChange={(e) =>
            setUserForm({ ...userForm, username: e.target.value })
          }
        />

        <label>Temporary password</label>
        <input
          required
          type="password"
          value={userForm.password}
          onChange={(e) =>
            setUserForm({ ...userForm, password: e.target.value })
          }
        />

        <label>Assigned surgery</label>
        <select
          required
          value={userForm.branch}
          onChange={(e) =>
            setUserForm({ ...userForm, branch: e.target.value })
          }
        >
          <option value="Love2Smile With Braces">
            Love2Smile With Braces
          </option>
          <option value="Love2Smile at Reitz">
            Love2Smile at Reitz
          </option>
          <option value="Love2Smile Cullinan">
            Love2Smile Cullinan
          </option>
        </select>

        <button type="submit" disabled={usersLoading}>
          Create Receptionist
        </button>
      </form>
    </div>

    <div style={s.card}>
      <h2 style={s.h2}>Existing Accounts</h2>

      {usersLoading && <p>Loading accounts...</p>}

      {!usersLoading && managedUsers.length === 0 && (
        <p>No receptionist accounts found.</p>
      )}

      {managedUsers.map((managedUser) => (
        <div
          key={managedUser.id || managedUser.username}
          style={{
            padding: "12px 0",
            borderBottom: "1px solid #e5e7eb",
          }}
        >
          <strong>
            {managedUser.full_name || managedUser.username}
          </strong>
          <p>Username: {managedUser.username}</p>
          <p>Surgery: {managedUser.branch || "Not assigned"}</p>
          <p>Role: {managedUser.role}</p>
        </div>
      ))}
    </div>
  </div>
)}


        {/* GOOGLE REVIEWS */}
{activeTab === "reviews" && (
<div>
<div style={s.header}>
<h1 style={s.h1}>Google Reviews Dashboard</h1>
<p>Monitor your Google review performance and patient feedback.</p>
</div>

<div
style={{
display: "grid",
gridTemplateColumns: "repeat(3, 1fr)",
gap: 16,
marginBottom: 24
}}
>
<div style={s.card}>
<div style={{ fontSize: 14, color: "#64748b", marginBottom: 8 }}>
Total Reviews
</div>
<div style={{ fontSize: 30, fontWeight: 700 }}>
{reviewMetrics.totalReviews}
</div>
</div>

<div style={s.card}>
<div style={{ fontSize: 14, color: "#64748b", marginBottom: 8 }}>
Average Rating
</div>
<div style={{ fontSize: 30, fontWeight: 700 }}>
{reviewMetrics.averageRating}
<span style={{ fontSize: 20, marginLeft: 6 }}>★</span>
</div>
</div>

<div style={s.card}>
<div style={{ fontSize: 14, color: "#64748b", marginBottom: 8 }}>
5-Star Reviews
</div>
<div style={{ fontSize: 30, fontWeight: 700 }}>
{reviewMetrics.fiveStarReviews}
</div>
</div>

<div style={s.card}>
<div style={{ fontSize: 14, color: "#64748b", marginBottom: 8 }}>
4-Star Reviews
</div>
<div style={{ fontSize: 30, fontWeight: 700 }}>
{reviewMetrics.fourStarReviews}
</div>
</div>

<div style={s.card}>
<div style={{ fontSize: 14, color: "#64748b", marginBottom: 8 }}>
3-Star Reviews
</div>
<div style={{ fontSize: 30, fontWeight: 700 }}>
{reviewMetrics.threeStarReviews}
</div>
</div>

<div style={s.card}>
<div style={{ fontSize: 14, color: "#64748b", marginBottom: 8 }}>
2-Star Reviews
</div>
<div style={{ fontSize: 30, fontWeight: 700 }}>
{reviewMetrics.twoStarReviews}
</div>
</div>

<div style={s.card}>
<div style={{ fontSize: 14, color: "#64748b", marginBottom: 8 }}>
1-Star Reviews
</div>
<div style={{ fontSize: 30, fontWeight: 700 }}>
{reviewMetrics.oneStarReviews}
</div>
</div>

<div style={s.card}>
<div style={{ fontSize: 14, color: "#64748b", marginBottom: 8 }}>
Pending Requests
</div>
<div style={{ fontSize: 30, fontWeight: 700 }}>
{reviewMetrics.pendingRequests}
</div>
</div>
</div>

<div style={s.card}>
<h2 style={{ marginTop: 0, marginBottom: 16 }}>
Review Request Activity
</h2>

<div
style={{
display: "grid",
gridTemplateColumns: "repeat(2, 1fr)",
gap: 16
}}
>
<div>
<div style={{ fontSize: 14, color: "#64748b" }}>
Requests Sent Today
</div>
<div style={{ fontSize: 24, fontWeight: 700 }}>
{reviewMetrics.sentToday}
</div>
</div>

<div>
<div style={{ fontSize: 14, color: "#64748b" }}>
Pending Requests
</div>
<div style={{ fontSize: 24, fontWeight: 700 }}>
{reviewMetrics.pendingRequests}
</div>
</div>
</div>
</div>
</div>
)}
      </main>

      {/* ADD APPOINTMENT MODAL */}
      {showAddAppointment && (
        <div style={s.modal} onClick={e => e.target === e.currentTarget && setShowAddAppointment(false)}>
          <div style={s.modalBox}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
              <h2 style={{ ...s.h2, fontSize: 18 }}>Book Appointment</h2>
              <button style={{ ...s.btn, ...s.btnGhost, padding: "5px 8px" }} onClick={() => setShowAddAppointment(false)}><X size={15} /></button>
            </div>
            <div style={s.formGrid}>
              <div style={{ gridColumn: "1 / -1" }}>
                <label style={s.label}>Patient *</label>
                <select style={s.input} value={newAppointment.patientId} onChange={e => setNewAppointment(a => ({ ...a, patientId: e.target.value }))}>
                  <option value="">Select patient...</option>
                  <option value="new">+ Add New Patient</option>
                  {patients.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              {newAppointment.patientId === "new" && (
  <div style={{ gridColumn: "1 / -1" }}>
    <label style={s.label}>New Patient Details</label>

    <input
  style={s.input}
  placeholder="Full name"
  value={newPatient.name}
  onChange={e => setNewPatient(p => ({ ...p, name: e.target.value }))}
/>

<input
  style={s.input}
  placeholder="Phone number"
  value={newPatient.phone}
  onChange={e => setNewPatient(p => ({ ...p, phone: e.target.value }))}
/>

<input
  style={s.input}
  type="email"
  placeholder="Email"
  value={newPatient.email}
  onChange={e => setNewPatient(p => ({ ...p, email: e.target.value }))}
/>

<input
  style={s.input}
  type="date"
  value={newPatient.dob}
  onChange={e => setNewPatient(p => ({ ...p, dob: e.target.value }))}
/>

<textarea
  style={s.input}
  placeholder="Notes"
  value={newPatient.notes}
  onChange={e => setNewPatient(p => ({ ...p, notes: e.target.value }))}
></textarea>
  </div>
)}

<div style={{ gridColumn: "1 / -1" }}>
<label style={s.label}>Branch *</label>

<select
style={s.input}
value={newAppointment.branch}
onChange={(e) =>
setNewAppointment(a => ({
...a,
branch: e.target.value,
dentist_slot: 1
}))
}
>
<option value="">Select branch...</option>
<option value="Love2Smile With Braces">
Love2Smile With Braces
</option>
<option value="Love2Smile at Reitz">
Love2Smile at Reitz
</option>
<option value="Love2Smile Cullinan">
Love2Smile Cullinan
</option>
</select>
</div>

<div>
<label style={s.label}>Dentist *</label>

<select
style={s.input}
value={newAppointment.dentist_slot}
onChange={(e) =>
setNewAppointment(a => ({
...a,
dentist_slot: Number(e.target.value)
}))
}
>
{newAppointment.branch === "Love2Smile at Reitz" ? (
<>
<option value={1}>Dr Ramosobela</option>
<option value={2}>Dr Kekana</option>
</>
) : newAppointment.branch === "Love2Smile Cullinan" ? (
<option value={1}>Dr Lobeko</option>
) : newAppointment.branch === "Love2Smile With Braces" ? (
<option value={1}>Dentist 1</option>
) : (
<option value={1}>Select branch first</option>
)}
</select>
</div>

              <div>
                <label style={s.label}>Date *</label>
                <input type="date" style={s.input} value={newAppointment.date} onChange={e => setNewAppointment(a => ({ ...a, date: e.target.value }))} />
              </div>
              <div>
                <label style={s.label}>Time *</label>
                <input type="time" style={s.input} value={newAppointment.time} onChange={e => setNewAppointment(a => ({ ...a, time: e.target.value }))} />
              </div>
              <div>
                <label style={s.label}>Type</label>
                <select style={s.input} value={newAppointment.type} onChange={e => setNewAppointment(a => ({ ...a, type: e.target.value }))}>
                  {APPOINTMENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label style={s.label}>Duration (mins)</label>
                <select style={s.input} value={newAppointment.duration} onChange={e => setNewAppointment(a => ({ ...a, duration: Number(e.target.value) }))}>
                  {[15, 30, 45, 60, 90, 120].map(d => <option key={d} value={d}>{d} min</option>)}
                </select>
              </div>
              <div style={{ gridColumn: "1 / -1" }}>
                <label style={s.label}>Status</label>
                <select style={s.input} value={newAppointment.status} onChange={e => setNewAppointment(a => ({ ...a, status: e.target.value }))}>
                  {["confirmed","pending","cancelled"].map(st => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 22 }}>
              <button style={{ ...s.btn, ...s.btnPrimary, flex: 1, justifyContent: "center" }} onClick={addAppointment}>
                <Check size={14} /> Confirm Booking
              </button>
              <button style={{ ...s.btn, ...s.btnGhost }} onClick={() => setShowAddAppointment(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* ADD PATIENT MODAL */}
      {showAddPatient && (
        <div style={s.modal} onClick={e => e.target === e.currentTarget && setShowAddPatient(false)}>
          <div style={s.modalBox}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
              <h2 style={{ ...s.h2, fontSize: 18 }}>Add New Patient</h2>
              <button style={{ ...s.btn, ...s.btnGhost, padding: "5px 8px" }} onClick={() => setShowAddPatient(false)}><X size={15} /></button>
            </div>
            <div style={s.formGrid}>
              <div style={{ gridColumn: "1 / -1" }}>
                <label style={s.label}>Full Name *</label>
                <input style={s.input} placeholder="e.g. Thandi Mokoena" value={newPatient.name} onChange={e => setNewPatient(p => ({ ...p, name: e.target.value }))} />
              </div>
              <div>
                <label style={s.label}>Phone Number *</label>
                <input style={s.input} placeholder="+27 82 000 0000" value={newPatient.phone} onChange={e => setNewPatient(p => ({ ...p, phone: e.target.value }))} />
              </div>
              <div>
                <label style={s.label}>Email</label>
                <input style={s.input} type="email" placeholder="patient@email.com" value={newPatient.email} onChange={e => setNewPatient(p => ({ ...p, email: e.target.value }))} />
              </div>
              <div>
                <label style={s.label}>Date of Birth</label>
                <input type="date" style={s.input} required value={newPatient.dob} onChange={e => setNewPatient(p => ({ ...p, dob: e.target.value }))} />
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, paddingTop: 22 }}>
                <input type="checkbox" id="wa-opt" checked={newPatient.whatsappOptIn} onChange={e => setNewPatient(p => ({ ...p, whatsappOptIn: e.target.checked }))} style={{ width: 16, height: 16, cursor: "pointer" }} />
                <label htmlFor="wa-opt" style={{ fontSize: 13, color: "#0f172a", cursor: "pointer" }}>
                  Patient consents to WhatsApp reminders
                </label>
              </div>
              <div style={{ gridColumn: "1 / -1" }}>
                <label style={s.label}>Notes</label>
                <textarea style={{ ...s.input, resize: "vertical", minHeight: 72 }} placeholder="Allergies, preferences, medical notes..." value={newPatient.notes} onChange={e => setNewPatient(p => ({ ...p, notes: e.target.value }))} />
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 22 }}>
              <button style={{ ...s.btn, ...s.btnPrimary, flex: 1, justifyContent: "center" }} onClick={addPatient}>
                <Plus size={14} /> Add Patient
              </button>
              <button style={{ ...s.btn, ...s.btnGhost }} onClick={() => setShowAddPatient(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
{/* EDIT PATIENT MODAL */}
{editPatient && (
  <div
    style={s.modal}
    onClick={e => e.target === e.currentTarget && setEditPatient(null)}
  >
    <div style={s.modalBox}>
      <h2 style={s.h2}>Edit Patient</h2>

      <div style={s.formGrid}>
        <div>
          <label style={s.label}>Full Name</label>
          <input
            style={s.input}
            value={editPatient.name}
            onChange={e =>
              setEditPatient({ ...editPatient, name: e.target.value })
            }
          />
        </div>

        <div>
          <label style={s.label}>Phone</label>
          <input
            style={s.input}
            value={editPatient.phone}
            onChange={e =>
              setEditPatient({ ...editPatient, phone: e.target.value })
            }
          />
        </div>

        <div>
          <label style={s.label}>Email</label>
          <input
            style={s.input}
            value={editPatient.email}
            onChange={e =>
              setEditPatient({ ...editPatient, email: e.target.value })
            }
          />
        </div>

        <div>
          <label style={s.label}>DOB</label>
          <input
            style={s.input}
            value={editPatient.dob}
            onChange={e =>
              setEditPatient({ ...editPatient, dob: e.target.value })
            }
          />
        </div>

        <div style={{ gridColumn: "1 / -1" }}>
          <label style={s.label}>Notes</label>
          <textarea
            style={s.input}
            value={editPatient.notes}
            onChange={e =>
              setEditPatient({ ...editPatient, notes: e.target.value })
            }
          />
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
        <button
          style={{ ...s.btn, ...s.btnPrimary, flex: 1 }}
          onClick={handleSavePatientEdit}
        >
          Save Changes
        </button>

        <button
          style={{ ...s.btn, ...s.btnGhost }}
          onClick={() => setEditPatient(null)}
        >
          Cancel
        </button>
      </div>
    </div>
  </div>
)}
   
      {/* OPT-IN MANAGE MODAL */}
      {showOptInModal && (() => {
        const patient = patients.find(p => p.id === showOptInModal);
        if (!patient) return null;
        return (
          <div style={s.modal} onClick={e => e.target === e.currentTarget && setShowOptInModal(null)}>
            <div style={{ ...s.modalBox, width: 420 }}>
              <div style={{ textAlign: "center", padding: "8px 0 20px" }}>
                <div style={{ width: 56, height: 56, borderRadius: "50%", background: "#eff6ff", margin: "0 auto 14px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <MessageSquare size={24} color="#2563eb" />
                </div>
                <h2 style={{ ...s.h2, fontSize: 18, marginBottom: 6 }}>WhatsApp Consent</h2>
                <p style={{ fontSize: 13, color: "#64748b", margin: 0 }}>Managing consent for <strong>{patient.name}</strong></p>
              </div>
              <div style={{ background: "#f8fafc", borderRadius: 10, padding: 16, marginBottom: 20 }}>
                <p style={{ fontSize: 13, color: "#475569", margin: "0 0 10px", lineHeight: 1.6 }}>
                  By opting in, <strong>{patient.name}</strong> agrees to receive appointment reminders and 6-monthly recall messages via WhatsApp from {PRACTICE_NAME}.
                </p>
                <p style={{ fontSize: 12, color: "#94a3b8", margin: 0 }}>They can opt out at any time by replying STOP to any message.</p>
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                {patient.whatsappOptIn ? (
                  <button style={{ ...s.btn, ...s.btnDanger, flex: 1, justifyContent: "center" }} onClick={() => handleOptIn(patient.id, false)}>
                    <X size={13} /> Opt Out Patient
                  </button>
                ) : (
                  <button style={{ ...s.btn, ...s.btnWhatsApp, flex: 1, justifyContent: "center" }} onClick={() => handleOptIn(patient.id, true)}>
                    <Check size={13} /> Opt In and Send Welcome
                  </button>
                )}
                
               <button
  style={{ ...s.btn, ...s.btnPrimary, flex: 1 }}
 onClick={() => {
  setEditPatient({
    id: patient.id,
    name: patient.name,
    phone: patient.phone,
    email: patient.email || "",
    dob: patient.dob || "",
    notes: patient.notes || "",
    whatsappOptIn: patient.whatsappOptIn
  });

  setShowOptInModal(null);
}}
>
  Edit Patient
</button>

<button
  style={{ ...s.btn, ...s.btnDanger, flex: 1 }}
  onClick={() => handleDeletePatient(patient.id)}
>
  Delete Patient
</button>
 
                <button style={{ ...s.btn, ...s.btnGhost }} onClick={() => setShowOptInModal(null)}>Close</button>
              </div>
            </div>
          </div>
        );
      })()}

      {showReviewPopup && reviewPatient && (
  <div style={{
  position: "fixed",
  top: 0,
  left: 0,
  width: "100vw",
  height: "100vh",
  background: "#ffffff",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: 99999
}}>
    <div style={{
      background: "white",
      padding: 30,
      borderRadius: 12,
      width: 420,
      textAlign: "center"
    }}>
      <h2>Patient Review</h2>

<h3>How was your visit today?</h3>

<p><b>Please click ONE rating</b> that best matches your experience.</p>

<p style={{ fontSize: 14, color: "#666", lineHeight: 1.6 }}>
  1 = Very Poor • 2 = Poor • 3 = Average • 4 = Good • 5 = Excellent
</p>

<p>
  Patient: <b>{reviewPatient?.patientName}</b>
</p>
    <div style={{ display: "flex", justifyContent: "center", gap: 12, marginTop: 20 }}>
  {[1, 2, 3, 4, 5].map((rating) => (
    <button
      key={rating}
      onClick={async () => {
        if (rating >= 4) {
try {
const response = await fetch(
"https://dental-practice-backend-production.up.railway.app/api/reviews/positive",
{
method: "POST",
headers: {
"Content-Type": "application/json"
},
body: JSON.stringify({
patientName: reviewPatient?.patientName,
patientPhone: reviewPatient?.phone,
rating: rating,
feedback: `Patient rated ${rating}/5`
})
}
);

if (!response.ok) {
throw new Error("Failed to save positive review");
}

const data = await response.json();
console.log("Positive review saved:", data);

setShowReviewPopup(false);
setShowGoogleReviewPopup(true);

} catch (error) {
console.error("Error saving positive review:", error);
alert("There was a problem saving the review. Please try again.");
}
} else {
          try {
            const response = await fetch(
              "https://dental-practice-backend-production.up.railway.app/api/reviews/negative",
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    patientName: reviewPatient?.patientName,
                    rating: selectedStars,
                    feedback: `Patient rated ${selectedStars}/5`,
                    }),
              }
            );

            const data = await response.json();
            alert(data.message || "Review sent to clinic");
          } catch (error) {
            console.error(error);
            alert("Failed to send review");
          }

          setShowReviewPopup(false);
        }
      }}
      style={{
        width: 45,
        height: 45,
        borderRadius: "50%",
        border: "1px solid #ccc",
        fontSize: 18,
        cursor: "pointer"
      }}
    >
      <>⭐ {rating}</>
    </button>
  ))}
</div>  
    </div>
  </div>   
)}

{showGoogleReviewPopup && (
  <div
  style={{
    ...s.modal,
    zIndex: 9999
  }}
>
    <div style={{ ...s.modalBox, width: 460, textAlign: "center" }}>
      <h2>Thank You! ⭐</h2>

      <p>
        We’re glad you had a great experience at
        <strong> Love2Smile Dental Suites</strong>.
      </p>

      <p>Would you like to share your experience on Google?</p>

      <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
        <button
          style={{ marginRight: 10 }}
          onClick={(e) => {
  e.stopPropagation();
  window.open(
  "https://g.page/r/CRpMyTnla-A_EBM/review",
  "_blank"
);
}}
        >
          Leave Google Review
        </button>

        <button
         onClick={() => {
  document.body.innerHTML = `
    <div style="
      display:flex;
      justify-content:center;
      align-items:center;
      height:100vh;
      margin:0;
      font-family:Arial,sans-serif;
      background:#f8f9fa;
      text-align:center;
      padding:20px;
    ">
     <div>
  <h1>Thank You ⭐</h1>
  <p>We appreciate your feedback.</p>
  <p>Your response helps Love2Smile improve our service.</p>
</div> 
    </div>
  `;
}}
        >
          Maybe Later
        </button>
      </div>
    </div>
  </div>
)}
      
  </div>
    </>
  );
}

/*
 * ─── BACKEND INTEGRATION GUIDE ─────────────────────────────────────────────
 *
 * 1. WHATSAPP API (Twilio):
 *    npm install twilio
 *
 *    // server/routes/whatsapp.js
 *    const twilio = require('twilio');
 *    const client = twilio(process.env.TWILIO_SID, process.env.TWILIO_TOKEN);
 *    app.post('/api/send-whatsapp', async (req, res) => {
 *      const { to, message } = req.body;
 *      await client.messages.create({
 *        from: 'whatsapp:+14155238886',
 *        to: `whatsapp:${to}`,
 *        body: message
 *      });
 *      res.json({ success: true });
 *    });
 *
 * 2. DAILY CRON JOB (node-cron):
 *    const cron = require('node-cron');
 *    cron.schedule('0 8 * * *', () => {
 *      fetch('/api/run-reminders', { method: 'POST' });
 *    });
 *
 * 3. DATABASE (Prisma + PostgreSQL):
 *    npx prisma init
 *    // Define Patient and Appointment models in schema.prisma
 *    // Replace useState arrays with fetch() calls to your API routes
 *
 * 4. ENVIRONMENT VARIABLES (.env):
 *    TWILIO_SID=your_account_sid
 *    TWILIO_TOKEN=your_auth_token
 *    TWILIO_WHATSAPP_NUMBER=whatsapp:+14155238886
 *    DATABASE_URL=postgresql://user:password@localhost:5432/dental
 *
 * 5. ALTERNATIVE WhatsApp APIs:
 *    - Infobip: https://www.infobip.com/whatsapp
 *    - Meta Cloud API: https://developers.facebook.com/docs/whatsapp
 *    - Vonage: https://www.vonage.com/communications-apis/messages/
 */
