import { Controller } from "@hotwired/stimulus"

// Card Controller — handles approve/reject interactions on execution cards
export default class extends Controller {
  static targets = ["approveBtn", "rejectForm", "reasonInput", "message"]

  connect() {
    // Ensure the reject form is hidden on connect
    this.hideReject()
  }

  async approve(event) {
    event.preventDefault()
    const form = event.target.closest("form")
    if (!form) return

    const button = this.hasApproveBtnTarget ? this.approveBtnTarget : event.currentTarget
    button.disabled = true
    button.textContent = "Approving..."

    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: {
          "X-CSRF-Token": document.querySelector('meta[name=csrf-token]')?.content || "",
          "Accept": "application/json"
        },
        body: new FormData(form)
      })

      const data = await response.json()
      if (data.success) {
        this.showMessage("Approved ✓", "text-emerald-400")
        this.element.dataset.cardStatusValue = "running"
        // Reload page after brief delay to show new state
        setTimeout(() => window.location.reload(), 1000)
      } else {
        this.showMessage(data.error || "Failed to approve", "text-red-400")
        button.disabled = false
        button.textContent = "Approve"
      }
    } catch (e) {
      this.showMessage("Network error", "text-red-400")
      button.disabled = false
      button.textContent = "Approve"
    }
  }

  showReject(event) {
    event.preventDefault()
    // Find the reject form within this card
    const form = this.element.querySelector('[data-card-target="rejectForm"]')
    if (form) form.classList.remove("hidden")
  }

  hideReject() {
    const forms = this.element.querySelectorAll('[data-card-target="rejectForm"]')
    forms.forEach(f => f.classList.add("hidden"))
  }

  async reject(event) {
    event.preventDefault()
    const form = event.target.closest("form")
    if (!form) return

    const reason = form.querySelector('[data-card-target="reasonInput"]')?.value
    if (!reason || reason.trim().length === 0) return

    const submitBtn = form.querySelector('input[type="submit"]')
    submitBtn.disabled = true
    submitBtn.value = "Submitting..."

    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: {
          "X-CSRF-Token": document.querySelector('meta[name=csrf-token]')?.content || "",
          "Accept": "application/json",
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams(new FormData(form))
      })

      const data = await response.json()
      if (data.success) {
        this.showMessage("Rejected", "text-red-400")
        setTimeout(() => window.location.reload(), 1000)
      } else {
        this.showMessage(data.error || "Failed to reject", "text-red-400")
        submitBtn.disabled = false
        submitBtn.value = "Submit"
      }
    } catch (e) {
      this.showMessage("Network error", "text-red-400")
      submitBtn.disabled = false
      submitBtn.value = "Submit"
    }
  }

  async cancel(event) {
    if (!confirm("Cancel this execution?")) return
    event.preventDefault()

    const id = this.element.dataset.cardIdValue || this.element.getAttribute("data-card-id-value")
    if (!id) return

    const csrf = document.querySelector('meta[name=csrf-token]')?.content || ''

    try {
      const response = await fetch(`/executions/${id}/cancel`, {
        method: "POST",
        headers: {
          "X-CSRF-Token": csrf,
          "Accept": "application/json"
        }
      })

      const data = await response.json()
      if (data.success) {
        this.showMessage("Cancelled", "text-red-400")
        setTimeout(() => window.location.reload(), 1000)
      } else {
        this.showMessage(data.error || "Failed to cancel", "text-red-400")
      }
    } catch (e) {
      this.showMessage("Network error", "text-red-400")
    }
  }

  showMessage(text, colorClass) {
    if (!this.hasMessageTarget) {
      const el = document.createElement("div")
      el.dataset.cardTarget = "message"
      el.className = "mt-2 text-xs"
      this.element.appendChild(el)
    }

    // Re-query since we may have just created it
    const msgEl = this.element.querySelector('[data-card-target="message"]')
    if (msgEl) {
      msgEl.textContent = text
      msgEl.className = `mt-2 text-xs ${colorClass}`
      msgEl.classList.remove("hidden")

      setTimeout(() => {
        msgEl.classList.add("hidden")
      }, 3000)
    }
  }
}
