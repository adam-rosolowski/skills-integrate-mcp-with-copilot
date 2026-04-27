document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const messageDiv = document.getElementById("message");
  const signupHelp = document.getElementById("signup-help");
  const userMenuButton = document.getElementById("user-menu-button");
  const authModal = document.getElementById("auth-modal");
  const closeAuthModalButton = document.getElementById("close-auth-modal");
  const loginForm = document.getElementById("login-form");
  const authStatus = document.getElementById("auth-status");
  const logoutButton = document.getElementById("logout-button");
  const teacherPanel = document.getElementById("teacher-panel");
  const teacherSessionLabel = document.getElementById("teacher-session-label");

  let authenticatedTeacher = null;

  function showMessage(text, type) {
    messageDiv.textContent = text;
    messageDiv.className = type;
    messageDiv.classList.remove("hidden");

    setTimeout(() => {
      messageDiv.classList.add("hidden");
    }, 5000);
  }

  function showAuthStatus(text, type) {
    authStatus.textContent = text;
    authStatus.className = `auth-status ${type}`;
    authStatus.classList.remove("hidden");
  }

  function openAuthModal() {
    authModal.classList.remove("hidden");
    authModal.setAttribute("aria-hidden", "false");
  }

  function closeAuthModal() {
    authModal.classList.add("hidden");
    authModal.setAttribute("aria-hidden", "true");
    authStatus.classList.add("hidden");
    loginForm.reset();
  }

  function updateTeacherControls() {
    const isAuthenticated = Boolean(authenticatedTeacher);

    signupForm.classList.toggle("hidden", !isAuthenticated);
    signupHelp.classList.toggle("hidden", isAuthenticated);
    teacherPanel.classList.toggle("hidden", !isAuthenticated);

    if (isAuthenticated) {
      teacherSessionLabel.textContent = `Logged in as ${authenticatedTeacher}`;
      userMenuButton.classList.add("teacher-active");
    } else {
      teacherSessionLabel.textContent = "";
      userMenuButton.classList.remove("teacher-active");
    }
  }

  async function refreshSession() {
    const response = await fetch("/auth/session");
    const session = await response.json();

    authenticatedTeacher = session.authenticated ? session.username : null;
    updateTeacherControls();
  }

  // Function to fetch activities from API
  async function fetchActivities() {
    try {
      const response = await fetch("/activities");
      const activities = await response.json();

      // Clear loading message
      activitiesList.innerHTML = "";

      // Populate activities list
      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";

        const spotsLeft =
          details.max_participants - details.participants.length;

        // Create participants HTML with delete icons instead of bullet points
        const participantsHTML =
          details.participants.length > 0
            ? `<div class="participants-section">
              <h5>Participants:</h5>
              <ul class="participants-list">
                ${details.participants
                  .map(
                    (email) =>
                      `<li><span class="participant-email">${email}</span>${authenticatedTeacher ? `<button class="delete-btn" data-activity="${name}" data-email="${email}">❌</button>` : ""}</li>`
                  )
                  .join("")}
              </ul>
            </div>`
            : `<p><em>No participants yet</em></p>`;

        activityCard.innerHTML = `
          <h4>${name}</h4>
          <p>${details.description}</p>
          <p><strong>Schedule:</strong> ${details.schedule}</p>
          <p><strong>Availability:</strong> ${spotsLeft} spots left</p>
          <div class="participants-container">
            ${participantsHTML}
          </div>
        `;

        activitiesList.appendChild(activityCard);

        // Add option to select dropdown
        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        activitySelect.appendChild(option);
      });

      // Add event listeners to delete buttons
      document.querySelectorAll(".delete-btn").forEach((button) => {
        button.addEventListener("click", handleUnregister);
      });
    } catch (error) {
      activitiesList.innerHTML =
        "<p>Failed to load activities. Please try again later.</p>";
      console.error("Error fetching activities:", error);
    }
  }

  // Handle unregister functionality
  async function handleUnregister(event) {
    const button = event.target;
    const activity = button.getAttribute("data-activity");
    const email = button.getAttribute("data-email");

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(
          activity
        )}/unregister?email=${encodeURIComponent(email)}`,
        {
          method: "DELETE",
        }
      );

      const result = await response.json();

      if (response.ok) {
        showMessage(result.message, "success");

        // Refresh activities list to show updated participants
        fetchActivities();
      } else {
        showMessage(result.detail || "An error occurred", "error");
      }
    } catch (error) {
      showMessage("Failed to unregister. Please try again.", "error");
      console.error("Error unregistering:", error);
    }
  }

  // Handle form submission
  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("email").value;
    const activity = document.getElementById("activity").value;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(
          activity
        )}/signup?email=${encodeURIComponent(email)}`,
        {
          method: "POST",
        }
      );

      const result = await response.json();

      if (response.ok) {
        showMessage(result.message, "success");
        signupForm.reset();

        // Refresh activities list to show updated participants
        fetchActivities();
      } else {
        showMessage(result.detail || "An error occurred", "error");
      }
    } catch (error) {
      showMessage("Failed to sign up. Please try again.", "error");
      console.error("Error signing up:", error);
    }
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    try {
      const response = await fetch("/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: document.getElementById("username").value,
          password: document.getElementById("password").value,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        showAuthStatus(result.detail || "Login failed", "error");
        return;
      }

      authenticatedTeacher = result.username;
      updateTeacherControls();
      closeAuthModal();
      showMessage(result.message, "success");
      fetchActivities();
    } catch (error) {
      showAuthStatus("Unable to log in right now.", "error");
      console.error("Error logging in:", error);
    }
  });

  logoutButton.addEventListener("click", async () => {
    try {
      const response = await fetch("/auth/logout", {
        method: "POST",
      });
      const result = await response.json();

      authenticatedTeacher = null;
      updateTeacherControls();
      fetchActivities();
      showMessage(result.message || "Logged out", "success");
    } catch (error) {
      showMessage("Unable to log out right now.", "error");
      console.error("Error logging out:", error);
    }
  });

  userMenuButton.addEventListener("click", () => {
    if (authenticatedTeacher) {
      teacherPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }

    openAuthModal();
  });

  closeAuthModalButton.addEventListener("click", closeAuthModal);
  authModal.addEventListener("click", (event) => {
    if (event.target === authModal) {
      closeAuthModal();
    }
  });

  // Initialize app
  refreshSession().finally(fetchActivities);
});
