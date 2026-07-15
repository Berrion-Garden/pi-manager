import { Controller } from "@hotwired/stimulus"
import CardRenderer from './card_renderer'

export default class extends Controller {
  static targets = ["gateCount", "gateModal", "gateList", "grid", "statusIndicator"]
  static values = {
    url: String,
    pollInterval: { type: Number, default: 5000 }
  }

  _consecutiveFailures = 0

  connect() {
    this.refresh()
    this.startPolling()
  }

  disconnect() {
    this.stopPolling()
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
  }

  closeGateManager() {
    if (!this.hasGateModalTarget) return
    this.gateModalTarget.classList.add("hidden")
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
    const csrf = document.querySelector('meta[name=csrf-token]')?.content || ''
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
      this.gateListTarget.innerHTML = gates.map(g => `
        <div class="bg-slate-800/50 border border-slate-700 rounded-lg p-4" data-gate-id="${g.id}">
          <div class="flex items-start justify-between mb-2">
            <div>
              <span class="font-mono text-xs text-slate-400">#${g.id}</span>
              <span class="text-xs text-slate-500 ml-2">${g.project || "—"}</span>
            </div>
            <span class="text-xs px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-400 font-semibold uppercase tracking-wider">${g.command || "—"}</span>
          </div>
          <div class="flex items-center gap-2 mt-3">
            <form action="/executions/${g.id}/approve" method="post" class="inline" data-turbo="false">
              <input type="hidden" name="authenticity_token" value="${csrf}">
              <button type="submit" class="px-3 py-1.5 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 transition-colors">✅ Approve</button>
            </form>
            <form action="/executions/${g.id}/reject" method="post" class="inline-flex items-center gap-2" data-turbo="false">
              <input type="hidden" name="authenticity_token" value="${csrf}">
              <input type="text" name="reason" placeholder="Reason..." required
                     class="px-2 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs text-slate-100 placeholder-slate-500 w-32">
              <button type="submit" class="px-3 py-1.5 rounded-md text-xs font-medium bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors">✕ Reject</button>
            </form>
          </div>
        </div>
      `).join("")
    } catch (e) {
      this.gateListTarget.innerHTML = `
        <div class="text-center py-8 text-red-400">
          <p>Failed to load gates. Check server connection.</p>
        </div>
      `
    }
  }
}
