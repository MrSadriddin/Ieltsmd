// Theme Toggle
const html = document.documentElement
const themeToggle = document.getElementById("themeToggle")

// Initialize theme
function initTheme() {
  const saved = localStorage.getItem("theme") || "dark"
  html.setAttribute("data-theme", saved)
  updateThemeIcon(saved)
}

function updateThemeIcon(theme) {
  if (themeToggle) {
    themeToggle.innerHTML =
      theme === "dark"
        ? '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20.354 15.354A9 9 0 015.646 5.646 9.001 9.001 0 0020.354 15.354z"></path></svg>'
        : '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3v1m6.364 1.636l-.707-.707M21 12h-1m1.364 6.364l-.707-.707M12 21v1m-6.364-1.636l.707.707M3 12h1M4.636 4.636l.707.707"></path></svg>'
  }
}

themeToggle?.addEventListener("click", () => {
  const current = html.getAttribute("data-theme")
  const next = current === "dark" ? "light" : "dark"

  // Add animation
  themeToggle.style.transform = "rotate(180deg)"
  setTimeout(() => {
    themeToggle.style.transform = "rotate(0deg)"
  }, 200)

  html.setAttribute("data-theme", next)
  localStorage.setItem("theme", next)
  updateThemeIcon(next)
})

// Toast notifications
function showToast(message, type = "success", duration = 3000) {
  const container = document.getElementById("toastContainer")
  const toast = document.createElement("div")

  const bgColor = type === "success" ? "bg-primary" : type === "error" ? "bg-destructive" : "bg-secondary"
  const textColor = type === "success" || type === "error" ? "text-primary-foreground" : "text-secondary-foreground"

  toast.className = `toast ${bgColor} ${textColor} px-4 py-3 rounded-lg shadow-lg animate-in fade-in slide-in-from-bottom-4 duration-300 flex items-center gap-2`
  toast.innerHTML = `
		${type === "success" ? '<svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"></path></svg>' : '<svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd"></path></svg>'}
		<span>${message}</span>
	`

  container.appendChild(toast)

  setTimeout(() => {
    toast.classList.add("toast-exit")
    setTimeout(() => toast.remove(), 300)
  }, duration)
}

// Delete test functionality
let fileToDelete = null
const deleteModal = document.getElementById("deleteModal")
const confirmDeleteBtn = document.getElementById("confirmDeleteBtn")

function deleteTest(filename) {
  fileToDelete = filename
  deleteModal.classList.remove("hidden")
}

function closeDeleteModal() {
  fileToDelete = null
  deleteModal.classList.add("hidden")
}

confirmDeleteBtn?.addEventListener("click", async () => {
  if (!fileToDelete) return

  const btn = confirmDeleteBtn
  const originalHtml = btn.innerHTML
  btn.innerHTML =
    '<span class="inline-block w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-loader"></span>'
  btn.disabled = true

  try {
    const response = await fetch(`/delete/${fileToDelete}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    })

    if (response.ok) {
      showToast("Test deleted successfully", "success")
      setTimeout(() => window.location.reload(), 500)
    } else {
      showToast("Failed to delete test", "error")
    }
  } catch (err) {
    console.error(err)
    showToast("An error occurred", "error")
  } finally {
    btn.innerHTML = originalHtml
    btn.disabled = false
    closeDeleteModal()
  }
})

// Close modal on background click
deleteModal?.addEventListener("click", (e) => {
  if (e.target === deleteModal) closeDeleteModal()
})

// Initialize
initTheme()
