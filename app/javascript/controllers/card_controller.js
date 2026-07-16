import { Controller } from "@hotwired/stimulus"

// Card Controller — handles approve/reject interactions on execution cards
export default class extends Controller {
  static targets = ["approveBtn", "rejectForm", "reasonInput", "message"]

  static statusConfig = {
    running:        { dotClass: 'dot-running',    badgeClass: 'badge-running',    label: 'Running',        pulse: true  },
    completed:      { dotClass: 'dot-completed',  badgeClass: 'badge-completed',  label: 'Completed',      pulse: false },
    failed:         { dotClass: 'dot-failed',     badgeClass: 'badge-failed',     label: 'Failed',         pulse: false },
    awaiting_input: { dotClass: 'dot-awaiting',   badgeClass: 'badge-awaiting',   label: 'Awaiting Input', pulse: false },
    pending:        { dotClass: 'dot-pending',    badgeClass: 'badge-pending',    label: 'Pending',        pulse: false },
    cancelled:      { dotClass: 'dot-cancelled',  badgeClass: 'badge-cancelled',  label: 'Cancelled',      pulse: false },
    error:          { dotClass: 'dot-error',      badgeClass: 'badge-error',      label: 'Error',          pulse: false }
  }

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
        this.updateCardStatus(this.element, 'running')
        this.updateCardActions(this.element, 'running')
        document.dispatchEvent(new CustomEvent('cards:updated'))
        this.showMessage("Approved \u2713", "text-emerald-400")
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

    const reason = this.reasonInputTarget?.value
    if (!reason || reason.trim().length === 0) {
      this.showMessage("Reason is required", "text-amber-400")
      return
    }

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
        this.updateCardStatus(this.element, 'failed')
        this.updateCardActions(this.element, 'failed')
        document.dispatchEvent(new CustomEvent('cards:updated'))
        this.showMessage("Rejected", "text-red-400")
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
        this.updateCardStatus(this.element, 'cancelled')
        this.updateCardActions(this.element, 'cancelled')
        document.dispatchEvent(new CustomEvent('cards:updated'))
        this.showMessage("Cancelled", "text-red-400")
      } else {
        this.showMessage(data.error || "Failed to cancel", "text-red-400")
      }
    } catch (e) {
      this.showMessage("Network error", "text-red-400")
    }
  }

  updateCardStatus(element, newStatus) {
    const config = this.constructor.statusConfig[newStatus] || this.constructor.statusConfig.failed

    // Update data attributes
    element.dataset.cardStatusValue = newStatus
    element.dataset.status = newStatus

    // Update status dot
    const dot = element.querySelector('[class*=" dot-"]')
    if (dot) {
      // Remove existing dot-* and pulse classes, add the new ones
      dot.className = dot.className
        .split(' ')
        .filter(c => !c.startsWith('dot-') && c !== 'status-dot-pulse')
        .concat([config.dotClass])
        .concat(config.pulse ? ['status-dot-pulse'] : [])
        .join(' ')
    }

    // Update status badge
    const badge = element.querySelector('[class*=" badge-"]')
    if (badge) {
      // Remove existing badge-* classes, add the new one
      badge.className = badge.className
        .split(' ')
        .filter(c => !c.startsWith('badge-'))
        .concat([config.badgeClass])
        .join(' ')
      badge.textContent = config.label
    }
  }

  updateCardActions(element, newStatus) {
    const approveBtn = element.querySelector('[data-card-target="approveBtn"]')
    const showRejectBtn = element.querySelector('[data-action*="showReject"]')
    const cancelBtn = element.querySelector('[data-action*="cancel"]')
    const rejectForm = element.querySelector('[data-card-target="rejectForm"]')

    if (newStatus === 'running') {
      // Hide gate-specific actions, show cancel
      if (approveBtn) {
        const form = approveBtn.closest('form')
        if (form) form.classList.add('hidden')
      }
      if (showRejectBtn) showRejectBtn.classList.add('hidden')
      if (rejectForm) rejectForm.classList.add('hidden')
      if (cancelBtn) cancelBtn.classList.remove('hidden')
    } else if (newStatus === 'failed' || newStatus === 'cancelled') {
      // Hide all action buttons
      if (approveBtn) {
        const form = approveBtn.closest('form')
        if (form) form.classList.add('hidden')
      }
      if (showRejectBtn) showRejectBtn.classList.add('hidden')
      if (rejectForm) rejectForm.classList.add('hidden')
      if (cancelBtn) cancelBtn.classList.add('hidden')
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

      // Clear any stale timeout before setting a new one
      if (this._messageTimeout) {
        clearTimeout(this._messageTimeout)
      }

      this._messageTimeout = setTimeout(() => {
        msgEl.remove()
        this._messageTimeout = null
      }, 2000)
    }
  }
}
