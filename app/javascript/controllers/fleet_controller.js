import { Controller } from "@hotwired/stimulus"
import CardRenderer from './card_renderer'

export default class extends Controller {
  static targets = ["gateCount", "gateModal", "gateList", "grid", "statusIndicator"]
  static values = {
    url: String,
    pollInterval: { type: Number, default: 5000 }
  }

  _consecutiveFailures = 0

  showSkeletons() {
    const grid = this.hasGridTarget ? this.gridTarget : document.querySelector('[data-filter-target="grid"]')
    if (!grid) return

    grid.innerHTML = Array.from({ length: 6 }, () => `
      <div class="skeleton-card space-y-3">
        <div class="flex items-center gap-2">
          <div class="w-2.5 h-2.5 rounded-full bg-slate-800"></div>
          <div class="skeleton-line-sm"></div>
          <div class="skeleton-badge"></div>
        </div>
        <div class="skeleton-line" style="width: 85%"></div>
        <div class="skeleton-line" style="width: 55%"></div>
        <div class="pt-2 border-t border-slate-800/50">
          <div class="skeleton-line-sm" style="width: 40%"></div>
        </div>
      </div>
    `).join("")
  }

  connect() {
    this.showSkeletons()
    this.refresh()
    this.startPolling()
  }

  disconnect() {
    this.stopPolling()
    if (this._escapeHandler) {
      document.removeEventListener("keydown", this._escapeHandler)
      this._escapeHandler = null
    }
  }

  startPolling() {
    if (this._pollTimer) return
    this._poll()
  }

  stopPolling() {
    if (this._pollTimer) {
      clearTimeout(this._pollTimer)
      this._pollTimer = null
    }
  }

  _poll() {
    const baseInterval = this.pollIntervalValue
    const backoff = Math.min(
      baseInterval * Math.pow(2, this._consecutiveFailures),
      60000
    )
    this._pollTimer = setTimeout(() => {
      this.refresh()
    }, this._consecutiveFailures > 0 ? backoff : baseInterval)
  }

  async refresh() {
    try {
      const response = await fetch(this.urlValue)
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }
      const executions = await response.json()

      const total = executions.length
      const running = executions.filter(e => e.status === "running").length
      const gates = executions.filter(e => e.status === "awaiting_input").length
      const errors = executions.filter(e => e.status === "failed" || e.status === "error").length
      this.updateStat(".stat-card:nth-child(1) .text-2xl", total)
      this.updateStat(".stat-card:nth-child(2) .text-2xl", running)
      this.updateStat(".stat-card:nth-child(3) .text-2xl", gates)
      this.updateStat(".stat-card:nth-child(4) .text-2xl", errors)

      if (this.hasGateCountTarget) this.gateCountTarget.textContent = gates

      const grid = this.hasGridTarget ? this.gridTarget : document.querySelector('[data-filter-target="grid"]')
      if (!grid) {
        // Grid not available, skip rendering but keep polling
      } else {
        let cardsHtml = ""
        executions.forEach(exec => {
          cardsHtml += CardRenderer.buildCardHtml(exec) + '\n'
        })
        grid.innerHTML = cardsHtml
      }

      if (this.hasStatusIndicatorTarget) {
        this.statusIndicatorTarget.textContent = "Updated just now"
        this.statusIndicatorTarget.className = "text-xs text-slate-500"
      }

      const healthDot = document.getElementById("health-dot")
      if (healthDot) healthDot.className = "inline-block w-2 h-2 rounded-full bg-emerald-500"

      // Notify filter controller to re-apply current filters to the new DOM
      document.dispatchEvent(new CustomEvent('cards:updated'))

      this._consecutiveFailures = 0
    } catch (e) {
      this._consecutiveFailures++
      if (this.hasStatusIndicatorTarget) {
        this.statusIndicatorTarget.textContent = "Connection lost"
        this.statusIndicatorTarget.className = "text-xs text-red-500"
      }
      const healthDot = document.getElementById("health-dot")
      if (healthDot) healthDot.className = "inline-block w-2 h-2 rounded-full bg-red-500 status-dot-pulse"
    } finally {
      this._poll()
    }
  }

  // Removed: matchesFilter — now owned by filter_controller via cards:updated event
  updateStat(selector, value) {
    const el = document.querySelector(selector)
    if (el) el.textContent = value
  }

  openGateManager() {
    if (!this.hasGateModalTarget) return
    this.gateModalTarget.classList.remove("hidden")
    this.loadGates()

    this._escapeHandler = (e) => {
      if (e.key === "Escape") {
        this.closeGateManager()
      }
    }
    document.addEventListener("keydown", this._escapeHandler)
  }

  closeGateManager() {
    if (!this.hasGateModalTarget) return
    this.gateModalTarget.classList.add("hidden")
    if (this._escapeHandler) {
      document.removeEventListener("keydown", this._escapeHandler)
      this._escapeHandler = null
    }
  }

  scrollToLaunch() {
    const launchForm = document.querySelector('[data-controller="launch"]')
    if (!launchForm) return

    launchForm.scrollIntoView({ behavior: 'smooth', block: 'center' })

    const commandSelect = document.querySelector('[data-launch-target="command"]')
    if (commandSelect) {
      commandSelect.focus()
    }
  }

  stopPropagation(event) {
    event.stopPropagation()
  }

  async loadGates() {
    if (!this.hasGateListTarget) return
    try {
      const response = await fetch(this.urlValue)
      if (!response.ok) return
      const executions = await response.json()
      const gates = executions.filter(e => e.status === "awaiting_input")
      if (gates.length === 0) {
        this.gateListTarget.innerHTML = `
          <div class="text-center py-8 text-slate-500">
            <p>No open gates. All agents are clear.</p>
          </div>
        `
        setTimeout(() => this.closeGateManager(), 1500)
        return
      }

      // Build gate cards safely using DOM APIs — no innerHTML with user data
      this.gateListTarget.innerHTML = ""

      gates.forEach(g => {
        const card = document.createElement("div")
        card.className = "bg-slate-800/50 border border-slate-700 rounded-lg p-4"
        card.dataset.gateId = g.id

        // --- Top row: id + project | command badge ---
        const topRow = document.createElement("div")
        topRow.className = "flex items-start justify-between mb-2"

        const leftDiv = document.createElement("div")

        const idSpan = document.createElement("span")
        idSpan.className = "font-mono text-xs text-slate-400"
        idSpan.textContent = `#${g.id}`

        const projectSpan = document.createElement("span")
        projectSpan.className = "text-xs text-slate-500 ml-2"
        projectSpan.textContent = g.project || "—"

        leftDiv.appendChild(idSpan)
        leftDiv.appendChild(projectSpan)

        const commandBadge = document.createElement("span")
        commandBadge.className = "text-xs px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-400 font-semibold uppercase tracking-wider"
        commandBadge.textContent = g.command || "—"

        topRow.appendChild(leftDiv)
        topRow.appendChild(commandBadge)

        // --- Actions row: Approve button, Reason input, Reject button ---
        const actionsRow = document.createElement("div")
        actionsRow.className = "flex items-center gap-2 mt-3"

        const approveBtn = document.createElement("button")
        approveBtn.type = "button"
        approveBtn.dataset.gateId = g.id
        approveBtn.className = "px-3 py-1.5 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 transition-colors"
        approveBtn.textContent = "✅ Approve"
        approveBtn.addEventListener("click", (e) => this.approveGate(e))

        const rightGroup = document.createElement("div")
        rightGroup.className = "inline-flex items-center gap-2"

        const reasonInput = document.createElement("input")
        reasonInput.type = "text"
        reasonInput.dataset.reasonInput = g.id
        reasonInput.placeholder = "Reason..."
        reasonInput.required = true
        reasonInput.className = "px-2 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs text-slate-100 placeholder-slate-500 w-32"

        const rejectBtn = document.createElement("button")
        rejectBtn.type = "button"
        rejectBtn.dataset.gateId = g.id
        rejectBtn.className = "px-3 py-1.5 rounded-md text-xs font-medium bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
        rejectBtn.textContent = "✕ Reject"
        rejectBtn.addEventListener("click", (e) => this.rejectGate(e))

        rightGroup.appendChild(reasonInput)
        rightGroup.appendChild(rejectBtn)

        actionsRow.appendChild(approveBtn)
        actionsRow.appendChild(rightGroup)

        // --- Error div ---
        const errorDiv = document.createElement("div")
        errorDiv.className = "mt-2 text-xs hidden"
        errorDiv.dataset.gateError = g.id

        // --- Assemble card ---
        card.appendChild(topRow)
        card.appendChild(actionsRow)
        card.appendChild(errorDiv)

        this.gateListTarget.appendChild(card)
      })
    } catch (e) {
      this.gateListTarget.innerHTML = `
        <div class="text-center py-8 text-red-400">
          <p>Failed to load gates. Check server connection.</p>
        </div>
      `
    }
  }

  async approveGate(event) {
    const button = event.currentTarget
    const gateId = button.dataset.gateId
    const errorEl = this.gateListTarget.querySelector(`[data-gate-error="${gateId}"]`)
    const csrf = document.querySelector('meta[name=csrf-token]')?.content || ''

    button.disabled = true
    button.textContent = "Approving..."

    try {
      const response = await fetch(`/executions/${gateId}/approve`, {
        method: "POST",
        headers: {
          "X-CSRF-Token": csrf,
          "Accept": "application/json"
        }
      })

      if (!response.ok) {
        const body = await response.json()
        throw new Error(body.error || "Approval failed")
      }

      this.removeGateElement(gateId)
      document.dispatchEvent(new CustomEvent('cards:updated'))
    } catch (e) {
      if (errorEl) {
        errorEl.textContent = e.message
        errorEl.classList.remove("hidden")
        errorEl.className = "mt-2 text-xs text-red-400"
      }
      button.disabled = false
      button.textContent = "✅ Approve"
    }
  }

  async rejectGate(event) {
    const button = event.currentTarget
    const gateId = button.dataset.gateId
    const reasonInput = this.gateListTarget.querySelector(`[data-reason-input="${gateId}"]`)
    const errorEl = this.gateListTarget.querySelector(`[data-gate-error="${gateId}"]`)
    const csrf = document.querySelector('meta[name=csrf-token]')?.content || ''

    const reason = reasonInput ? reasonInput.value.trim() : ""
    if (!reason) {
      if (errorEl) {
        errorEl.textContent = "Reason is required"
        errorEl.classList.remove("hidden")
        errorEl.className = "mt-2 text-xs text-red-400"
      }
      return
    }

    button.disabled = true
    button.textContent = "Rejecting..."

    try {
      const response = await fetch(`/executions/${gateId}/reject`, {
        method: "POST",
        headers: {
          "X-CSRF-Token": csrf,
          "Accept": "application/json",
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({ reason })
      })

      if (!response.ok) {
        const body = await response.json()
        throw new Error(body.error || "Rejection failed")
      }

      this.removeGateElement(gateId)
      document.dispatchEvent(new CustomEvent('cards:updated'))
    } catch (e) {
      if (errorEl) {
        errorEl.textContent = e.message
        errorEl.classList.remove("hidden")
        errorEl.className = "mt-2 text-xs text-red-400"
      }
      button.disabled = false
      button.textContent = "✕ Reject"
    }
  }

  removeGateElement(gateId) {
    const gateEl = this.gateListTarget.querySelector(`[data-gate-id="${gateId}"]`)
    if (gateEl) gateEl.remove()

    if (this.hasGateCountTarget) {
      const current = parseInt(this.gateCountTarget.textContent, 10) || 0
      this.gateCountTarget.textContent = Math.max(0, current - 1)
    }

    const remaining = this.gateListTarget.querySelectorAll('[data-gate-id]')
    if (remaining.length === 0) {
      this.gateListTarget.innerHTML = `
        <div class="text-center py-8 text-slate-500">
          <p>No open gates. All agents are clear.</p>
        </div>
      `
      setTimeout(() => this.closeGateManager(), 1500)
    }
  }
}
