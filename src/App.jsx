import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import DentalPracticeSystem from "./DentalPracticeSystem";
import Login from "./Login";

function App() {
  
const [user, setUser] = useState(() => {
  try {
    const savedUser = localStorage.getItem("love2smile_user");
    return savedUser ? JSON.parse(savedUser) : null;
  } catch {
    localStorage.removeItem("love2smile_user");
    localStorage.removeItem("love2smile_auth_token");
    return null;
  }
});

  function handleLogin(loggedInUser) {
    setUser(loggedInUser);
  }

  
function handleLogout() {
  localStorage.removeItem("love2smile_auth_token");
  localStorage.removeItem("love2smile_user");
  setUser(null);
}

console.log("CURRENT USER:", user);

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }
console.log("ABOUT TO RENDER DENTAL SYSTEM", user);

  return <DentalPracticeSystem user={user} onLogout={handleLogout} />;
}

console.log("APP MODULE LOADED");

createRoot(document.getElementById("root")).render(
  <App />
);
