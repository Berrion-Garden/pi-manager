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
        const activeFilter = document.querySelector('[data-filter-target="statusFilter"].active')
        const activeStatus = activeFilter ? activeFilter.dataset.status : "all"
        const searchInput = document.querySelector('[data-filter-target="search"]')
        const searchQuery = searchInput ? searchInput.value.toLowerCase().trim() : ""

        let cardsHtml = ""
        let visibleCount = 0
        executions.forEach(exec => {
          const matched = this.matchesFilter(exec, activeStatus, searchQuery)
          if (matched) visibleCount++
          cardsHtml += CardRenderer.buildCardHtml(exec) + '\n'
        })
        grid.innerHTML = cardsHtml

        let emptyEl = document.querySelector(".empty-filter-state")
        if (visibleCount === 0 && executions.length > 0) {
          if (!emptyEl) {
            emptyEl = document.createElement("div")
            emptyEl.className = "empty-filter-state col-span-full text-center py-16"
            emptyEl.innerHTML = `
              <div class="inline-flex items-center justify-center w-12 h-12 rounded-full bg-slate-800 mb-3">
                <svg class="w-6 h-6 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
                </svg>
              </div>
              <p class="text-slate-400 text-sm">No executions match your filters.</p>
              <p class="text-slate-500 text-xs mt-1">Try adjusting your search or status filter.</p>
            `
            grid.appendChild(emptyEl)
          }
          emptyEl.style.display = ""
        } else if (emptyEl) {
          emptyEl.style.display = "none"
        }
      }

      if (this.hasStatusIndicatorTarget) {
        this.statusIndicatorTarget.textContent = "Updated just now"
        this.statusIndicatorTarget.className = "text-xs text-slate-500"
      }

      const healthDot = document.getElementById("health-dot")
      if (healthDot) healthDot.className = "inline-block w-2 h-2 rounded-full bg-emerald-500"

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

  matchesFilter(exec, status, query) {
    if (status !== "all" && exec.status !== status) return false
    if (query) {
      const searchable = [exec.id, exec.project, exec.command, exec.status].filter(Boolean).join(" ").toLowerCase()
      if (!searchable.includes(query)) return false
    }
    return true
  }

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
              <input type="hidden" name="_method" value="post">
              <input type="hidden" name="authenticity_token" value="${csrf}">
              <button type="submit" class="px-3 py-1.5 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 transition-colors">✅ Approve</button>
            </form>
            <form action="/executions/${g.id}/reject" method="post" class="inline-flex items-center gap-2" data-turbo="false">
              <input type="hidden" name="_method" value="post">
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
